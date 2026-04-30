import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptKey } from "@/lib/crypto";
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { CV_TAILOR_SYSTEM_PROMPT, buildCVTailorUserPrompt } from "@/lib/prompts";

export const maxDuration = 300; // Allow for long-running AI requests

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json().catch(() => ({}));
    const { jobId } = body as { jobId: string };

    if (!jobId) {
      return NextResponse.json({ error: "jobId is required" }, { status: 400 });
    }

    // 1. Fetch Job, Profile and User API key
    const [targetJob, profile, user] = await Promise.all([
      prisma.job.findUnique({ where: { id: jobId, userId } }),
      prisma.profile.findUnique({ where: { userId }, select: { baseCVText: true, cvCraftInstructions: true } }),
      prisma.user.findUnique({ where: { id: userId }, select: { anthropicKeyEnc: true } }),
    ]);

    if (!targetJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (!profile?.baseCVText) {
      return NextResponse.json({ error: "Base CV not found. Please upload one in Profile settings." }, { status: 400 });
    }

    if (!user?.anthropicKeyEnc) {
      return NextResponse.json({ error: "Anthropic API key not configured." }, { status: 402 });
    }

    // 2. Decrypt API Key
    let apiKey: string;
    try {
      apiKey = decryptKey(user.anthropicKeyEnc!);
    } catch (err) {
      console.error("Failed to decrypt API key:", err);
      return NextResponse.json({ error: "Failed to decrypt API key." }, { status: 500 });
    }

    // 3. Create ClaudeJob for tracking
    const claudeJob = await prisma.claudeJob.create({
      data: {
        userId,
        type: "craft-cv",
        jobId,
        status: "RUNNING",
      },
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: object) => {
          try {
            controller.enqueue(encoder.encode("data: " + JSON.stringify(data) + "\n\n"));
          } catch {
            // Stream might be closed
          }
        };

        try {
          const anthropic = new Anthropic({ apiKey });
          
          const userPrompt = buildCVTailorUserPrompt({
            baseCV: profile.baseCVText!,
            jobTitle: targetJob.title,
            company: targetJob.company,
            jobDescription: targetJob.description,
            gaps: targetJob.gaps,
            customInstructions: profile.cvCraftInstructions,
          });

          send({ type: "start", jobId: claudeJob.id });

          const sdkStream = anthropic.messages.stream({
            model: "claude-sonnet-4-6",
            max_tokens: 4096,
            system: CV_TAILOR_SYSTEM_PROMPT,
            messages: [{ role: "user", content: userPrompt }],
          });

          let fullText = "";

          for await (const event of sdkStream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              const chunk = event.delta.text;
              fullText += chunk;
              send({ type: "chunk", text: chunk });
            }
          }

          // 4. Update ClaudeJob on completion
          await prisma.claudeJob.update({
            where: { id: claudeJob.id },
            data: {
              status: "DONE",
              output: fullText,
              completedAt: new Date(),
            },
          });

          // Also update the job status if it's the first time
          if (targetJob.status === "NOT_APPLIED") {
            await prisma.job.update({
              where: { id: jobId },
              data: { status: "CV_READY" },
            });
          }

          send({ type: "done" });
        } catch (err: any) {
          console.error("Streaming error:", err);
          const errorMessage = err instanceof Error ? err.message : "CV tailoring failed";
          
          send({ type: "error", message: errorMessage });

          await prisma.claudeJob.update({
            where: { id: claudeJob.id },
            data: {
              status: "ERROR",
              errorMessage,
              completedAt: new Date(),
            },
          }).catch(() => {});
        } finally {
          try {
            controller.close();
          } catch (e) {
            // Already closed
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });

  } catch (err) {
    console.error("API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptKey } from "@/lib/crypto";
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { CV_TAILOR_SYSTEM_PROMPT, buildCVTailorUserPrompt } from "@/lib/prompts";

export const maxDuration = 300; // Allow for long-running AI requests

type AiProvider = "anthropic" | "gemini";

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

function selectedProvider(value: string | null | undefined): AiProvider {
  return value === "gemini" ? "gemini" : "anthropic";
}

function encryptedKeyForProvider(user: {
  anthropicKeyEnc: string | null;
  geminiKeyEnc: string | null;
  cvAiProvider: string;
}) {
  const provider = selectedProvider(user.cvAiProvider);
  const encryptedKey = provider === "gemini" ? user.geminiKeyEnc : user.anthropicKeyEnc;
  return { provider, encryptedKey };
}

async function craftCvWithAnthropic(apiKey: string, userPrompt: string, onChunk: (chunk: string) => void) {
  const anthropic = new Anthropic({ apiKey });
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
      onChunk(chunk);
    }
  }

  return fullText;
}

async function craftCvWithGemini(apiKey: string, userPrompt: string) {
  const model = process.env.GEMINI_CV_CRAFT_MODEL ?? "gemini-3.1-flash-lite";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `${CV_TAILOR_SYSTEM_PROMPT}\n\n${userPrompt}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 4096,
      },
    }),
  });

  const data = await response.json().catch(() => null) as GeminiResponse | null;
  if (!response.ok) {
    throw new Error(data?.error?.message ?? `Gemini request failed with status ${response.status}`);
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) throw new Error("Gemini returned an empty CV response.");
  return text;
}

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
      prisma.user.findUnique({
        where: { id: userId },
        select: { anthropicKeyEnc: true, geminiKeyEnc: true, cvAiProvider: true },
      }),
    ]);

    if (!targetJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (!profile?.baseCVText) {
      return NextResponse.json({ error: "Base CV not found. Please upload one in Profile settings." }, { status: 400 });
    }

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const { provider, encryptedKey } = encryptedKeyForProvider(user);
    if (!encryptedKey) {
      const label = provider === "gemini" ? "Gemini" : "Anthropic";
      return NextResponse.json({ error: `${label} API key not configured.` }, { status: 402 });
    }

    // 2. Decrypt API Key
    let apiKey: string;
    try {
      apiKey = decryptKey(encryptedKey);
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
          const userPrompt = buildCVTailorUserPrompt({
            baseCV: profile.baseCVText!,
            jobTitle: targetJob.title,
            company: targetJob.company,
            jobDescription: targetJob.description,
            gaps: targetJob.gaps,
            customInstructions: profile.cvCraftInstructions,
          });

          send({ type: "start", jobId: claudeJob.id });

          const fullText = provider === "gemini"
            ? await craftCvWithGemini(apiKey, userPrompt)
            : await craftCvWithAnthropic(apiKey, userPrompt, (chunk) => send({ type: "chunk", text: chunk }));

          if (provider === "gemini") {
            send({ type: "chunk", text: fullText });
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
        } catch (err) {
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
          } catch {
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

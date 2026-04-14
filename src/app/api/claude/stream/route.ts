import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptKey } from "@/lib/crypto";
import { userDataDir } from "@/lib/files";
import Anthropic from "@anthropic-ai/sdk";
import fs from "fs/promises";
import path from "path";

export const maxDuration = 300;

const CAREER_OPS_ROOT = process.env.CAREER_OPS_ROOT ?? path.resolve(process.cwd(), "..");

const LANGUAGE_MODES: Record<string, string> = {
  en: "oferta.md",
  de: "de/angebot.md",
  fr: "fr/offre.md",
  ja: "ja/kyujin.md",
};

async function buildSystemPrompt(userId: string, modeFile: string): Promise<string> {
  const modesRoot = path.join(CAREER_OPS_ROOT, "modes");
  const dataDir = userDataDir(userId);

  const [shared, profile, mode] = await Promise.all([
    fs.readFile(path.join(modesRoot, "_shared.md"), "utf8").catch(() => ""),
    fs.readFile(path.join(dataDir, "_profile.md"), "utf8").catch(() => ""),
    fs.readFile(path.join(modesRoot, modeFile), "utf8").catch(() => ""),
  ]);

  return [shared, profile, mode].filter(Boolean).join("\n\n---\n\n");
}

async function fetchUrlContent(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; career-ops/1.0)" },
      signal: AbortSignal.timeout(15000),
    });
    const html = await res.text();
    // Strip HTML tags to get readable text
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    return text.substring(0, 30000); // cap at 30k chars
  } catch (err) {
    throw new Error(`Could not fetch URL: ${err instanceof Error ? err.message : "unknown error"}`);
  }
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const body = await req.json().catch(() => ({}));
  const { input, language = "en" } = body as { input?: string; language?: string };

  if (!input?.trim()) {
    return NextResponse.json({ error: "Input is required" }, { status: 400 });
  }

  // Block if a job is already running
  const existing = await prisma.claudeJob
    .findFirst({ where: { userId, status: "running" } })
    .catch(() => null);
  if (existing) {
    return NextResponse.json({ error: "A job is already running", jobId: existing.id }, { status: 409 });
  }

  // Require user-provided API key — no system fallback
  const user = await prisma.user
    .findUnique({ where: { id: userId }, select: { anthropicKeyEnc: true } })
    .catch(() => null);
  if (!user?.anthropicKeyEnc) {
    return NextResponse.json(
      { error: "No API key configured. Add your Anthropic API key in Settings." },
      { status: 402 }
    );
  }

  let apiKey: string;
  try {
    apiKey = decryptKey(user.anthropicKeyEnc);
  } catch {
    return NextResponse.json(
      { error: "Failed to decrypt API key. Please re-save it in Settings." },
      { status: 500 }
    );
  }

  // Create DB record
  const job = await prisma.claudeJob.create({
    data: { userId, type: "evaluate", status: "running", input: input.trim().substring(0, 1000) },
  });

  const modeFile = LANGUAGE_MODES[language] ?? LANGUAGE_MODES.en;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch { /* stream closed */ }
      };

      send({ type: "start", jobId: job.id });

      let fullText = "";

      try {
        // Build system prompt (reads mode files)
        const systemPrompt = await buildSystemPrompt(userId, modeFile);

        // Resolve user message
        const isUrl = /^https?:\/\//i.test(input.trim());
        let userMessage: string;
        if (isUrl) {
          send({ type: "status", message: "Fetching job posting..." });
          const pageContent = await fetchUrlContent(input.trim());
          userMessage = `Evaluate this job posting from ${input.trim()}:\n\n${pageContent}`;
        } else {
          userMessage = `Evaluate this job description:\n\n${input.trim()}`;
        }

        // Stream via Anthropic SDK — token by token
        const client = new Anthropic({ apiKey });
        const sdkStream = client.messages.stream({
          model: "claude-sonnet-4-6",
          max_tokens: 4096,
          system: systemPrompt || undefined,
          messages: [{ role: "user", content: userMessage }],
        });

        for await (const event of sdkStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            const chunk = event.delta.text;
            fullText += chunk;
            send({ type: "chunk", text: chunk });
          }
        }

        await prisma.claudeJob
          .update({ where: { id: job.id }, data: { status: "done", output: fullText.substring(0, 10000) } })
          .catch(() => {});

        send({ type: "done", success: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Evaluation failed";
        send({ type: "error", message });

        await prisma.claudeJob
          .update({ where: { id: job.id }, data: { status: "error" } })
          .catch(() => {});
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Job-Id": job.id,
    },
  });
}

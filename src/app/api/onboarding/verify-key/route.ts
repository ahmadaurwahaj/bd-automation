import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import { z } from "zod";

const schema = z.object({
  apiKey: z.string().min(1),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const { apiKey } = parsed.data;

  // Basic format check
  if (!apiKey.startsWith("sk-ant-")) {
    return NextResponse.json({ error: "invalid_format", message: "Key must start with sk-ant-" }, { status: 400 });
  }

  const result = await new Promise<{ ok: boolean; code: number | null }>((resolve) => {
    const proc = spawn("claude", ["-p", "ping"], {
      env: { ...process.env, ANTHROPIC_API_KEY: apiKey },
      timeout: 15_000,
    });

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGTERM");
      resolve({ ok: false, code: null });
    }, 15_000);

    proc.on("close", (code) => {
      if (!timedOut) {
        clearTimeout(timer);
        resolve({ ok: code === 0, code });
      }
    });

    proc.on("error", () => {
      clearTimeout(timer);
      resolve({ ok: false, code: null });
    });
  });

  if (result.ok) {
    return NextResponse.json({ ok: true });
  }

  if (result.code === null) {
    return NextResponse.json({ error: "timeout", message: "Could not connect — check your internet or try again" }, { status: 503 });
  }

  return NextResponse.json({ error: "invalid_key", message: "Invalid key — double-check you copied the full key" }, { status: 401 });
}

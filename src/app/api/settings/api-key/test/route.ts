import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptKey } from "@/lib/crypto";

type AiProvider = "anthropic" | "gemini";

function isAiProvider(value: unknown): value is AiProvider {
  return value === "anthropic" || value === "gemini";
}

async function testAnthropicKey(key: string) {
  const model = "claude-haiku-4-5-20251001";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 5,
      messages: [{ role: "user", content: "Say OK" }],
    }),
  });

  return { response, model };
}

async function testGeminiKey(key: string) {
  const model = process.env.GEMINI_CV_CRAFT_MODEL ?? "gemini-3.1-flash-lite";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "Say OK" }] }],
      generationConfig: { maxOutputTokens: 5, temperature: 0 },
    }),
  });

  return { response, model };
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const provider = req.nextUrl.searchParams.get("provider") ?? "anthropic";
  if (!isAiProvider(provider)) {
    return NextResponse.json({ ok: false, error: "Invalid API key provider." }, { status: 422 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        anthropicKeyEnc: true,
        geminiKeyEnc: true,
      },
    });

    const encrypted = provider === "anthropic" ? user?.anthropicKeyEnc : user?.geminiKeyEnc;
    if (!encrypted) {
      return NextResponse.json({ ok: false, error: "No API key stored" }, { status: 422 });
    }

    let key: string;
    try {
      key = decryptKey(encrypted);
    } catch {
      return NextResponse.json({ ok: false, error: "Failed to decrypt stored key" }, { status: 500 });
    }

    const { response, model } = provider === "anthropic"
      ? await testAnthropicKey(key)
      : await testGeminiKey(key);

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      return NextResponse.json({ ok: false, error: errorText });
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: provider === "anthropic"
        ? { keyVerifiedAt: new Date() }
        : { geminiKeyVerifiedAt: new Date() },
    });

    return NextResponse.json({ ok: true, model, provider });
  } catch (err) {
    console.error("[settings/api-key/test POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

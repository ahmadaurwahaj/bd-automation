import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptKey, encryptKey } from "@/lib/crypto";

type AiProvider = "anthropic" | "gemini";

function isAiProvider(value: unknown): value is AiProvider {
  return value === "anthropic" || value === "gemini";
}

function maskKey(provider: AiProvider, encrypted: string | null) {
  if (!encrypted) return null;

  try {
    const decrypted = decryptKey(encrypted);
    if (provider === "anthropic") return `sk-ant-••••...••••${decrypted.slice(-4)}`;
    return `gemini-••••...••••${decrypted.slice(-4)}`;
  } catch {
    return provider === "anthropic" ? "sk-ant-••••...••••????" : "gemini-••••...••••????";
  }
}

function validateKey(provider: AiProvider, key: string) {
  if (provider === "anthropic") {
    return key.startsWith("sk-ant-") && key.length >= 20;
  }

  return key.length >= 20 && !/\s/.test(key);
}

function invalidKeyMessage(provider: AiProvider) {
  if (provider === "anthropic") {
    return "Invalid Anthropic API key. It must start with sk-ant-.";
  }

  return "Invalid Gemini API key. Paste the full key without spaces.";
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        anthropicKeyEnc: true,
        keyVerifiedAt: true,
        geminiKeyEnc: true,
        geminiKeyVerifiedAt: true,
        cvAiProvider: true,
      },
    });

    return NextResponse.json({
      activeCvProvider: isAiProvider(user?.cvAiProvider) ? user.cvAiProvider : "anthropic",
      providers: {
        anthropic: {
          hasKey: Boolean(user?.anthropicKeyEnc),
          maskedKey: maskKey("anthropic", user?.anthropicKeyEnc ?? null),
          verifiedAt: user?.keyVerifiedAt?.toISOString() ?? null,
        },
        gemini: {
          hasKey: Boolean(user?.geminiKeyEnc),
          maskedKey: maskKey("gemini", user?.geminiKeyEnc ?? null),
          verifiedAt: user?.geminiKeyVerifiedAt?.toISOString() ?? null,
        },
      },
    });
  } catch (err) {
    console.error("[settings/api-key GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { provider?: unknown; key?: unknown; activeCvProvider?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const dbUpdate: Record<string, unknown> = {};

  if (body.activeCvProvider !== undefined) {
    if (!isAiProvider(body.activeCvProvider)) {
      return NextResponse.json({ error: "Invalid CV AI provider." }, { status: 422 });
    }
    dbUpdate.cvAiProvider = body.activeCvProvider;
  }

  if (body.key !== undefined || body.provider !== undefined) {
    if (!isAiProvider(body.provider)) {
      return NextResponse.json({ error: "Invalid API key provider." }, { status: 422 });
    }

    if (typeof body.key !== "string" || !validateKey(body.provider, body.key.trim())) {
      return NextResponse.json({ error: invalidKeyMessage(body.provider) }, { status: 422 });
    }

    const encrypted = encryptKey(body.key.trim());
    if (body.provider === "anthropic") {
      dbUpdate.anthropicKeyEnc = encrypted;
      dbUpdate.keyVerifiedAt = null;
    } else {
      dbUpdate.geminiKeyEnc = encrypted;
      dbUpdate.geminiKeyVerifiedAt = null;
    }
  }

  if (Object.keys(dbUpdate).length === 0) {
    return NextResponse.json({ error: "No changes provided." }, { status: 400 });
  }

  try {
    if (isAiProvider(dbUpdate.cvAiProvider)) {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { anthropicKeyEnc: true, geminiKeyEnc: true },
      });
      const hasRequiredKey = dbUpdate.cvAiProvider === "gemini"
        ? Boolean(dbUpdate.geminiKeyEnc ?? user?.geminiKeyEnc)
        : Boolean(dbUpdate.anthropicKeyEnc ?? user?.anthropicKeyEnc);

      if (!hasRequiredKey) {
        const label = dbUpdate.cvAiProvider === "gemini" ? "Gemini" : "Anthropic";
        return NextResponse.json({ error: `Add a ${label} API key before selecting it for CV crafting.` }, { status: 422 });
      }
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: dbUpdate,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[settings/api-key POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const provider = req.nextUrl.searchParams.get("provider");
  if (!isAiProvider(provider)) {
    return NextResponse.json({ error: "Invalid API key provider." }, { status: 422 });
  }

  const data = provider === "anthropic"
    ? { anthropicKeyEnc: null, keyVerifiedAt: null }
    : { geminiKeyEnc: null, geminiKeyVerifiedAt: null };

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[settings/api-key DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

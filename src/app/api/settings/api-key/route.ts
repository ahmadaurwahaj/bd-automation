import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { encryptKey, decryptKey } from "@/lib/crypto";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { anthropicKeyEnc: true, keyVerifiedAt: true },
    });

    if (!user?.anthropicKeyEnc) {
      return NextResponse.json({ hasKey: false, maskedKey: null, verifiedAt: null });
    }

    let maskedKey: string | null = null;
    try {
      const decrypted = decryptKey(user.anthropicKeyEnc);
      const last4 = decrypted.slice(-4);
      maskedKey = `sk-ant-••••...••••${last4}`;
    } catch {
      maskedKey = "sk-ant-••••...••••????";
    }

    return NextResponse.json({
      hasKey: true,
      maskedKey,
      verifiedAt: user.keyVerifiedAt?.toISOString() ?? null,
    });
  } catch (err) {
    console.error("[settings/api-key GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { key?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const key = body.key;
  if (!key || !key.startsWith("sk-ant-") || key.length < 20) {
    return NextResponse.json(
      { error: "Invalid API key. Must start with sk-ant- and be at least 20 characters." },
      { status: 422 }
    );
  }

  try {
    const anthropicKeyEnc = encryptKey(key);
    await prisma.user.update({
      where: { id: session.user.id },
      data: { anthropicKeyEnc, keyVerifiedAt: new Date() },
    });

    const last4 = key.slice(-4);
    const maskedKey = `sk-ant-••••...••••${last4}`;

    return NextResponse.json({ ok: true, maskedKey });
  } catch (err) {
    console.error("[settings/api-key POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { anthropicKeyEnc: null, keyVerifiedAt: null },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[settings/api-key DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

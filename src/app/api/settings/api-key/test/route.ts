import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptKey } from "@/lib/crypto";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { anthropicKeyEnc: true },
    });

    if (!user?.anthropicKeyEnc) {
      return NextResponse.json({ ok: false, error: "No API key stored" }, { status: 422 });
    }

    let key: string;
    try {
      key = decryptKey(user.anthropicKeyEnc);
    } catch {
      return NextResponse.json({ ok: false, error: "Failed to decrypt stored key" }, { status: 500 });
    }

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

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      return NextResponse.json({ ok: false, error: errorText });
    }

    // Key is valid — update verifiedAt
    await prisma.user.update({
      where: { id: session.user.id },
      data: { keyVerifiedAt: new Date() },
    });

    return NextResponse.json({ ok: true, model });
  } catch (err) {
    console.error("[settings/api-key/test POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

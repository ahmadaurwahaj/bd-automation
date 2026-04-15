import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { encryptKey } from "@/lib/crypto";

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: {
    stepstoneEmail?: string | null;
    stepstonePassword?: string;
    xingEmail?: string | null;
    xingPassword?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const dbUpdate: Record<string, unknown> = {};
  if (body.stepstoneEmail !== undefined) dbUpdate.stepstoneEmail = body.stepstoneEmail;
  if (body.stepstonePassword) dbUpdate.stepstonePasswordEnc = encryptKey(body.stepstonePassword);
  if (body.xingEmail !== undefined) dbUpdate.xingEmail = body.xingEmail;
  if (body.xingPassword) dbUpdate.xingPasswordEnc = encryptKey(body.xingPassword);

  try {
    await prisma.profile.upsert({
      where: { userId: session.user.id },
      update: dbUpdate,
      create: { userId: session.user.id, ...dbUpdate },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[portals/credentials PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

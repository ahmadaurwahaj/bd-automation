import { NextResponse } from "next/server";
import fs from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { baseCVUrl: true },
  });

  if (!profile?.baseCVUrl) {
    return NextResponse.json({ error: "No base CV uploaded" }, { status: 404 });
  }

  let fileBuffer: Buffer;
  try {
    fileBuffer = await fs.readFile(profile.baseCVUrl);
  } catch {
    return NextResponse.json({ error: "Base CV file not found on disk" }, { status: 404 });
  }

  return new Response(new Uint8Array(fileBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="cv-base.pdf"',
    },
  });
}

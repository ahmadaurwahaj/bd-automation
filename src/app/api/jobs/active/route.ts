import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const job = await prisma.claudeJob
    .findFirst({
      where: { userId: session.user.id, status: "RUNNING" },
      orderBy: { startedAt: "desc" },
    })
    .catch(() => null);

  return NextResponse.json(job);
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const { jobId } = await req.json().catch(() => ({}));
  if (!jobId) return NextResponse.json({ error: "jobId required" }, { status: 400 });

  // Mark as cancelled in DB (actual SIGTERM is sent by the stream endpoint)
  await prisma.claudeJob
    .updateMany({
      where: { id: jobId, userId: session.user.id },
      data: { status: "ERROR" },
    })
    .catch(() => null);

  return NextResponse.json({ ok: true });
}

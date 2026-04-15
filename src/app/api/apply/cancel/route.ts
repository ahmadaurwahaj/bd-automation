import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { cancelApplication } from "@/lib/stagehand/submit";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const body = await req.json().catch(() => ({}));
  const { sessionId, jobId } = body as { sessionId: string; jobId: string };

  if (!sessionId || !jobId) return NextResponse.json({ error: "sessionId and jobId required" }, { status: 400 });

  await cancelApplication(sessionId);

  // Reset job + application status
  await Promise.all([
    prisma.job.update({ where: { id: jobId, userId }, data: { status: "CV_READY" } }),
    prisma.application.updateMany({
      where: { jobId },
      data: { status: "DRAFT", stagehandSessionId: null },
    }),
  ]);

  return NextResponse.json({ cancelled: true });
}

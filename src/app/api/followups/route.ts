// GET /api/followups?tab=current|pending — list user's follow-ups
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const tab = searchParams.get("tab") ?? "current";
  const now = new Date();
  // Normalise to start of today so "due today" shows in current
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrowStart = new Date(todayStart.getTime() + 86_400_000);

  const where =
    tab === "pending"
      ? { userId: session.user.id, status: "PENDING" as const, dueDate: { gte: tomorrowStart } }
      : { userId: session.user.id, status: "PENDING" as const, dueDate: { lt: tomorrowStart } };

  const followUps = await prisma.followUp.findMany({
    where,
    orderBy: { dueDate: "asc" },
    include: { job: { select: { id: true, title: true, company: true, applicationUrl: true } } },
  });

  return NextResponse.json(followUps);
}

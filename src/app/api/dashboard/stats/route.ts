import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const userId = session.user.id;

  // Fetch all applications for this user
  const apps = await prisma.application.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  }).catch(() => []);

  // KPI counts
  const total = apps.length;
  const applied = apps.filter((a) => ["Applied", "Responded", "Interview", "Offer"].includes(a.status)).length;
  const interviews = apps.filter((a) => ["Interview", "Offer"].includes(a.status)).length;
  const offers = apps.filter((a) => a.status === "Offer").length;
  const scores = apps.filter((a) => a.score !== null).map((a) => a.score as number);
  const avgScore = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null;

  // Funnel stages
  const funnel = [
    { stage: "Evaluated", count: apps.filter((a) => a.status === "Evaluated").length },
    { stage: "Applied",   count: apps.filter((a) => ["Applied", "Responded", "Interview", "Offer"].includes(a.status)).length },
    { stage: "Responded", count: apps.filter((a) => ["Responded", "Interview", "Offer"].includes(a.status)).length },
    { stage: "Interview", count: apps.filter((a) => ["Interview", "Offer"].includes(a.status)).length },
    { stage: "Offer",     count: apps.filter((a) => a.status === "Offer").length },
  ];

  // Recent 10
  const recent = apps.slice(0, 10).map((a) => ({
    id: a.id,
    company: a.company,
    role: a.role,
    score: a.score,
    status: a.status,
    date: a.date,
    reportPath: a.reportPath,
    jobUrl: a.jobUrl,
  }));

  return NextResponse.json({ total, applied, interviews, offers, avgScore, funnel, recent });
}

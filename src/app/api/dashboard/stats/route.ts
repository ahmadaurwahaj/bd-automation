import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const userId = session.user.id;

  // Fetch jobs with their statuses
  const jobs = await prisma.job.findMany({
    where: { userId },
    select: {
      id: true,
      title: true,
      company: true,
      status: true,
      matchScore: true,
      appliedAt: true,
      applicationUrl: true,
    },
    orderBy: { createdAt: "desc" },
  }).catch(() => []);

  // KPI counts based on Job.status
  const total      = jobs.length;
  const applied    = jobs.filter((j) => ["APPLIED", "INTERVIEW", "OFFER"].includes(j.status)).length;
  const interviews = jobs.filter((j) => ["INTERVIEW", "OFFER"].includes(j.status)).length;
  const offers     = jobs.filter((j) => j.status === "OFFER").length;
  const scores     = jobs.filter((j) => j.matchScore !== null).map((j) => j.matchScore as number);
  const avgScore   = scores.length ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null;

  // Funnel
  const funnel = [
    { stage: "Tracked",   count: total },
    { stage: "CV Ready",  count: jobs.filter((j) => ["CV_READY", "APPLYING", "APPLIED", "INTERVIEW", "OFFER"].includes(j.status)).length },
    { stage: "Applied",   count: applied },
    { stage: "Interview", count: interviews },
    { stage: "Offer",     count: offers },
  ];

  // Recent 10
  const recent = jobs.slice(0, 10).map((j) => ({
    id:      j.id,
    company: j.company,
    role:    j.title,
    score:   j.matchScore,
    status:  j.status,
    date:    j.appliedAt,
    jobUrl:  j.applicationUrl,
  }));

  return NextResponse.json({ total, applied, interviews, offers, avgScore, funnel, recent });
}

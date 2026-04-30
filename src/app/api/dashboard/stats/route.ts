import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const userId = session.user.id;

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
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  }).catch(() => []);

  const total      = jobs.length;
  const applied    = jobs.filter((j) => ["APPLIED", "INTERVIEW", "OFFER"].includes(j.status)).length;
  const interviews = jobs.filter((j) => ["INTERVIEW", "OFFER"].includes(j.status)).length;
  const offers     = jobs.filter((j) => j.status === "OFFER").length;
  const scores     = jobs.filter((j) => j.matchScore !== null).map((j) => j.matchScore as number);
  const avgScore   = scores.length ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null;

  // Funnel mapped to HTML pipeline stages
  const cvReady = jobs.filter((j) => ["CV_READY", "APPLYING", "PENDING_CONFIRMATION", "APPLIED", "INTERVIEW", "OFFER"].includes(j.status)).length;
  const funnel = [
    { stage: "Applied",   count: applied,    pct: total   > 0 ? Math.round((applied    / total)    * 100) : 0 },
    { stage: "Screening", count: cvReady,    pct: total   > 0 ? Math.round((cvReady    / total)    * 100) : 0 },
    { stage: "Interview", count: interviews, pct: applied > 0 ? Math.round((interviews / applied)  * 100) : 0 },
    { stage: "Offer",     count: offers,     pct: applied > 0 ? Math.round((offers     / applied)  * 100) : 0 },
    { stage: "Hired",     count: 0,          pct: 0 },
  ];

  // Recent jobs as activity feed (most recent 6)
  const activity = jobs.slice(0, 6).map((j) => {
    const statusText: Record<string, string> = {
      APPLIED:              "Application submitted for",
      INTERVIEW:            "Interview scheduled for",
      OFFER:                "Offer received from",
      CV_READY:             "CV crafted for",
      APPLYING:             "Auto-applying to",
      PENDING_CONFIRMATION: "Pending confirmation for",
      REJECTED:             "Rejected by",
      NOT_APPLIED:          "Job tracked for",
      WITHDRAWN:            "Withdrawn from",
    };
    const hoursAgo = Math.floor((Date.now() - new Date(j.createdAt).getTime()) / 3_600_000);
    const timeStr = hoursAgo < 1 ? "just now" : hoursAgo < 24 ? `${hoursAgo}h ago` : `${Math.floor(hoursAgo / 24)}d ago`;
    return {
      id:      j.id,
      text:    statusText[j.status] ?? "Tracked",
      role:    j.title,
      company: j.company,
      time:    timeStr,
      match:   j.matchScore,
    };
  });

  // Interview-stage jobs for the right column card
  const interviewJobs = jobs
    .filter((j) => ["INTERVIEW", "OFFER"].includes(j.status))
    .slice(0, 5)
    .map((j) => ({
      id:      j.id,
      role:    j.title,
      company: j.company,
      match:   j.matchScore,
      status:  j.status,
    }));

  // Top match job for the AI insight strip
  const topMatchJob = [...jobs]
    .filter((j) => j.matchScore !== null)
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))[0] ?? null;

  const topMatch = topMatchJob
    ? { role: topMatchJob.title, company: topMatchJob.company, match: topMatchJob.matchScore }
    : null;

  // Legacy "recent" field kept for backward compat
  const recent = jobs.slice(0, 10).map((j) => ({
    id:      j.id,
    company: j.company,
    role:    j.title,
    score:   j.matchScore,
    status:  j.status,
    date:    j.appliedAt,
    jobUrl:  j.applicationUrl,
  }));

  return NextResponse.json({
    total, applied, interviews, offers, avgScore,
    funnel, activity, interviewJobs, topMatch, recent,
  });
}

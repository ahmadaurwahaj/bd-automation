// GET /api/cron/followups — daily check for due follow-ups
// Protected by CRON_SECRET env var.
// Call from a cron service: GET /api/cron/followups with header Authorization: Bearer <CRON_SECRET>
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const now = new Date();
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  const due = await prisma.followUp.findMany({
    where: { status: "PENDING", dueDate: { lt: todayEnd } },
    include: {
      job: { select: { title: true, company: true } },
      user: { select: { email: true } },
    },
    orderBy: { dueDate: "asc" },
  });

  const summary = due.map((f) => ({
    id: f.id,
    userEmail: f.user.email,
    jobTitle: f.job.title,
    company: f.job.company,
    contactName: f.contactName,
    contactEmail: f.contactEmail,
    dueDate: f.dueDate,
    overdueDays: Math.floor((now.getTime() - f.dueDate.getTime()) / 86_400_000),
  }));

  console.log(`[cron/followups] ${summary.length} follow-up(s) due as of ${now.toISOString()}`);

  return NextResponse.json({ checkedAt: now, count: summary.length, items: summary });
}

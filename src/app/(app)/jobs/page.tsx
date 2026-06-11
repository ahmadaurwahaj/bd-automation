import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { JobsSplitPane } from "@/components/jobs/JobsSplitPane";

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ jobId?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { jobId } = await searchParams;

  const jobs = await prisma.job.findMany({
    where: {
      userId: session.user.id,
      OR: [
        { status: { in: ["NOT_APPLIED", "CV_READY"] } },
        ...(jobId ? [{ id: jobId }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      company: true,
      location: true,
      remotePolicy: true,
      salaryMin: true,
      salaryMax: true,
      salaryCurrency: true,
      salaryPeriod: true,
      description: true,
      matchScore: true,
      matchReasons: true,
      gaps: true,
      matchBreakdown: true,
      matchConfidence: true,
      matchWarnings: true,
      matchScoringVersion: true,
      status: true,
      source: true,
      postedAt: true,
      applicationUrl: true,
      companyType: true,
      isShortlisted: true,
      cvs: {
        select: { id: true },
        where: { isBase: false },
        take: 1,
      },
    },
  });

  return (
    <div style={{ display: "flex", flex: 1, overflow: "hidden", height: "100%" }}>
      <JobsSplitPane
        jobs={jobs.map((j) => ({ ...j, hasTailoredCV: j.cvs.length > 0 }))}
        selectedJobId={jobId ?? null}
      />
    </div>
  );
}

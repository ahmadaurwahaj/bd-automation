import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { JobsSplitPane } from "@/components/jobs/JobsSplitPane";

export default async function JobsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const jobs = await prisma.job.findMany({
    where: { 
      userId: session.user.id,
      status: { in: ["NOT_APPLIED", "CV_READY"] }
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
      status: true,
      source: true,
      postedAt: true,
      applicationUrl: true,
      companyType: true,
      isShortlisted: true,
    },
  });

  return (
    <div style={{ display: "flex", flex: 1, overflow: "hidden", height: "100%" }}>
      <JobsSplitPane jobs={jobs} />
    </div>
  );
}

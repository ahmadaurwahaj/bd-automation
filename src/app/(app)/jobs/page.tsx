import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { JobImportPanel } from "@/components/jobs/JobImportPanel";
import { JobCard } from "@/components/jobs/JobCard";
import { Zap } from "lucide-react";

export default async function JobsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const jobs = await prisma.job.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      cvs: { where: { isBase: false }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Dossier
        </p>
        <div className="flex items-end justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">Jobs</h1>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
              {jobs.length} job{jobs.length !== 1 ? "s" : ""}
            </span>
            <JobImportPanel />
          </div>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div
          className="border-2 p-12 flex flex-col items-center text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <Zap size={32} style={{ color: "var(--accent)", marginBottom: 16 }} />
          <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
            No jobs yet
          </p>
          <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
            Paste a JSON list of jobs you want to track and click <strong>Add Jobs</strong> above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              id={job.id}
              title={job.title}
              company={job.company}
              companyType={job.companyType}
              location={job.location}
              remotePolicy={job.remotePolicy}
              salaryMin={job.salaryMin}
              salaryMax={job.salaryMax}
              salaryCurrency={job.salaryCurrency}
              matchScore={job.matchScore}
              matchReasons={job.matchReasons}
              gaps={job.gaps}
              status={job.status}
              source={job.source}
              postedAt={job.postedAt}
              applicationUrl={job.applicationUrl}
              hasTailoredCV={job.cvs.length > 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}

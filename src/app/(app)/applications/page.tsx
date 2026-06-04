import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ApplicationsTable } from "@/components/applications/ApplicationsTable";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const jobs = await prisma.job.findMany({
    where: { 
      userId: session.user.id,
      status: { in: ["APPLYING", "PENDING_CONFIRMATION", "APPLIED", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"] }
    },
    orderBy: { updatedAt: "desc" },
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
      status: true,
      appliedAt: true,
      updatedAt: true,
      applicationUrl: true,
    },
  });

  return (
    <div className="p-8 max-w-7xl mx-auto h-full flex flex-col">
      <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 24, marginBottom: 32 }}>
        <p style={{ fontSize: 12, fontWeight: 500, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
          Track and Manage
        </p>
        <h1 style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize: 34, fontWeight: 400, fontStyle: "italic", color: "var(--fg)", letterSpacing: "-0.5px" }}>
          My <span style={{ fontStyle: "normal", fontWeight: 600 }}>Applications</span>
        </h1>
      </div>

      <div className="flex-1 overflow-hidden">
        <ApplicationsTable jobs={jobs} />
      </div>
    </div>
  );
}

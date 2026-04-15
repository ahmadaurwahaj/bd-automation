import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CVPageClient } from "@/components/cv/CVPageClient";

const APPLIED_STATUSES = new Set(["APPLIED", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"]);

export default async function CVEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const [job, profile] = await Promise.all([
    prisma.job.findUnique({
      where: { id, userId: session.user.id },
      include: {
        cvs: { where: { isBase: false }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.profile.findUnique({
      where: { userId: session.user.id },
      select: { baseCVText: true },
    }),
  ]);

  if (!job) notFound();

  const existingCV = job.cvs[0] ?? null;
  const isApplied = APPLIED_STATUSES.has(job.status);

  return (
    <CVPageClient
      jobId={job.id}
      jobTitle={job.title}
      company={job.company}
      jobDescription={job.description}
      gaps={job.gaps}
      existingCVId={existingCV?.id}
      existingCVContent={existingCV?.content ?? undefined}
      baseCVContent={profile?.baseCVText ?? undefined}
      isApplied={isApplied}
    />
  );
}

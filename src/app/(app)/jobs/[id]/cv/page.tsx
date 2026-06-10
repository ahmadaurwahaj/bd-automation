import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CVPageClient } from "@/components/cv/CVPageClient";

const APPLIED_STATUSES = new Set(["APPLIED", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function parseMissingSkillGap(gap: string) {
  const match = gap.match(/^missing required skills:\s*(.+)$/i);
  if (!match) return [];

  return match[1]
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
}

function uniqueKeywords(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const cleaned = value.trim();
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }

  return result;
}

function savedJobKeywords(jobRequirements: unknown, gaps: string[]) {
  const requirements = isRecord(jobRequirements) ? jobRequirements : {};
  const requirementSkills = [
    ...stringArray(requirements.requiredSkills),
    ...stringArray(requirements.preferredSkills),
    ...stringArray(requirements.matchedSkills),
    ...stringArray(requirements.missingRequiredSkills),
  ];
  const gapSkills = gaps.flatMap(parseMissingSkillGap);

  return uniqueKeywords([...requirementSkills, ...gapSkills]);
}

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
      jobKeywords={savedJobKeywords(job.jobRequirements, job.gaps)}
      gaps={job.gaps}
      existingCVId={existingCV?.id}
      existingCVContent={existingCV?.content ?? undefined}
      baseCVContent={profile?.baseCVText ?? undefined}
      isApplied={isApplied}
    />
  );
}

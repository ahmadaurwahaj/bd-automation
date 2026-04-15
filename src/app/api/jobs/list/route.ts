import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const jobs = await prisma.job.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      cvs: { where: { isBase: false }, orderBy: { createdAt: "desc" }, take: 1 },
      applications: { take: 1 },
    },
  });

  return NextResponse.json(jobs);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { title, company, companyType, location, remotePolicy, salaryMin, salaryMax, description, applicationUrl, source } = body;

  if (!title || !company || !description || !applicationUrl) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const job = await prisma.job.create({
    data: {
      userId: session.user.id,
      title,
      company,
      companyType: companyType ?? "other",
      location,
      remotePolicy,
      salaryMin,
      salaryMax,
      description,
      applicationUrl,
      source: source ?? "other",
    },
  });

  return NextResponse.json(job, { status: 201 });
}

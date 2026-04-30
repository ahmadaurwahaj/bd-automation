import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

const VALID_STATUSES = [
  "NOT_APPLIED",
  "CV_READY",
  "APPLYING",
  "PENDING_CONFIRMATION",
  "APPLIED",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "WITHDRAWN",
] as const;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const job = await prisma.job.findUnique({
    where: { id, userId: session.user.id },
    include: {
      cvs: { orderBy: { createdAt: "desc" } },
      applications: { take: 1 },
      contacts: true,
    },
  });

  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(job);
}

// PATCH /api/jobs/[id] — update mutable fields (status, notes, etc.)
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => ({})) as { status?: string };

  // Validate status
  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
  }

  const job = await prisma.job.update({
    where: { id, userId: session.user.id },
    data: {
      ...(body.status ? { status: body.status as (typeof VALID_STATUSES)[number] } : {}),
      ...(body.status === "APPLIED" ? { appliedAt: new Date() } : {}),
    },
  });

  return NextResponse.json(job);
}

// DELETE /api/jobs/[id]
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  await prisma.job.delete({ where: { id, userId: session.user.id } });
  return NextResponse.json({ ok: true });
}

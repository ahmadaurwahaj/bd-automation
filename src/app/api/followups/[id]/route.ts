// GET / PATCH / DELETE /api/followups/[id]
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const followUp = await prisma.followUp.findUnique({
    where: { id, userId: session.user.id },
    include: { job: true },
  });
  if (!followUp) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Return full history for this job
  const history = await prisma.followUp.findMany({
    where: { jobId: followUp.jobId, userId: session.user.id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ followUp, job: followUp.job, history });
}

// PATCH — mark sent + optionally schedule next follow-up
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => ({})) as {
    status?: string;
    notes?: string;
    nextDueDate?: string;   // if provided, create a new follow-up
    contactName?: string;
    contactEmail?: string;
    contactRole?: string;
  };

  const followUp = await prisma.followUp.findUnique({ where: { id, userId: session.user.id } });
  if (!followUp) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.followUp.update({
    where: { id },
    data: {
      ...(body.status === "SENT" ? { status: "SENT", sentAt: new Date() } : {}),
      ...(body.status === "SKIPPED" ? { status: "SKIPPED" } : {}),
      ...(body.notes !== undefined ? { notes: body.notes.trim() || null } : {}),
    },
  });

  // Create next follow-up if a date was provided
  let next = null;
  if (body.nextDueDate) {
    const nextDue = new Date(body.nextDueDate);
    if (!isNaN(nextDue.getTime())) {
      next = await prisma.followUp.create({
        data: {
          userId: session.user.id,
          jobId: followUp.jobId,
          dueDate: nextDue,
          type: followUp.type,
          attempt: followUp.attempt + 1,
          notes: body.notes?.trim() || null,
          // Carry forward contact info (or allow override)
          contactName: body.contactName?.trim() || followUp.contactName,
          contactEmail: body.contactEmail?.trim() || followUp.contactEmail,
          contactRole: body.contactRole?.trim() || followUp.contactRole,
        },
      });
    }
  }

  return NextResponse.json({ updated, next });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  await prisma.followUp.delete({ where: { id, userId: session.user.id } });
  return NextResponse.json({ ok: true });
}

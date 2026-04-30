// POST /api/jobs/[id]/followups — create a follow-up for a job
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: jobId } = await params;

  // Verify job belongs to user
  const job = await prisma.job.findUnique({ where: { id: jobId, userId: session.user.id } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  let body: {
    dueDate?: string;
    notes?: string;
    contactName?: string;
    contactEmail?: string;
    contactRole?: string;
    type?: string;
  };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  if (!body.dueDate) return NextResponse.json({ error: "dueDate is required" }, { status: 400 });
  const dueDate = new Date(body.dueDate);
  if (isNaN(dueDate.getTime())) return NextResponse.json({ error: "Invalid dueDate" }, { status: 400 });

  const followUp = await prisma.followUp.create({
    data: {
      userId: session.user.id,
      jobId,
      dueDate,
      type: body.type === "PORTAL_CHECK" ? "PORTAL_CHECK" : "EMAIL",
      notes: body.notes?.trim() || null,
      contactName: body.contactName?.trim() || null,
      contactEmail: body.contactEmail?.trim() || null,
      contactRole: body.contactRole?.trim() || null,
    },
    include: { job: { select: { title: true, company: true } } },
  });

  return NextResponse.json(followUp, { status: 201 });
}

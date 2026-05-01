import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { isShortlisted } = body;

    if (typeof isShortlisted !== "boolean") {
      return NextResponse.json({ error: "isShortlisted must be a boolean" }, { status: 400 });
    }

    // Verify ownership
    const job = await prisma.job.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const updated = await prisma.job.update({
      where: { id },
      data: { isShortlisted },
      select: {
        id: true,
        isShortlisted: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update job shortlisting status:", error);
    return NextResponse.json(
      { error: "Failed to update status" },
      { status: 500 }
    );
  }
}

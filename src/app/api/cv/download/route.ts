import { NextResponse } from "next/server";
import fs from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

function safeFilename(name: string) {
  return name.replace(/[^a-z0-9_\-]/gi, "_").replace(/_+/g, "_").slice(0, 80);
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const cvId = searchParams.get("cvId");
  if (!cvId) return NextResponse.json({ error: "cvId required" }, { status: 400 });

  const cv = await prisma.cV.findUnique({ where: { id: cvId, userId: session.user.id } });
  if (!cv) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!cv.fileUrl) {
    return NextResponse.json({ error: "No exported file for this CV" }, { status: 404 });
  }

  let fileBuffer: Buffer;
  try {
    fileBuffer = await fs.readFile(cv.fileUrl);
  } catch {
    return NextResponse.json({ error: "File not found on disk" }, { status: 404 });
  }

  const filename = safeFilename(cv.name) + ".pdf";

  return new Response(new Uint8Array(fileBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

// GET  /api/settings/photo   — serve the user's profile photo
// POST /api/settings/photo   — upload a new profile photo (JPEG or PNG, max 5 MB)
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { userDataDir } from "@/lib/files";
import path from "path";
import fs from "fs/promises";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/jpg", "image/webp"];

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = await prisma.profile.findUnique({
    where: { userId: session.user.id },
    select: { profilePhotoPath: true },
  });

  if (!profile?.profilePhotoPath) {
    return NextResponse.json({ error: "No photo uploaded" }, { status: 404 });
  }

  try {
    const buffer = await fs.readFile(profile.profilePhotoPath);
    const ext = path.extname(profile.profilePhotoPath).toLowerCase();
    const mime = ext === ".png" ? "image/png" : "image/jpeg";

    return new Response(buffer, {
      headers: {
        "Content-Type": mime,
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo file not found" }, { status: 404 });
  }
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) return NextResponse.json({ error: "Invalid form data" }, { status: 400 });

  const file = formData.get("photo");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "photo field is required" }, { status: 400 });
  }

  // Validate type
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, or WebP images are accepted" },
      { status: 415 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_BYTES) {
    return NextResponse.json({ error: "Photo must be under 5 MB" }, { status: 413 });
  }

  // Save to disk
  const ext = file.type === "image/png" ? ".png" : ".jpg";
  const userId = session.user.id;
  const dir = userDataDir(userId);
  await fs.mkdir(dir, { recursive: true });

  const filePath = path.join(dir, `photo${ext}`);

  // Remove old photo if different extension
  for (const old of [".jpg", ".jpeg", ".png", ".webp"]) {
    if (old !== ext) {
      await fs.unlink(path.join(dir, `photo${old}`)).catch(() => {});
    }
  }

  await fs.writeFile(filePath, Buffer.from(arrayBuffer));

  // Update profile
  await prisma.profile.update({
    where: { userId },
    data: { profilePhotoPath: filePath },
  });

  return NextResponse.json({ ok: true, path: filePath });
}

// PATCH /api/settings/photo — toggle includePhotoInCv
export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({})) as { includePhotoInCv?: boolean };

  await prisma.profile.update({
    where: { userId: session.user.id },
    data: { includePhotoInCv: !!body.includePhotoInCv },
  });

  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { auth } from "@/auth";
import { userDataDir } from "@/lib/files";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const portalsPath = path.join(userDataDir(session.user.id), "portals.yml");
    const content = await fs.readFile(portalsPath, "utf8").catch(() => "");
    return NextResponse.json({ content });
  } catch (err) {
    console.error("[settings/portals GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { content?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.content !== "string") {
    return NextResponse.json({ error: "content must be a string" }, { status: 422 });
  }

  try {
    const portalsPath = path.join(userDataDir(session.user.id), "portals.yml");
    await fs.mkdir(path.dirname(portalsPath), { recursive: true });
    await fs.writeFile(portalsPath, body.content, "utf8");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[settings/portals POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

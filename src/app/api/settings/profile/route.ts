import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import yaml from "js-yaml";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { userDataDir } from "@/lib/files";

const CAREER_OPS_ROOT =
  process.env.CAREER_OPS_ROOT ?? path.resolve(process.cwd(), "..");

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const userId = session.user.id;

    const [user, profile] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
      prisma.profile.findUnique({ where: { userId } }),
    ]);

    const profileYmlPath = path.join(userDataDir(userId), "profile.yml");
    let profileYml: unknown = null;
    try {
      const raw = await fs.readFile(profileYmlPath, "utf8");
      profileYml = yaml.load(raw);
    } catch {
      // file may not exist yet
    }

    return NextResponse.json({ user, profile, profileYml });
  } catch (err) {
    console.error("[settings/profile GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: {
    fullName?: string;
    phone?: string;
    location?: string;
    headline?: string;
    linkedin?: string;
    github?: string;
    portfolioUrl?: string;
    targetRoles?: string[];
    archetypes?: string[];
    seniority?: string;
    remotePreference?: string;
    compensationMin?: string;
    compensationMax?: string;
    compensationCurrency?: string;
    superpowers?: string[];
    narrative?: string;
    minScore?: number;
    keywords?: string[];
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const userId = session.user.id;

    // Update DB Profile
    const dbUpdate: Record<string, unknown> = {};
    if (body.fullName !== undefined) dbUpdate.fullName = body.fullName;
    if (body.phone !== undefined) dbUpdate.phone = body.phone;
    if (body.location !== undefined) dbUpdate.location = body.location;
    if (body.headline !== undefined) dbUpdate.headline = body.headline;
    if (body.linkedin !== undefined) dbUpdate.linkedin = body.linkedin;
    if (body.github !== undefined) dbUpdate.github = body.github;
    if (body.portfolioUrl !== undefined) dbUpdate.portfolioUrl = body.portfolioUrl;
    if (body.targetRoles !== undefined) dbUpdate.targetRoles = body.targetRoles;
    if (body.archetypes !== undefined) dbUpdate.archetypes = body.archetypes;
    if (body.seniority !== undefined) dbUpdate.seniority = body.seniority;
    if (body.remotePreference !== undefined) dbUpdate.remotePreference = body.remotePreference;
    if (body.compensationMin !== undefined) dbUpdate.compensationMin = body.compensationMin;
    if (body.compensationMax !== undefined) dbUpdate.compensationMax = body.compensationMax;
    if (body.compensationCurrency !== undefined) dbUpdate.compensationCurrency = body.compensationCurrency;
    if (body.superpowers !== undefined) dbUpdate.superpowers = body.superpowers;
    if (body.narrative !== undefined) dbUpdate.narrative = body.narrative;

    const [user, profile] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
      prisma.profile.upsert({
        where: { userId },
        update: dbUpdate,
        create: { userId, fullName: body.fullName ?? "", targetRoles: body.targetRoles ?? [], archetypes: body.archetypes ?? [], ...dbUpdate },
      }),
    ]);

    // Build and write profile.yml
    const profileYmlPath = path.join(userDataDir(userId), "profile.yml");

    // Read existing yml to merge (so we don't blow away fields we don't manage)
    let existing: Record<string, unknown> = {};
    try {
      const raw = await fs.readFile(profileYmlPath, "utf8");
      existing = (yaml.load(raw) as Record<string, unknown>) ?? {};
    } catch {
      // no existing file — start fresh
    }

    const merged = {
      candidate: {
        name: body.fullName ?? (existing.candidate as Record<string, unknown>)?.name ?? "",
        email: user?.email ?? "",
        location: body.location ?? (existing.candidate as Record<string, unknown>)?.location ?? "",
        headline: body.headline ?? (existing.candidate as Record<string, unknown>)?.headline ?? "",
      },
      targets: {
        roles: body.targetRoles ?? (existing.targets as Record<string, unknown>)?.roles ?? [],
        seniority: body.seniority ?? (existing.targets as Record<string, unknown>)?.seniority ?? "",
        archetypes: body.archetypes ?? (existing.targets as Record<string, unknown>)?.archetypes ?? [],
        remote_preference:
          body.remotePreference ??
          (existing.targets as Record<string, unknown>)?.remote_preference ??
          "No preference",
      },
      compensation: {
        min: body.compensationMin ?? (existing.compensation as Record<string, unknown>)?.min ?? "",
        max: body.compensationMax ?? (existing.compensation as Record<string, unknown>)?.max ?? "",
        currency:
          body.compensationCurrency ??
          (existing.compensation as Record<string, unknown>)?.currency ??
          "USD",
        walkaway:
          body.compensationMin ??
          (existing.compensation as Record<string, unknown>)?.walkaway ??
          "",
      },
      narrative: {
        headline: body.headline ?? (existing.narrative as Record<string, unknown>)?.headline ?? "",
        superpowers:
          body.superpowers ?? (existing.narrative as Record<string, unknown>)?.superpowers ?? [],
        summary: body.narrative ?? (existing.narrative as Record<string, unknown>)?.summary ?? "",
      },
      search: {
        min_score: body.minScore ?? (existing.search as Record<string, unknown>)?.min_score ?? 3.5,
        keywords: body.keywords ?? (existing.search as Record<string, unknown>)?.keywords ?? [],
      },
    };

    await fs.mkdir(path.dirname(profileYmlPath), { recursive: true });
    await fs.writeFile(profileYmlPath, yaml.dump(merged), "utf8");

    return NextResponse.json({ profile, profileYml: merged });
  } catch (err) {
    console.error("[settings/profile PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

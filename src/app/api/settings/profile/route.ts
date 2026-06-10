import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [user, profile] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } }),
      prisma.profile.findUnique({ where: { userId: session.user.id } }),
    ]);

    return NextResponse.json({ user, profile });
  } catch (err) {
    console.error("[settings/profile GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: {
    email?: string;
    fullName?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    city?: string;
    country?: string;
    address?: string;
    headline?: string;
    linkedinUrl?: string;
    githubUrl?: string;
    xingUrl?: string;
    portfolioUrl?: string;
    websiteUrl?: string;
    currentRole?: string;
    currentCompany?: string;
    yearsExperience?: number | null;
    noticePeriod?: string;
    salaryExpectationMin?: number | null;
    salaryExpectationMax?: number | null;
    salaryExpectationCurrency?: string;
    remotePreference?: string;
    targetRoles?: string[];
    technicalSkills?: string[];
    softSkills?: string[];
    education?: unknown;
    experience?: unknown;
    languages?: unknown;
    professionalSummary?: string;
    motivationSummary?: string;
    cvCraftInstructions?: string;
    certifications?: string[];
    targetLocations?: string[];
    preferredContractType?: string;
    workPermit?: string;
    rightToWork?: string;
    requiresSponsorship?: boolean;
    willingToRelocate?: boolean;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const userId = session.user.id;
    const dbUpdate: Record<string, unknown> = {};

    if (body.email     !== undefined) dbUpdate.email     = body.email || null; // empty string → null (use auth email)
    if (body.fullName  !== undefined) dbUpdate.fullName  = body.fullName;
    if (body.firstName !== undefined) dbUpdate.firstName = body.firstName;
    if (body.lastName !== undefined) dbUpdate.lastName = body.lastName;
    if (body.phone !== undefined) dbUpdate.phone = body.phone;
    if (body.city !== undefined) dbUpdate.city = body.city;
    if (body.country !== undefined) dbUpdate.country = body.country;
    if (body.address !== undefined) dbUpdate.address = body.address;
    if (body.headline !== undefined) dbUpdate.headline = body.headline;
    if (body.linkedinUrl !== undefined) dbUpdate.linkedinUrl = body.linkedinUrl;
    if (body.githubUrl !== undefined) dbUpdate.githubUrl = body.githubUrl;
    if (body.xingUrl !== undefined) dbUpdate.xingUrl = body.xingUrl;
    if (body.portfolioUrl !== undefined) dbUpdate.portfolioUrl = body.portfolioUrl;
    if (body.websiteUrl !== undefined) dbUpdate.websiteUrl = body.websiteUrl;
    if (body.currentRole !== undefined) dbUpdate.currentRole = body.currentRole;
    if (body.currentCompany !== undefined) dbUpdate.currentCompany = body.currentCompany;
    if (body.yearsExperience !== undefined) dbUpdate.yearsExperience = body.yearsExperience;
    if (body.noticePeriod !== undefined) dbUpdate.noticePeriod = body.noticePeriod;
    if (body.salaryExpectationMin !== undefined) dbUpdate.salaryExpectationMin = body.salaryExpectationMin;
    if (body.salaryExpectationMax !== undefined) dbUpdate.salaryExpectationMax = body.salaryExpectationMax;
    if (body.salaryExpectationCurrency !== undefined) dbUpdate.salaryExpectationCurrency = body.salaryExpectationCurrency;
    if (body.remotePreference !== undefined) dbUpdate.remotePreference = body.remotePreference;
    if (body.targetRoles !== undefined) dbUpdate.targetRoles = body.targetRoles;
    if (body.technicalSkills !== undefined) dbUpdate.technicalSkills = body.technicalSkills;
    if (body.softSkills !== undefined) dbUpdate.softSkills = body.softSkills;
    if (body.education !== undefined) dbUpdate.education = body.education;
    if (body.experience !== undefined) dbUpdate.experience = body.experience;
    if (body.languages !== undefined) dbUpdate.languages = body.languages;
    if (body.professionalSummary !== undefined) dbUpdate.professionalSummary = body.professionalSummary;
    if (body.motivationSummary      !== undefined) dbUpdate.motivationSummary      = body.motivationSummary;
    if (body.cvCraftInstructions   !== undefined) dbUpdate.cvCraftInstructions   = body.cvCraftInstructions || null;
    if (body.certifications !== undefined) dbUpdate.certifications = body.certifications;
    if (body.targetLocations !== undefined) dbUpdate.targetLocations = body.targetLocations;
    if (body.preferredContractType !== undefined) dbUpdate.preferredContractType = body.preferredContractType || null;
    if (body.workPermit !== undefined) dbUpdate.workPermit = body.workPermit || null;
    if (body.rightToWork !== undefined) dbUpdate.rightToWork = body.rightToWork || null;
    if (body.requiresSponsorship !== undefined) dbUpdate.requiresSponsorship = body.requiresSponsorship;
    if (body.willingToRelocate !== undefined) dbUpdate.willingToRelocate = body.willingToRelocate;

    const profile = await prisma.profile.upsert({
      where: { userId },
      update: dbUpdate,
      create: { userId, ...dbUpdate },
    });

    return NextResponse.json({ profile });
  } catch (err) {
    console.error("[settings/profile PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

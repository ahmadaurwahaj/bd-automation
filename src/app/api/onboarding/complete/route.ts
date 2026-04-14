import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { encryptKey } from "@/lib/crypto";
import { createUserFiles } from "@/lib/files";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  location: z.string().optional(),
  headline: z.string().optional(),
  narrative: z.string().optional(),
  superpowers: z.array(z.string()).optional(),
  archetypes: z.array(z.string()).optional(),
  seniority: z.string().optional(),
  targetRoles: z.array(z.string()).optional(),
  compensationMin: z.string().optional(),
  compensationMax: z.string().optional(),
  compensationCurrency: z.string().optional(),
  remotePreference: z.string().optional(),
  cvContent: z.string().optional(),
  apiKey: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  minScore: z.number().optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const data = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }

  const passwordHash = await hash(data.password, 12);

  let anthropicKeyEnc: string | undefined;
  let keyVerifiedAt: Date | undefined;
  if (data.apiKey) {
    anthropicKeyEnc = encryptKey(data.apiKey);
    keyVerifiedAt = new Date();
  }

  const user = await prisma.user.create({
    data: {
      email: data.email,
      passwordHash,
      ...(anthropicKeyEnc ? { anthropicKeyEnc, keyVerifiedAt } : {}),
      profile: {
        create: {
          fullName: data.fullName,
          location: data.location,
          headline: data.headline,
          narrative: data.narrative,
          targetRoles: data.targetRoles ?? [],
          archetypes: data.archetypes ?? [],
          compensationMin: data.compensationMin,
          compensationMax: data.compensationMax,
          compensationCurrency: data.compensationCurrency ?? "USD",
          onboardingDone: true,
        },
      },
    },
    select: { id: true, email: true },
  });

  // Create filesystem structure for the user
  try {
    await createUserFiles(user.id, {
      fullName: data.fullName,
      email: data.email,
      location: data.location,
      headline: data.headline,
      narrative: data.narrative,
      superpowers: data.superpowers,
      archetypes: data.archetypes,
      seniority: data.seniority,
      targetRoles: data.targetRoles,
      compensationMin: data.compensationMin,
      compensationMax: data.compensationMax,
      compensationCurrency: data.compensationCurrency,
      remotePreference: data.remotePreference,
      cvContent: data.cvContent,
      keywords: data.keywords,
      minScore: data.minScore,
    });
  } catch (err) {
    console.error("Failed to create user files:", err);
    // Non-fatal — user can still log in and set up files later
  }

  return NextResponse.json({ id: user.id, email: user.email }, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { encryptKey } from "@/lib/crypto";
import { ensureOutputDir } from "@/lib/files";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  city: z.string().optional(),
  headline: z.string().optional(),
  professionalSummary: z.string().optional(),
  currentRole: z.string().optional(),
  targetRoles: z.array(z.string()).optional(),
  salaryExpectationMin: z.number().optional(),
  salaryExpectationMax: z.number().optional(),
  salaryExpectationCurrency: z.string().optional(),
  remotePreference: z.string().optional(),
  apiKey: z.string().optional(),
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
          city: data.city ?? null,
          headline: data.headline ?? null,
          professionalSummary: data.professionalSummary ?? null,
          currentRole: data.currentRole ?? null,
          targetRoles: data.targetRoles ?? [],
          salaryExpectationMin: data.salaryExpectationMin ?? null,
          salaryExpectationMax: data.salaryExpectationMax ?? null,
          salaryExpectationCurrency: data.salaryExpectationCurrency ?? "EUR",
          remotePreference: data.remotePreference ?? null,
          onboardingDone: true,
        },
      },
    },
    select: { id: true, email: true },
  });

  // Ensure output directory exists for future CV exports
  await ensureOutputDir(user.id).catch((err) => {
    console.error("Failed to create output dir:", err);
  });

  return NextResponse.json({ id: user.id, email: user.email }, { status: 201 });
}

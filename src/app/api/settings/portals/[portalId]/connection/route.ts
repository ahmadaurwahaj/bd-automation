import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  decryptPortalCredentials,
  encryptPortalCredentials,
  normalizeLoginUrl,
} from "@/lib/apply/portal-connections";

type RouteContext = {
  params: Promise<{ portalId: string }>;
};

async function findOwnedPortal(portalId: string, userId: string) {
  return prisma.portal.findFirst({
    where: {
      id: portalId,
      isActive: true,
      OR: [{ createdByUserId: null }, { createdByUserId: userId }],
    },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { portalId } = await context.params;
  const userId = session.user.id;
  const portal = await findOwnedPortal(portalId, userId);
  if (!portal) {
    return NextResponse.json({ error: "Portal not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const loginUrl = normalizeLoginUrl(
    typeof body.loginUrl === "string" ? body.loginUrl : null
  );

  if (body.loginUrl && !loginUrl) {
    return NextResponse.json({ error: "Login URL must be a valid HTTPS URL." }, { status: 400 });
  }

  const existing = await prisma.userPortalConnection.findUnique({
    where: { userId_portalId: { userId, portalId } },
  });

  if (!username) {
    await prisma.userPortalConnection.upsert({
      where: { userId_portalId: { userId, portalId } },
      update: {
        username: null,
        loginUrl,
        credentialsEnc: null,
        status: "DISCONNECTED",
        lastError: null,
        lastVerifiedAt: null,
      },
      create: {
        userId,
        portalId,
        loginUrl,
        status: "DISCONNECTED",
      },
    });
    return NextResponse.json({ ok: true });
  }

  let nextPassword = password;
  if (!nextPassword && existing?.credentialsEnc) {
    try {
      nextPassword = decryptPortalCredentials(existing.credentialsEnc).password;
    } catch {
      return NextResponse.json(
        { error: "Existing credentials could not be decrypted. Enter the password again." },
        { status: 400 }
      );
    }
  }

  if (!nextPassword) {
    return NextResponse.json(
      { error: "Password is required for a new portal connection." },
      { status: 400 }
    );
  }

  const credentialsEnc = encryptPortalCredentials({
    username,
    password: nextPassword,
    loginUrl: loginUrl ?? undefined,
  });

  await prisma.userPortalConnection.upsert({
    where: { userId_portalId: { userId, portalId } },
    update: {
      username,
      loginUrl,
      credentialsEnc,
      status: "CONNECTED",
      lastError: null,
    },
    create: {
      userId,
      portalId,
      username,
      loginUrl,
      credentialsEnc,
      status: "CONNECTED",
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { portalId } = await context.params;
  const userId = session.user.id;
  const portal = await findOwnedPortal(portalId, userId);
  if (!portal) {
    return NextResponse.json({ error: "Portal not found." }, { status: 404 });
  }

  await prisma.userPortalConnection.upsert({
    where: { userId_portalId: { userId, portalId } },
    update: {
      username: null,
      loginUrl: null,
      credentialsEnc: null,
      status: "DISCONNECTED",
      lastError: null,
      lastVerifiedAt: null,
    },
    create: {
      userId,
      portalId,
      status: "DISCONNECTED",
    },
  });

  return NextResponse.json({ ok: true });
}

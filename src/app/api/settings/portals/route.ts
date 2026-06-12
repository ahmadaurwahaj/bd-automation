import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  ensureDefaultPortals,
  normalizeDomainPattern,
  normalizeLoginUrl,
  slugifyPortalName,
  syncLegacyPortalCredentialsForUser,
} from "@/lib/apply/portal-connections";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  await ensureDefaultPortals();
  await syncLegacyPortalCredentialsForUser(userId);

  const portals = await prisma.portal.findMany({
    where: {
      isActive: true,
      OR: [{ createdByUserId: null }, { createdByUserId: userId }],
    },
    orderBy: [{ createdByUserId: "asc" }, { name: "asc" }],
    include: {
      connections: {
        where: { userId },
        take: 1,
      },
    },
  });

  return NextResponse.json({
    portals: portals.map((portal) => {
      const connection = portal.connections[0] ?? null;
      return {
        id: portal.id,
        name: portal.name,
        slug: portal.slug,
        domainPatterns: portal.domainPatterns,
        authStrategy: portal.authStrategy,
        isCustom: portal.createdByUserId === userId,
        connection: connection
          ? {
              status: connection.status,
              username: connection.username,
              loginUrl: connection.loginUrl,
              hasPassword: Boolean(connection.credentialsEnc),
              lastVerifiedAt: connection.lastVerifiedAt,
              lastError: connection.lastError,
            }
          : null,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const domain = typeof body.domain === "string" ? body.domain.trim() : "";
  const loginUrl = normalizeLoginUrl(
    typeof body.loginUrl === "string" ? body.loginUrl : null
  );
  const domainPattern = normalizeDomainPattern(domain);

  if (!name) {
    return NextResponse.json({ error: "Portal name is required." }, { status: 400 });
  }
  if (!domainPattern) {
    return NextResponse.json({ error: "Enter a specific valid portal domain." }, { status: 400 });
  }
  if (body.loginUrl && !loginUrl) {
    return NextResponse.json({ error: "Login URL must be a valid HTTPS URL." }, { status: 400 });
  }

  const baseSlug = slugifyPortalName(name);
  if (!baseSlug) {
    return NextResponse.json({ error: "Portal name cannot create a valid slug." }, { status: 400 });
  }

  const slugPrefix = `${baseSlug}-${session.user.id.slice(0, 8)}`;
  let slug = slugPrefix;
  for (let index = 2; index < 20; index += 1) {
    const existing = await prisma.portal.findUnique({ where: { slug } });
    if (!existing) break;
    slug = `${slugPrefix}-${index}`;
  }

  const portal = await prisma.portal.create({
    data: {
      name,
      slug,
      domainPatterns: [domainPattern],
      authStrategy: "PASSWORD",
      createdByUserId: session.user.id,
    },
  });

  if (loginUrl) {
    await prisma.userPortalConnection.create({
      data: {
        userId: session.user.id,
        portalId: portal.id,
        status: "DISCONNECTED",
        loginUrl,
      },
    });
  }

  return NextResponse.json({ portal }, { status: 201 });
}

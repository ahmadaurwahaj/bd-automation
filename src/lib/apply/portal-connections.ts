import { prisma } from "@/lib/db";
import { decryptKey, encryptKey } from "@/lib/crypto";
import type { Portal, PortalAuthStrategy, UserPortalConnection } from "@/generated/prisma";

export type PortalCredentials = {
  username: string;
  password: string;
  loginUrl?: string;
};

export type PortalConnectionMatch = {
  portal: Portal;
  connection: UserPortalConnection | null;
};

export const DEFAULT_PORTALS: Array<{
  name: string;
  slug: string;
  domainPatterns: string[];
  authStrategy: PortalAuthStrategy;
}> = [
  {
    name: "StepStone",
    slug: "stepstone",
    domainPatterns: ["stepstone.de", "stepstone.com", "stepstone.at"],
    authStrategy: "PASSWORD",
  },
  {
    name: "Xing",
    slug: "xing",
    domainPatterns: ["xing.com"],
    authStrategy: "PASSWORD",
  },
  {
    name: "Workday",
    slug: "workday",
    domainPatterns: ["myworkdayjobs.com", "workday.com"],
    authStrategy: "PASSWORD",
  },
  {
    name: "Personio",
    slug: "personio",
    domainPatterns: ["personio.de", "personio.com"],
    authStrategy: "NONE",
  },
];

const BROAD_DOMAIN_PATTERNS = new Set([
  "com",
  "de",
  "net",
  "org",
  "co",
  "co.uk",
  "localhost",
]);

export function slugifyPortalName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function normalizeHostname(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (!value) return null;

  try {
    const parsed = new URL(value.includes("://") ? value : `https://${value}`);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function normalizeDomainPattern(input: string): string | null {
  const host = normalizeHostname(input);
  if (!host) return null;
  if (BROAD_DOMAIN_PATTERNS.has(host)) return null;
  if (!host.includes(".")) return null;
  return host;
}

export function normalizeLoginUrl(input?: string | null): string | null {
  const value = input?.trim();
  if (!value) return null;

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function hostMatchesPattern(host: string, pattern: string): boolean {
  const normalizedHost = host.replace(/^www\./, "").toLowerCase();
  const normalizedPattern = pattern.replace(/^www\./, "").toLowerCase();
  return (
    normalizedHost === normalizedPattern ||
    normalizedHost.endsWith(`.${normalizedPattern}`)
  );
}

export function encryptPortalCredentials(credentials: PortalCredentials): string {
  return encryptKey(JSON.stringify(credentials));
}

export function decryptPortalCredentials(credentialsEnc: string): PortalCredentials {
  const parsed = JSON.parse(decryptKey(credentialsEnc)) as Partial<PortalCredentials>;
  if (!parsed.username || !parsed.password) {
    throw new Error("Portal credentials are incomplete.");
  }
  return {
    username: parsed.username,
    password: parsed.password,
    loginUrl: parsed.loginUrl,
  };
}

export async function ensureDefaultPortals(): Promise<void> {
  await Promise.all(
    DEFAULT_PORTALS.map((portal) =>
      prisma.portal.upsert({
        where: { slug: portal.slug },
        update: {
          name: portal.name,
          domainPatterns: portal.domainPatterns,
          authStrategy: portal.authStrategy,
          isActive: true,
          createdByUserId: null,
        },
        create: {
          name: portal.name,
          slug: portal.slug,
          domainPatterns: portal.domainPatterns,
          authStrategy: portal.authStrategy,
          isActive: true,
        },
      })
    )
  );
}

export async function syncLegacyPortalCredentialsForUser(userId: string): Promise<void> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      stepstoneEmail: true,
      stepstonePasswordEnc: true,
      xingEmail: true,
      xingPasswordEnc: true,
    },
  });

  if (!profile) return;

  const legacy = [
    {
      slug: "stepstone",
      username: profile.stepstoneEmail,
      passwordEnc: profile.stepstonePasswordEnc,
    },
    {
      slug: "xing",
      username: profile.xingEmail,
      passwordEnc: profile.xingPasswordEnc,
    },
  ];

  for (const item of legacy) {
    if (!item.username || !item.passwordEnc) continue;
    const portal = await prisma.portal.findUnique({ where: { slug: item.slug } });
    if (!portal) continue;
    const existing = await prisma.userPortalConnection.findUnique({
      where: { userId_portalId: { userId, portalId: portal.id } },
      select: { credentialsEnc: true },
    });
    if (existing?.credentialsEnc) continue;

    try {
      const password = decryptKey(item.passwordEnc);
      await prisma.userPortalConnection.upsert({
        where: { userId_portalId: { userId, portalId: portal.id } },
        update: {
          username: item.username,
          credentialsEnc: encryptPortalCredentials({ username: item.username, password }),
          status: "CONNECTED",
          lastError: null,
        },
        create: {
          userId,
          portalId: portal.id,
          username: item.username,
          credentialsEnc: encryptPortalCredentials({ username: item.username, password }),
          status: "CONNECTED",
        },
      });
    } catch {
      // Legacy credential migration should not block settings/apply flows.
    }
  }
}

export async function findPortalConnectionForUrl(
  userId: string,
  url: string
): Promise<PortalConnectionMatch | null> {
  const host = normalizeHostname(url);
  if (!host) return null;

  await ensureDefaultPortals();
  await syncLegacyPortalCredentialsForUser(userId);

  const portals = await prisma.portal.findMany({
    where: {
      isActive: true,
      OR: [{ createdByUserId: null }, { createdByUserId: userId }],
    },
    include: {
      connections: {
        where: { userId },
        take: 1,
      },
    },
  });

  const matches = portals
    .filter((portal) =>
      portal.domainPatterns.some((pattern) => hostMatchesPattern(host, pattern))
    )
    .sort((a, b) => {
      const longestA = Math.max(...a.domainPatterns.map((pattern) => pattern.length));
      const longestB = Math.max(...b.domainPatterns.map((pattern) => pattern.length));
      return longestB - longestA;
    });

  const portal = matches[0];
  if (!portal) return null;

  return {
    portal,
    connection: portal.connections[0] ?? null,
  };
}

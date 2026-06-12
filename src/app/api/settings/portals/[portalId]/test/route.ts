import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { createStagehandInstance, validateStagehandEnvironment } from "@/lib/apply/stagehand-client";
import { decryptPortalCredentials } from "@/lib/apply/portal-connections";
import { loginToPortalIfNeeded } from "@/lib/apply/portal-login";

type RouteContext = {
  params: Promise<{ portalId: string }>;
};

export async function POST(_req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stagehandConfigError = validateStagehandEnvironment();
  if (stagehandConfigError) {
    return NextResponse.json(
      { error: stagehandConfigError.code, message: stagehandConfigError.message },
      { status: 400 }
    );
  }

  const { portalId } = await context.params;
  const userId = session.user.id;
  const connection = await prisma.userPortalConnection.findFirst({
    where: {
      userId,
      portalId,
      portal: {
        isActive: true,
        OR: [{ createdByUserId: null }, { createdByUserId: userId }],
      },
    },
    include: { portal: true },
  });

  if (!connection?.credentialsEnc) {
    return NextResponse.json(
      { error: "No saved credentials for this portal." },
      { status: 400 }
    );
  }

  let stagehand: Awaited<ReturnType<typeof createStagehandInstance>> | null = null;
  try {
    const credentials = decryptPortalCredentials(connection.credentialsEnc);
    const startUrl =
      credentials.loginUrl ??
      connection.loginUrl ??
      `https://${connection.portal.domainPatterns[0]}`;

    stagehand = await createStagehandInstance({ userId });
    const page = stagehand.context.pages()[0];
    await page.goto(startUrl, { waitUntil: "domcontentloaded" });

    const result = await loginToPortalIfNeeded(stagehand, {
      portal: connection.portal,
      credentials,
      currentUrl: startUrl,
    });

    if (result.status === "LOGGED_IN" || result.status === "SKIPPED_ALREADY_AUTHED") {
      await prisma.userPortalConnection.update({
        where: { id: connection.id },
        data: {
          status: "CONNECTED",
          lastVerifiedAt: new Date(),
          lastError: null,
        },
      });
      return NextResponse.json({ ok: true, status: "CONNECTED" });
    }

    const status = result.status === "NEEDS_USER_INPUT" ? "NEEDS_REAUTH" : "FAILED";
    await prisma.userPortalConnection.update({
      where: { id: connection.id },
      data: {
        status,
        lastError: result.reason,
      },
    });
    return NextResponse.json({ ok: false, status, message: result.reason }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Portal connection test failed.";
    await prisma.userPortalConnection.update({
      where: { id: connection.id },
      data: { status: "FAILED", lastError: message },
    });
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (stagehand) {
      await stagehand.close().catch(() => null);
    }
  }
}

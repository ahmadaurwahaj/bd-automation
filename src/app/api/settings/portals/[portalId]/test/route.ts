import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { decryptPortalCredentials } from "@/lib/apply/portal-connections";

type RouteContext = {
  params: Promise<{ portalId: string }>;
};

export async function POST(_req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  try {
    decryptPortalCredentials(connection.credentialsEnc);
    await prisma.userPortalConnection.update({
      where: { id: connection.id },
      data: {
        status: "CONNECTED",
        lastVerifiedAt: new Date(),
        lastError: null,
      },
    });
    return NextResponse.json({
      ok: true,
      status: "CONNECTED",
      message: "Credentials are saved and decryptable. Live login is handled by the local Playwright worker during apply.",
    });
  } catch {
    await prisma.userPortalConnection.update({
      where: { id: connection.id },
      data: {
        status: "FAILED",
        lastError: "Saved portal credentials could not be decrypted.",
      },
    });
    return NextResponse.json(
      { error: "Saved portal credentials could not be decrypted." },
      { status: 400 }
    );
  }
}

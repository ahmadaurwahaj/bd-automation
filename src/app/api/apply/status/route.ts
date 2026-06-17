// src/app/api/apply/status/route.ts
// Polling endpoint — client calls every 3s while automation is running.
// Returns safe, masked data only — no raw keys, passwords, or full personal fields.

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { maskFieldValue } from "@/lib/apply/candidate-payload";
import { inspectLocalPlaywrightSession } from "@/lib/apply/local-playwright-worker-client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const applicationId = req.nextUrl.searchParams.get("applicationId");

  if (!applicationId)
    return NextResponse.json({ error: "applicationId required" }, { status: 400 });

  // Load application (ownership check via userId)
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      userId: true,
      jobId: true,
      status: true,
      portalType: true,
      resolvedApplicationUrl: true,
      formScreenshot: true,
      formFieldsSummary: true,
      formWarnings: true,
      confirmationRef: true,
      errorMessage: true,
      automationSessions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          currentStep: true,
          liveSessionUrl: true,
          expiresAt: true,
          lastErrorCode: true,
          lastErrorMessage: true,
          provider: true,
        },
      },
    },
  });

  if (!application || application.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const automationSession = application.automationSessions[0] ?? null;

  // Check session expiry — mark EXPIRED if TTL passed and still in active state
  if (
    automationSession &&
    ["STARTING", "RUNNING", "NEEDS_USER_INPUT", "READY_FOR_REVIEW"].includes(
      automationSession.status
    ) &&
    new Date(automationSession.expiresAt) < new Date()
  ) {
    await Promise.all([
      prisma.applicationAutomationSession.update({
        where: { id: automationSession.id },
        data: { status: "EXPIRED" },
      }),
      prisma.application.update({
        where: { id: applicationId },
        data: { status: "EXPIRED" },
      }),
      prisma.job.update({
        where: { id: application.jobId },
        data: { status: "CV_READY" },
      }),
    ]);
    automationSession.status = "EXPIRED";
  }

  if (
    automationSession &&
    automationSession.provider === "local-playwright" &&
    application.status === "SUBMITTING" &&
    automationSession.status === "SUBMITTING"
  ) {
    const inspected = await inspectLocalPlaywrightSession({
      applicationId: application.id,
      automationSessionId: automationSession.id,
      mode: "submit",
    });

    if (inspected.status === "SUBMITTED") {
      const now = new Date();
      const confirmationRef = inspected.confirmationRef ?? `APP-${Date.now()}`;
      await Promise.all([
        prisma.application.update({
          where: { id: application.id },
          data: {
            status: "SUBMITTED",
            confirmationRef,
            submittedAt: now,
            errorMessage: null,
          },
        }),
        prisma.applicationAutomationSession.update({
          where: { id: automationSession.id },
          data: {
            status: "SUBMITTED",
            currentStep: "Submitted",
            lastErrorCode: null,
            lastErrorMessage: null,
          },
        }),
        prisma.job.update({
          where: { id: application.jobId },
          data: { status: "APPLIED", appliedAt: now },
        }),
      ]);

      application.status = "SUBMITTED";
      application.confirmationRef = confirmationRef;
      application.errorMessage = null;
      automationSession.status = "SUBMITTED";
      automationSession.currentStep = "Submitted";
      automationSession.lastErrorCode = null;
      automationSession.lastErrorMessage = null;
    }
  }

  // Mask sensitive values in field summary before returning to client
  type FieldEntry = { label: string; value: string; status: string };
  const rawSummary = application.formFieldsSummary as FieldEntry[] | null;
  const maskedSummary = rawSummary
    ? rawSummary.map((f) => ({ ...f, value: maskFieldValue(f.label, f.value) }))
    : null;

  return NextResponse.json({
    applicationId: application.id,
    automationSessionId: automationSession?.id ?? null,
    status: application.status,
    currentStep: automationSession?.currentStep ?? null,
    portalType: application.portalType ?? null,
    resolvedApplicationUrl: application.resolvedApplicationUrl ?? null,
    screenshot: application.formScreenshot ?? null,
    fieldSummary: maskedSummary,
    warnings: application.formWarnings ?? [],
    liveSessionUrl: automationSession?.liveSessionUrl ?? null,
    expiresAt: automationSession?.expiresAt?.toISOString() ?? null,
    confirmationRef: application.confirmationRef ?? null,
    error: automationSession?.lastErrorMessage ?? application.errorMessage ?? null,
    errorCode: automationSession?.lastErrorCode ?? null,
  });
}

// src/lib/apply/jobs/prepare-application-job.ts
// Inngest background function: prepares an application with the local Playwright worker.

import { inngest } from "@/lib/inngest/client";
import { prisma } from "@/lib/db";
import {
  decryptPortalCredentials,
  ensureDefaultPortals,
  findPortalConnectionForUrl,
} from "@/lib/apply/portal-connections";
import { maskFieldValue } from "@/lib/apply/candidate-payload";
import { auditEvent, AUDIT } from "@/lib/apply/audit";
import { ApplyError, toErrorCode, ERROR_MESSAGES } from "@/lib/apply/errors";
import { prepareWithLocalPlaywright } from "@/lib/apply/local-playwright-worker-client";
import { Prisma } from "@/generated/prisma";

export type PrepareEventData = {
  applicationId: string;
  automationSessionId: string;
  userId: string;
  jobId: string;
};

export const prepareApplicationJob = inngest.createFunction(
  { id: "apply.prepare", retries: 0, triggers: [{ event: "apply/prepare" }] },
  async ({ event }: { event: { data: PrepareEventData } }) => {
    const { applicationId, automationSessionId, userId, jobId } = event.data;

    async function setStep(step: string) {
      await prisma.applicationAutomationSession.update({
        where: { id: automationSessionId },
        data: { status: "RUNNING", currentStep: step, lastHeartbeatAt: new Date() },
      });
    }

    async function failSession(code: string, message: string) {
      await Promise.all([
        prisma.applicationAutomationSession.update({
          where: { id: automationSessionId },
          data: { status: "FAILED", lastErrorCode: code, lastErrorMessage: message },
        }),
        prisma.application.update({
          where: { id: applicationId },
          data: { status: "FAILED", errorMessage: message },
        }),
        prisma.job.update({
          where: { id: jobId },
          data: { status: "CV_READY" },
        }),
        auditEvent({
          userId,
          applicationId,
          type: AUDIT.PREPARE_FAILED,
          message,
          metadata: { code },
        }),
      ]);
    }

    try {
      await auditEvent({ userId, applicationId, type: AUDIT.PREPARE_STARTED });

      const activeSession = await prisma.applicationAutomationSession.findFirst({
        where: {
          userId,
          applicationId,
          status: { in: ["STARTING", "RUNNING", "NEEDS_USER_INPUT", "READY_FOR_REVIEW", "SUBMITTING"] },
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });

      if (activeSession?.id !== automationSessionId) {
        await prisma.applicationAutomationSession.update({
          where: { id: automationSessionId },
          data: {
            status: "CANCELLED",
            currentStep: "Skipped because a newer browser session exists",
          },
        });
        return { status: "CANCELLED" };
      }

      const [job, tailoredCV, profile, user] = await Promise.all([
        prisma.job.findUnique({ where: { id: jobId, userId } }),
        prisma.cV.findFirst({
          where: { jobId, userId, isBase: false },
          orderBy: { createdAt: "desc" },
        }),
        prisma.profile.findUnique({ where: { userId } }),
        prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
      ]);

      if (!job) throw new ApplyError("FORM_NOT_FOUND", "Job not found.");
      if (!tailoredCV) throw new ApplyError("MISSING_TAILORED_CV", "No tailored CV found.");

      await setStep("Starting local browser session");

      await ensureDefaultPortals();
      const portalConnectionMatch = await findPortalConnectionForUrl(userId, job.applicationUrl);
      let portalCredentials: {
        username: string;
        password: string;
        loginUrl?: string | null;
      } | null = null;

      if (portalConnectionMatch?.connection?.credentialsEnc) {
        try {
          const credentials = decryptPortalCredentials(portalConnectionMatch.connection.credentialsEnc);
          portalCredentials = {
            username: credentials.username,
            password: credentials.password,
            loginUrl: credentials.loginUrl,
          };
        } catch {
          throw new ApplyError(
            "PORTAL_CREDENTIALS_INVALID",
            "Saved portal credentials could not be decrypted. Re-enter them in Settings -> Portals."
          );
        }
      }

      const workerResult = await prepareWithLocalPlaywright({
        applicationId,
        automationSessionId,
        job,
        profile,
        userEmail: user?.email ?? "",
        tailoredCV,
        portalCredentials,
      });

      const fieldSummary = (workerResult.fieldSummary ?? []).map((field) => ({
        ...field,
        value: maskFieldValue(field.label, field.value),
      }));

      if (workerResult.status === "READY_FOR_REVIEW") {
        const resolvedUrl = workerResult.resolvedUrl ?? job.applicationUrl;
        await Promise.all([
          prisma.application.update({
            where: { id: applicationId },
            data: {
              status: "READY_FOR_REVIEW",
              resolvedApplicationUrl: resolvedUrl,
              formFieldsSummary: fieldSummary as Prisma.InputJsonValue,
              formWarnings: workerResult.warnings ?? [],
              formScreenshot: workerResult.screenshot ?? null,
              lastPreparedAt: new Date(),
            },
          }),
          prisma.job.update({
            where: { id: jobId },
            data: { status: "PENDING_CONFIRMATION" },
          }),
          prisma.applicationAutomationSession.update({
            where: { id: automationSessionId },
            data: {
              status: "READY_FOR_REVIEW",
              provider: "local-playwright",
              resolvedUrl,
              currentStep: "Ready for review",
              lastErrorCode: null,
              lastErrorMessage: null,
              lastHeartbeatAt: new Date(),
            },
          }),
        ]);

        await auditEvent({ userId, applicationId, type: AUDIT.PREPARE_READY });
        return { status: "READY_FOR_REVIEW" };
      }

      if (workerResult.status === "NEEDS_USER_INPUT") {
        await Promise.all([
          prisma.application.update({
            where: { id: applicationId },
            data: {
              status: "NEEDS_USER_INPUT",
              resolvedApplicationUrl: workerResult.resolvedUrl ?? job.applicationUrl,
              formFieldsSummary: fieldSummary as Prisma.InputJsonValue,
              formWarnings: workerResult.warnings ?? [],
              formScreenshot: workerResult.screenshot ?? null,
              errorMessage: workerResult.errorMessage ?? null,
            },
          }),
          prisma.applicationAutomationSession.update({
            where: { id: automationSessionId },
            data: {
              status: "NEEDS_USER_INPUT",
              provider: "local-playwright",
              resolvedUrl: workerResult.resolvedUrl ?? job.applicationUrl,
              currentStep: workerResult.errorMessage ?? "Waiting for user input",
              lastErrorCode: workerResult.errorCode ?? null,
              lastErrorMessage: workerResult.errorMessage ?? null,
              lastHeartbeatAt: new Date(),
            },
          }),
        ]);

        await auditEvent({
          userId,
          applicationId,
          type: AUDIT.PREPARE_READY,
          message: workerResult.errorMessage ?? "Application needs user input.",
          metadata: { status: "NEEDS_USER_INPUT", warnings: workerResult.warnings ?? [] },
        });
        return { status: "NEEDS_USER_INPUT" };
      }

      throw new ApplyError(
        workerResult.errorCode === "FORM_NOT_FOUND" ? "FORM_NOT_FOUND" : "SUBMIT_FAILED",
        workerResult.errorMessage ?? "Local Playwright worker could not prepare this application."
      );
    } catch (err) {
      const code = toErrorCode(err);
      const message =
        err instanceof ApplyError ? err.message : ERROR_MESSAGES[code];
      await failSession(code, message).catch(console.error);
      throw err;
    }
  }
);

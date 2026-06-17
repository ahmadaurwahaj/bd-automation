// src/lib/apply/jobs/submit-application-job.ts
// Inngest background function: asks the local Playwright worker to submit the reviewed application.

import { inngest } from "@/lib/inngest/client";
import { prisma } from "@/lib/db";
import { auditEvent, AUDIT } from "@/lib/apply/audit";
import { ApplyError, toErrorCode, ERROR_MESSAGES } from "@/lib/apply/errors";
import { submitWithLocalPlaywright } from "@/lib/apply/local-playwright-worker-client";

export type SubmitEventData = {
  applicationId: string;
  automationSessionId: string;
  userId: string;
  jobId: string;
};

export const submitApplicationJob = inngest.createFunction(
  { id: "apply.submit", retries: 0, triggers: [{ event: "apply/submit" }] },
  async ({ event }: { event: { data: SubmitEventData } }) => {
    const { applicationId, automationSessionId, userId, jobId } = event.data;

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
        prisma.job.update({ where: { id: jobId }, data: { status: "CV_READY" } }),
        auditEvent({
          userId,
          applicationId,
          type: AUDIT.SUBMIT_FAILED,
          message,
          metadata: { code },
        }),
      ]);
    }

    try {
      const application = await prisma.application.findUnique({
        where: { id: applicationId },
        select: { consentConfirmedAt: true },
      });

      if (!application?.consentConfirmedAt) {
        throw new ApplyError("SUBMIT_FAILED", "User consent not confirmed. Submit rejected.");
      }

      await auditEvent({ userId, applicationId, type: AUDIT.SUBMIT_STARTED });

      await Promise.all([
        prisma.applicationAutomationSession.update({
          where: { id: automationSessionId },
          data: { status: "SUBMITTING", currentStep: "Starting submission" },
        }),
        prisma.application.update({
          where: { id: applicationId },
          data: { status: "SUBMITTING" },
        }),
      ]);

      const workerResult = await submitWithLocalPlaywright({
        applicationId,
        automationSessionId,
      });

      if (workerResult.status !== "SUBMITTED") {
        throw new ApplyError(
          workerResult.errorCode === "SESSION_EXPIRED" ? "SESSION_EXPIRED" : "SUBMIT_FAILED",
          workerResult.errorMessage ?? "The local Playwright worker could not submit this application."
        );
      }

      const confirmationRef = workerResult.confirmationRef ?? `APP-${Date.now()}`;
      const now = new Date();
      await Promise.all([
        prisma.application.update({
          where: { id: applicationId },
          data: {
            status: "SUBMITTED",
            confirmationRef,
            submittedAt: now,
            errorMessage: null,
          },
        }),
        prisma.applicationAutomationSession.update({
          where: { id: automationSessionId },
          data: {
            status: "SUBMITTED",
            currentStep: "Submitted",
            lastErrorCode: null,
            lastErrorMessage: null,
          },
        }),
        prisma.job.update({
          where: { id: jobId },
          data: { status: "APPLIED", appliedAt: now },
        }),
      ]);

      const job = await prisma.job.findUnique({
        where: { id: jobId },
        select: { followUpDays: true },
      });

      await prisma.followUp.upsert({
        where: { id: `fu_${jobId}` },
        create: {
          id: `fu_${jobId}`,
          userId,
          jobId,
          dueDate: new Date(Date.now() + (job?.followUpDays ?? 7) * 24 * 60 * 60 * 1000),
          type: "EMAIL",
          status: "PENDING",
        },
        update: {},
      });

      await auditEvent({
        userId,
        applicationId,
        type: AUDIT.SUBMIT_SUCCESS,
        metadata: { confirmationRef },
      });

      return { status: "SUBMITTED", confirmationRef };
    } catch (err) {
      const code = toErrorCode(err);
      const message =
        err instanceof ApplyError ? err.message : ERROR_MESSAGES[code];
      await failSession(code, message).catch(console.error);
      if (err instanceof ApplyError) {
        return { status: "FAILED", code, message };
      }
      throw err;
    }
  }
);

// src/lib/apply/jobs/submit-application-job.ts
// Inngest background function: resumes browser session and submits the application.
// Uses Stagehand v3 API: act(string), extract(string, zodSchema), context.pages()[0].

import { z } from "zod";
import { inngest } from "@/lib/inngest/client";
import { prisma } from "@/lib/db";
import { createStagehandInstance } from "@/lib/apply/stagehand-client";
import { auditEvent, AUDIT } from "@/lib/apply/audit";
import { ApplyError, toErrorCode, ERROR_MESSAGES } from "@/lib/apply/errors";
import {
  isLocalStagehandEnv,
  takeLocalStagehandSession,
} from "@/lib/apply/local-session-store";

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

    let stagehand: Awaited<ReturnType<typeof createStagehandInstance>> | null = null;

    try {
      // 1. Safety check: consent must be confirmed
      const application = await prisma.application.findUnique({
        where: { id: applicationId },
        select: {
          consentConfirmedAt: true,
          resolvedApplicationUrl: true,
          formFieldsSummary: true,
        },
      });

      if (!application?.consentConfirmedAt) {
        throw new ApplyError("SUBMIT_FAILED", "User consent not confirmed. Submit rejected.");
      }

      const automationSession = await prisma.applicationAutomationSession.findUnique({
        where: { id: automationSessionId },
        select: {
          browserbaseSessionId: true,
          status: true,
          expiresAt: true,
          resolvedUrl: true,
        },
      });

      await auditEvent({ userId, applicationId, type: AUDIT.SUBMIT_STARTED });

      await prisma.applicationAutomationSession.update({
        where: { id: automationSessionId },
        data: { status: "SUBMITTING", currentStep: "Starting submission" },
      });
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: "SUBMITTING" },
      });

      // 2. Check session expiry
      const sessionExpired =
        !automationSession ||
        automationSession.status === "EXPIRED" ||
        new Date(automationSession.expiresAt) < new Date();

      if (isLocalStagehandEnv() && !sessionExpired) {
        stagehand = takeLocalStagehandSession(automationSessionId);
        if (!stagehand) {
          throw new ApplyError(
            "SESSION_EXPIRED",
            "The local browser session expired. Prepare the application again."
          );
        }
      } else if (sessionExpired) {
        // Fresh session — navigate directly to resolved URL
        stagehand = await createStagehandInstance({ userId });
        const resolvedUrl =
          automationSession?.resolvedUrl ?? application.resolvedApplicationUrl;
        if (!resolvedUrl) {
          throw new ApplyError("SUBMIT_FAILED", "No resolved application URL available.");
        }
        const page = stagehand.context.pages()[0];
        await page.goto(resolvedUrl, { waitUntil: "networkidle" });
      } else {
        // Resume existing Browserbase session
        stagehand = await createStagehandInstance({
          userId,
          browserbaseSessionId: automationSession?.browserbaseSessionId ?? undefined,
        });
      }

      await prisma.applicationAutomationSession.update({
        where: { id: automationSessionId },
        data: { currentStep: "Locating submit button", lastHeartbeatAt: new Date() },
      });

      // 3. Submit — v3: act takes a plain string
      await stagehand.act(
        "Click the final submit or send application button. " +
          "This is the main form submission action, not a save draft or preview button."
      );

      // 4. Wait for post-submit state. Some job portals keep long-polling or
      // analytics requests open, so networkidle is not reliable enough to make
      // submission fail by itself.
      const page = stagehand.context.pages()[0];
      try {
        await page.waitForLoadState("networkidle", 15_000);
      } catch (error) {
        console.warn("[apply.submit] networkidle wait timed out after submit; continuing to inspect page", error);
        await page.waitForTimeout(2_000);
      }

      // 5. Extract confirmation — v3: extract(string, zodSchema)
      const confirmationData = await stagehand.extract(
        "Determine whether the application was submitted successfully or the page is showing validation errors. " +
          "Return submitted=true only if there is a confirmation, success message, thank-you message, or application received message. " +
          "Return submitted=false if the form is still visible with missing required field errors. " +
          "Return confirmationRef as a reference number or short confirmation message when available. " +
          "Return errors as the visible validation errors if submission did not complete.",
        z.object({
          submitted: z.boolean(),
          confirmationRef: z.string().optional(),
          message: z.string().optional(),
          errors: z.array(z.string()).optional(),
        })
      );

      if (!confirmationData?.submitted) {
        const errorText = confirmationData?.errors?.length
          ? confirmationData.errors.join("; ")
          : confirmationData?.message ?? "The portal did not show a submission confirmation.";
        throw new ApplyError("SUBMIT_FAILED", errorText);
      }

      const confirmationRef =
        confirmationData.confirmationRef ??
        confirmationData.message ??
        `APP-${Date.now()}`;

      // 6. Mark everything submitted
      const now = new Date();
      await Promise.all([
        prisma.application.update({
          where: { id: applicationId },
          data: {
            status: "SUBMITTED",
            confirmationRef,
            submittedAt: now,
            stagehandSessionId: null,
          },
        }),
        prisma.applicationAutomationSession.update({
          where: { id: automationSessionId },
          data: { status: "SUBMITTED", currentStep: "Submitted" },
        }),
        prisma.job.update({
          where: { id: jobId },
          data: { status: "APPLIED", appliedAt: now },
        }),
      ]);

      // 7. Auto-create follow-up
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
    } finally {
      if (stagehand) {
        try {
          await stagehand.close();
        } catch {
          // ignore
        }
      }
    }
  }
);

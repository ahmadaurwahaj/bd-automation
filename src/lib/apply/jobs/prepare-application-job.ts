// src/lib/apply/jobs/prepare-application-job.ts
// Inngest background function: full Stagehand v3 prepare flow.
// All Stagehand calls use v3 API: act(string), extract(string, schema), observe(string),
// stagehand.context.pages()[0] for page access.

import { z } from "zod";
import { inngest } from "@/lib/inngest/client";
import { prisma } from "@/lib/db";
import { createStagehandInstance } from "@/lib/apply/stagehand-client";
import { detectPortal } from "@/lib/apply/portal-registry";
import {
  decryptPortalCredentials,
  ensureDefaultPortals,
  findPortalConnectionForUrl,
} from "@/lib/apply/portal-connections";
import { loginToPortalIfNeeded } from "@/lib/apply/portal-login";
import { navigateToApplicationForm } from "@/lib/apply/navigation";
import { extractFormFields, buildFieldSummary } from "@/lib/apply/form-extraction";
import { fillForm, uploadCV } from "@/lib/apply/form-fill";
import { buildCandidatePayload, maskFieldValue } from "@/lib/apply/candidate-payload";
import {
  findRequiredScreeningQuestions,
  generateScreeningAnswers,
} from "@/lib/apply/screening-answers";
import { captureReviewScreenshot } from "@/lib/apply/screenshot";
import { auditEvent, AUDIT } from "@/lib/apply/audit";
import { ApplyError, toErrorCode, ERROR_MESSAGES } from "@/lib/apply/errors";
import {
  isLocalStagehandEnv,
  storeLocalStagehandSession,
} from "@/lib/apply/local-session-store";
import { Prisma } from "@/generated/prisma";

export type PrepareEventData = {
  applicationId: string;
  automationSessionId: string;
  userId: string;
  jobId: string;
};

export const prepareApplicationJob = inngest.createFunction(
  { id: "apply.prepare", retries: 1, triggers: [{ event: "apply/prepare" }] },
  async ({ event }: { event: { data: PrepareEventData } }) => {
    const { applicationId, automationSessionId, userId, jobId } = event.data;

    async function setStep(step: string) {
      await prisma.applicationAutomationSession.update({
        where: { id: automationSessionId },
        data: { currentStep: step, lastHeartbeatAt: new Date() },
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

    let stagehand: Awaited<ReturnType<typeof createStagehandInstance>> | null = null;
    let keepStagehandOpen = false;

    try {
      await auditEvent({ userId, applicationId, type: AUDIT.PREPARE_STARTED });

      // 1. Load required records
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

      await setStep("Starting browser session");

      // 2. Create isolated Stagehand instance.
      stagehand = await createStagehandInstance({ userId });

      // v3 accessors for Browserbase session metadata
      const bbSessionId = stagehand.browserbaseSessionID ?? undefined;
      const liveSessionUrl = stagehand.browserbaseDebugURL ?? undefined;

      await prisma.applicationAutomationSession.update({
        where: { id: automationSessionId },
        data: {
          status: "RUNNING",
          browserbaseSessionId: bbSessionId,
          liveSessionUrl: liveSessionUrl,
        },
      });

      await setStep("Opening application page");

      // 3. Navigate to job URL — v3: stagehand.context.pages()[0]
      const page = stagehand.context.pages()[0];
      await page.goto(job.applicationUrl, { waitUntil: "domcontentloaded" });

      await setStep("Resolving application form");

      // 4. Resolve detail page → form URL
      let resolvedUrl = await navigateToApplicationForm(stagehand);

      await auditEvent({
        userId,
        applicationId,
        type: AUDIT.PREPARE_NAVIGATED,
        metadata: { resolvedUrl },
      });

      // 5. Detect portal
      const portal = detectPortal(resolvedUrl);

      await auditEvent({
        userId,
        applicationId,
        type: AUDIT.PREPARE_PORTAL_DETECTED,
        metadata: { portalId: portal.id, support: portal.support },
      });

      if (portal.support === "BLOCKED") {
        throw new ApplyError(
          "PORTAL_BLOCKED",
          `${portal.id} does not support automated applications.`
        );
      }

      await prisma.application.update({
        where: { id: applicationId },
        data: { portalType: portal.id, resolvedApplicationUrl: resolvedUrl },
      });

      await ensureDefaultPortals();
      const portalConnectionMatch = await findPortalConnectionForUrl(userId, resolvedUrl);
      const passwordPortal =
        portalConnectionMatch?.portal.authStrategy === "PASSWORD" ||
        (!portalConnectionMatch && portal.requiresAuth);

      if (passwordPortal && portalConnectionMatch?.portal) {
        await setStep("Checking portal login");
        await auditEvent({
          userId,
          applicationId,
          type: AUDIT.PREPARE_PORTAL_LOGIN_STARTED,
          metadata: { portalId: portalConnectionMatch.portal.id, slug: portalConnectionMatch.portal.slug },
        });

        let credentials = null;
        if (portalConnectionMatch.connection?.credentialsEnc) {
          try {
            credentials = decryptPortalCredentials(portalConnectionMatch.connection.credentialsEnc);
          } catch {
            throw new ApplyError(
              "PORTAL_CREDENTIALS_INVALID",
              "Saved portal credentials could not be decrypted. Re-enter them in Settings → Portals."
            );
          }
        }

        const loginResult = await loginToPortalIfNeeded(stagehand, {
          portal: portalConnectionMatch.portal,
          credentials,
          currentUrl: resolvedUrl,
        });

        if (loginResult.status === "NEEDS_USER_INPUT") {
          await auditEvent({
            userId,
            applicationId,
            type: AUDIT.PREPARE_PORTAL_LOGIN_FAILED,
            message: "Portal verification required",
            metadata: { portalId: portalConnectionMatch.portal.id },
          });
          if (portalConnectionMatch.connection) {
            await prisma.userPortalConnection.update({
              where: { id: portalConnectionMatch.connection.id },
              data: { status: "NEEDS_REAUTH", lastError: loginResult.reason },
            });
          }
          await prisma.applicationAutomationSession.update({
            where: { id: automationSessionId },
            data: {
              status: "NEEDS_USER_INPUT",
              currentStep: "Waiting for portal verification",
            },
          });
          await prisma.application.update({
            where: { id: applicationId },
            data: { status: "NEEDS_USER_INPUT" },
          });
          keepStagehandOpen = true;
          if (isLocalStagehandEnv()) {
            storeLocalStagehandSession(automationSessionId, stagehand);
          }
          return { status: "NEEDS_USER_INPUT", liveSessionUrl };
        }

        if (loginResult.status === "FAILED") {
          if (!credentials) {
            throw new ApplyError(
              "PORTAL_CONNECTION_REQUIRED",
              "This portal requires login credentials. Connect it in Settings → Portals."
            );
          }
          await auditEvent({
            userId,
            applicationId,
            type: AUDIT.PREPARE_PORTAL_LOGIN_FAILED,
            message: loginResult.reason,
            metadata: { portalId: portalConnectionMatch.portal.id },
          });
          if (portalConnectionMatch.connection) {
            await prisma.userPortalConnection.update({
              where: { id: portalConnectionMatch.connection.id },
              data: { status: "FAILED", lastError: loginResult.reason },
            });
          }
          throw new ApplyError("LOGIN_FAILED", loginResult.reason);
        }

        if (portalConnectionMatch.connection) {
          await prisma.userPortalConnection.update({
            where: { id: portalConnectionMatch.connection.id },
            data: { status: "CONNECTED", lastVerifiedAt: new Date(), lastError: null },
          });
        }
        await auditEvent({
          userId,
          applicationId,
          type: AUDIT.PREPARE_PORTAL_LOGIN_SUCCESS,
          metadata: { portalId: portalConnectionMatch.portal.id, status: loginResult.status },
        });

        resolvedUrl = await navigateToApplicationForm(stagehand);
        await prisma.application.update({
          where: { id: applicationId },
          data: { resolvedApplicationUrl: resolvedUrl },
        });
      } else if (passwordPortal) {
        throw new ApplyError(
          "PORTAL_CONNECTION_REQUIRED",
          "This portal requires login credentials. Connect it in Settings → Portals."
        );
      }

      // 6. Check for CAPTCHA / OTP challenge — v3: extract(string, zodSchema)
      const interceptionCheck = await stagehand.extract(
        "Is there a CAPTCHA, human verification challenge, OTP/code input, or login wall blocking the page? " +
          "Return isChallenged=true if any of these are present.",
        z.object({
          isChallenged: z.boolean(),
          challengeType: z.string().optional(),
        })
      );

      if (interceptionCheck.isChallenged) {
        await auditEvent({
          userId,
          applicationId,
          type: AUDIT.PREPARE_CAPTCHA_DETECTED,
          metadata: { challengeType: interceptionCheck.challengeType },
        });

        await prisma.applicationAutomationSession.update({
          where: { id: automationSessionId },
          data: {
            status: "NEEDS_USER_INPUT",
            currentStep: "Waiting for user to solve challenge",
          },
        });
        await prisma.application.update({
          where: { id: applicationId },
          data: { status: "NEEDS_USER_INPUT" },
        });

        keepStagehandOpen = true;
        if (isLocalStagehandEnv()) {
          storeLocalStagehandSession(automationSessionId, stagehand);
        }

        return { status: "NEEDS_USER_INPUT", liveSessionUrl };
      }

      await setStep("Extracting form fields");

      // 7. Extract form fields
      const extraction = await extractFormFields(stagehand);

      await auditEvent({
        userId,
        applicationId,
        type: AUDIT.PREPARE_FIELDS_EXTRACTED,
        metadata: {
          fieldCount: extraction.fields.length,
          hasFileUpload: extraction.hasFileUpload,
          unknownRequired: extraction.unknownRequiredFields,
        },
      });

      // 8. Build candidate payload
      const candidatePayload = buildCandidatePayload(
        { ...(profile ?? {}), email: profile?.email ?? user?.email ?? "" },
        tailoredCV.content
      );

      await setStep("Answering screening questions");

      const screeningQuestions = findRequiredScreeningQuestions(extraction.fields);
      const screeningAnswers = await generateScreeningAnswers({
        stagehand,
        questions: screeningQuestions,
        job,
        profile,
        payload: candidatePayload,
        cvText: tailoredCV.content,
      }).catch((error) => {
        console.error("[apply.prepare] Failed to generate screening answers:", error);
        return {};
      });

      await setStep("Filling form fields");

      // 9. Fill form
      const fillResult = await fillForm(
        stagehand,
        candidatePayload,
        extraction.fields,
        screeningAnswers,
        extraction.unknownRequiredFields
      );

      const cvWarnings: string[] = [];

      // 10. Upload CV if file upload field detected
      if (extraction.hasFileUpload) {
        await setStep("Uploading CV");
        const uploadResult = await uploadCV(stagehand, tailoredCV.fileUrl ?? "");
        cvWarnings.push(...uploadResult.warnings);
        if (uploadResult.uploaded) {
          for (const field of extraction.fields) {
            if (
              field.type === "file" &&
              /cv|resume|lebenslauf/i.test(field.label)
            ) {
              fillResult.filledLabels.add(field.label);
              fillResult.filledValues.set(field.label, uploadResult.fileName ?? "Uploaded");
              break;
            }
          }
        }
      }

      await auditEvent({ userId, applicationId, type: AUDIT.PREPARE_FIELDS_FILLED });

      await setStep("Capturing review screenshot");

      // 11. Screenshot
      const screenshot = await captureReviewScreenshot(stagehand);
      await auditEvent({ userId, applicationId, type: AUDIT.PREPARE_SCREENSHOT_TAKEN });

      // 12. Build field summary (mask sensitive values before storing)
      const fieldSummary = buildFieldSummary(
        extraction.fields,
        fillResult.filledLabels,
        fillResult.filledValues,
        fillResult.warnings
      ).map((f) => ({ ...f, value: maskFieldValue(f.label, f.value) }));

      const warnings = [
        ...fillResult.warnings,
        ...cvWarnings,
        ...(portal.support === "LIMITED"
          ? [`${portal.id} portal: manual verification may be required.`]
          : []),
      ];

      keepStagehandOpen = true;
      if (isLocalStagehandEnv()) {
        storeLocalStagehandSession(automationSessionId, stagehand);
      }

      // 13. Persist results
      await Promise.all([
        prisma.application.update({
          where: { id: applicationId },
          data: {
            status: "READY_FOR_REVIEW",
            formFieldsSummary: fieldSummary as Prisma.InputJsonValue,
            formWarnings: warnings,
            formScreenshot: screenshot,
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
            resolvedUrl,
            currentStep: "Ready for review",
            lastHeartbeatAt: new Date(),
          },
        }),
      ]);

      await auditEvent({ userId, applicationId, type: AUDIT.PREPARE_READY });

      return { status: "READY_FOR_REVIEW" };
    } catch (err) {
      const code = toErrorCode(err);
      const message =
        err instanceof ApplyError ? err.message : ERROR_MESSAGES[code];
      await failSession(code, message).catch(console.error);
      throw err;
    } finally {
      if (stagehand && !keepStagehandOpen) {
        try {
          await stagehand.close();
        } catch {
          // ignore close errors
        }
      }
    }
  }
);

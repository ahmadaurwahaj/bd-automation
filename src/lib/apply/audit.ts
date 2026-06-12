// src/lib/apply/audit.ts
// Writes ApplicationAuditEvent rows for traceability.
// Never log decrypted keys, passwords, or raw personal data here.

import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma";

export async function auditEvent(params: {
  userId: string;
  applicationId: string;
  type: string;
  message?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.applicationAuditEvent.create({
      data: {
        userId: params.userId,
        applicationId: params.applicationId,
        type: params.type,
        message: params.message,
        metadata: params.metadata as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (err) {
    // Audit failures must never crash the automation runner
    console.error("[audit] Failed to write audit event:", params.type, err);
  }
}

// Audit event type constants
export const AUDIT = {
  PREPARE_STARTED: "prepare.started",
  PREPARE_NAVIGATED: "prepare.navigated",
  PREPARE_PORTAL_DETECTED: "prepare.portal_detected",
  PREPARE_AUTH_REQUIRED: "prepare.auth_required",
  PREPARE_PORTAL_LOGIN_STARTED: "prepare.portal_login_started",
  PREPARE_PORTAL_LOGIN_SUCCESS: "prepare.portal_login_success",
  PREPARE_PORTAL_LOGIN_FAILED: "prepare.portal_login_failed",
  PREPARE_CAPTCHA_DETECTED: "prepare.captcha_detected",
  PREPARE_FIELDS_EXTRACTED: "prepare.fields_extracted",
  PREPARE_FIELDS_FILLED: "prepare.fields_filled",
  PREPARE_SCREENSHOT_TAKEN: "prepare.screenshot_taken",
  PREPARE_READY: "prepare.ready",
  PREPARE_FAILED: "prepare.failed",
  SUBMIT_STARTED: "submit.started",
  SUBMIT_SUCCESS: "submit.success",
  SUBMIT_FAILED: "submit.failed",
  SESSION_EXPIRED: "session.expired",
  SESSION_CANCELLED: "session.cancelled",
} as const;

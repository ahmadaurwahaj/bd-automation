import http from "node:http";
import { config as loadEnv } from "dotenv";
import { pino } from "pino";
import { createBrowserSession, getBrowserSession, closeBrowserSession, closeAllBrowserSessions } from "./browser.js";
import { inspectReviewState, inspectSubmissionState, runPrepareAgent, runSubmitAgent } from "./agent-loop.js";
import type { InspectRequest, PrepareRequest, SubmitRequest, WorkerSettings } from "./types.js";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

const logger = pino({ name: "auto-apply-worker" });
const port = Number(process.env.AUTO_APPLY_WORKER_PORT ?? 4100);
const token = process.env.AUTO_APPLY_WORKER_TOKEN ?? "";

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson<T>(req: http.IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as T;
}

function authorized(req: http.IncomingMessage) {
  if (!token) return true;
  return req.headers.authorization === `Bearer ${token}`;
}

function defaultSettings(settings: Partial<WorkerSettings> | undefined): WorkerSettings {
  return {
    model: settings?.model ?? process.env.AUTO_APPLY_MODEL ?? "gemini-3.1-flash-lite",
    headless: settings?.headless ?? process.env.AUTO_APPLY_HEADLESS === "true",
    maxSteps: settings?.maxSteps ?? Number(process.env.AUTO_APPLY_MAX_STEPS ?? 60),
    stepTimeoutMs: settings?.stepTimeoutMs ?? Number(process.env.AUTO_APPLY_STEP_TIMEOUT_MS ?? 20000),
    reviewTtlMinutes: settings?.reviewTtlMinutes ?? Number(process.env.AUTO_APPLY_REVIEW_TTL_MINUTES ?? 10),
  };
}

const server = http.createServer(async (req, res) => {
  try {
    if (!authorized(req)) return json(res, 401, { error: "Unauthorized" });
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/health") {
      return json(res, 200, { ok: true });
    }

    const prepareMatch = url.pathname.match(/^\/worker\/applications\/([^/]+)\/prepare$/);
    if (req.method === "POST" && prepareMatch) {
      const body = await readJson<PrepareRequest>(req);
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) return json(res, 400, { status: "FAILED", errorCode: "MISSING_GEMINI_KEY", errorMessage: "GEMINI_API_KEY is not configured for the worker." });

      body.settings = defaultSettings(body.settings);
      const session = await createBrowserSession(body.automationSessionId, body.settings);
      const result = await runPrepareAgent({ page: session.page, request: body, apiKey });
      if (result.status !== "READY_FOR_REVIEW" && result.status !== "NEEDS_USER_INPUT") {
        await closeBrowserSession(body.automationSessionId);
      }
      return json(res, 200, result);
    }

    const submitMatch = url.pathname.match(/^\/worker\/applications\/([^/]+)\/submit$/);
    if (req.method === "POST" && submitMatch) {
      const body = await readJson<SubmitRequest>(req);
      const session = getBrowserSession(body.automationSessionId);
      if (!session) return json(res, 410, { status: "FAILED", errorCode: "SESSION_EXPIRED", errorMessage: "Worker browser session expired. Prepare again." });
      const result = await runSubmitAgent(session.page);
      if (result.status === "SUBMITTED") {
        await closeBrowserSession(body.automationSessionId);
      }
      return json(res, 200, result);
    }

    const cancelMatch = url.pathname.match(/^\/worker\/applications\/([^/]+)\/cancel$/);
    if (req.method === "POST" && cancelMatch) {
      const body = await readJson<SubmitRequest>(req);
      await closeBrowserSession(body.automationSessionId);
      return json(res, 200, { ok: true });
    }

    const inspectMatch = url.pathname.match(/^\/worker\/applications\/([^/]+)\/inspect$/);
    if (req.method === "POST" && inspectMatch) {
      const body = await readJson<InspectRequest>(req);
      const session = getBrowserSession(body.automationSessionId);
      if (!session) return json(res, 410, { status: "FAILED", errorCode: "SESSION_EXPIRED", errorMessage: "Worker browser session expired." });
      if (body.mode === "submit") {
        const submitted = await inspectSubmissionState(session.page);
        if (submitted.status === "SUBMITTED") return json(res, 200, submitted);
      }
      const review = await inspectReviewState(session.page);
      return json(res, 200, review);
    }

    const statusMatch = url.pathname.match(/^\/worker\/sessions\/([^/]+)\/status$/);
    if (req.method === "GET" && statusMatch) {
      const session = getBrowserSession(statusMatch[1]);
      return json(res, 200, { active: Boolean(session), expiresAt: session?.expiresAt ?? null });
    }

    return json(res, 404, { error: "Not found" });
  } catch (error) {
    logger.error({
      error,
      method: req.method,
      url: req.url,
    }, "worker request failed");
    return json(res, 500, {
      status: "FAILED",
      errorCode: "WORKER_FAILED",
      errorMessage:
        error instanceof Error
          ? `${error.name}: ${error.message}`
          : "Internal worker error",
    });
  }
});

process.on("SIGINT", () => {
  void closeAllBrowserSessions().finally(() => process.exit(0));
});
process.on("SIGTERM", () => {
  void closeAllBrowserSessions().finally(() => process.exit(0));
});

server.listen(port, () => {
  logger.info({ port }, "auto-apply worker listening");
});

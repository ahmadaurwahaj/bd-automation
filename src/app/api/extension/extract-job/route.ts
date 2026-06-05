import { auth } from "@/auth";
import { extensionJson, extensionOptions } from "@/lib/extension/cors";
import { extractJobWithGemini, pageSnapshotSchema } from "@/lib/extension/ai/extract-job-with-gemini";

const AI_EXTRACT_WINDOW_MS = 60_000;
const AI_EXTRACT_MAX_PER_WINDOW = 10;
const AI_EXTRACT_TIMEOUT_MS = 25_000;

const extractionBuckets = new Map<string, { count: number; resetAt: number }>();

function consumeExtractionQuota(userId: string) {
  const now = Date.now();

  for (const [key, bucket] of extractionBuckets) {
    if (bucket.resetAt <= now) extractionBuckets.delete(key);
  }

  const current = extractionBuckets.get(userId);
  if (!current || current.resetAt <= now) {
    extractionBuckets.set(userId, { count: 1, resetAt: now + AI_EXTRACT_WINDOW_MS });
    return { allowed: true as const };
  }

  if (current.count >= AI_EXTRACT_MAX_PER_WINDOW) {
    return {
      allowed: false as const,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true as const };
}

export async function OPTIONS(request: Request) {
  return extensionOptions(request);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return extensionJson(request, { error: "Unauthorized" }, { status: 401 });
  }

  const quota = consumeExtractionQuota(session.user.id);
  if (!quota.allowed) {
    return extensionJson(request, {
      error: "Too many AI extraction attempts. Please retry shortly.",
    }, {
      status: 429,
      headers: { "Retry-After": String(quota.retryAfterSeconds) },
    });
  }

  const body = await request.json().catch(() => null);
  const parsed = pageSnapshotSchema.safeParse(body?.snapshot);
  if (!parsed.success) {
    return extensionJson(request, {
      error: "Invalid page snapshot",
      details: parsed.error.flatten(),
    }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_EXTRACT_TIMEOUT_MS);

  try {
    const result = await extractJobWithGemini(parsed.data, { signal: controller.signal });
    return extensionJson(request, {
      status: "extracted",
      extractor: "ai",
      ...result,
    });
  } catch (error) {
    console.error("[extension.extract-job] AI extraction failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    if (error instanceof Error && error.name === "AbortError") {
      return extensionJson(request, {
        error: "AI extraction timed out. Please retry.",
      }, { status: 504 });
    }

    return extensionJson(request, {
      error: "Could not extract this job with AI. Please retry.",
    }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}

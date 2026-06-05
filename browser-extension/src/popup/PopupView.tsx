import { useCallback, useEffect, useState } from "react";
import type { ExtractedJob } from "../content/types";
import type { PageSnapshot } from "../content/snapshot/pageSnapshot";
import { checkExistingJob, extractJobWithAi, getSessionStatus, jobosUrl, syncJob, type SyncResponse } from "../api/jobosClient";

type PopupState =
  | { status: "loading"; message: string }
  | { status: "not-logged-in" }
  | { status: "not-job-page"; message: string }
  | { status: "ready"; job: ExtractedJob }
  | { status: "saving"; job: ExtractedJob }
  | { status: "duplicate"; result: Extract<SyncResponse, { status: "duplicate" }> }
  | { status: "saved"; result: Extract<SyncResponse, { status: "created" }> }
  | { status: "error"; message: string; job?: ExtractedJob };

interface ExtractionCacheEntry {
  url: string;
  snapshotSignature: string;
  job: ExtractedJob;
  cachedAt: number;
}

const EXTRACTION_CACHE_TTL_MS = 10 * 60 * 1000;

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function activeTabRequired(): Promise<chrome.tabs.Tab & { id: number }> {
  const tab = await activeTab();
  if (!tab?.id) throw new Error("No active tab ID was available");
  return tab as chrome.tabs.Tab & { id: number };
}

function extractionCacheKey(tabId: number) {
  return `jobos-ai-extraction:${tabId}`;
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function snapshotSignature(snapshot: PageSnapshot) {
  const signaturePanels = [
    ...snapshot.candidatePanels.filter((panel) => panel.source === "focused-detail").slice(0, 3),
    ...snapshot.candidatePanels.filter((panel) => panel.source !== "focused-detail").slice(0, 3),
  ].slice(0, 5);
  const signatureText = [
    snapshot.hostname,
    snapshot.pageTitle,
    signaturePanels.length > 0
      ? signaturePanels.map((panel) => [
        panel.source,
        panel.label,
        panel.links.map((link) => `${link.text} ${link.href}`).join("\n"),
        panel.buttons.map((button) => `${button.text} ${button.ariaLabel ?? ""} ${button.title ?? ""} ${button.testId ?? ""}`).join("\n"),
        panel.text.slice(0, 4_000),
      ].join("\n")).join("\n---panel---\n")
      : snapshot.mainText.slice(0, 4_000),
  ].join("\n");

  return sha256Hex(signatureText);
}

async function cachedExtractionForTab(tab: chrome.tabs.Tab, signature: string) {
  if (!tab.id || !tab.url) return null;

  const key = extractionCacheKey(tab.id);
  const stored = await chrome.storage.session.get(key);
  const entry = stored[key] as ExtractionCacheEntry | undefined;

  if (
    !entry ||
    entry.url !== tab.url ||
    entry.snapshotSignature !== signature ||
    Date.now() - entry.cachedAt > EXTRACTION_CACHE_TTL_MS
  ) {
    await chrome.storage.session.remove(key);
    return null;
  }

  return entry.job;
}

async function cacheExtractionForTab(tab: chrome.tabs.Tab, snapshot: PageSnapshot, job: ExtractedJob) {
  if (!tab.id || !tab.url) return;

  await chrome.storage.session.set({
    [extractionCacheKey(tab.id)]: {
      url: tab.url,
      snapshotSignature: await snapshotSignature(snapshot),
      job,
      cachedAt: Date.now(),
    } satisfies ExtractionCacheEntry,
  });
}

async function clearExtractionCacheForTab(tab: chrome.tabs.Tab) {
  if (!tab.id) return;
  await chrome.storage.session.remove(extractionCacheKey(tab.id));
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForTabComplete(tabId: number, timeoutMs = 12_000) {
  const current = await chrome.tabs.get(tabId).catch(() => null);
  if (current?.status === "complete") return;

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("Timed out waiting for the page to reload"));
    }, timeoutMs);

    const listener = (updatedTabId: number, changeInfo: { status?: string }) => {
      if (updatedTabId !== tabId || changeInfo.status !== "complete") return;
      window.clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    };

    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function snapshotFromTab(tab: chrome.tabs.Tab, attempts = 5): Promise<PageSnapshot> {
  if (!tab.id) throw new Error("No active tab ID was available");

  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await chrome.tabs.sendMessage(tab.id, { type: "JOBOS_PAGE_SNAPSHOT" });
    } catch (error) {
      lastError = error;
      await wait(250 + attempt * 250);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Could not read this page");
}

function compactDescription(value: string) {
  return value.length > 220 ? `${value.slice(0, 220)}...` : value;
}

function jobMeta(job: ExtractedJob) {
  return [job.location, job.remotePolicy, job.employmentType].filter(Boolean).join(" · ");
}

function salaryPeriodLabel(period: ExtractedJob["salaryPeriod"]) {
  if (period === "monthly") return "monthly";
  if (period === "hourly") return "hourly";
  if (period === "annual") return "annual";
  return null;
}

function scoreLabel(score: number | null) {
  if (score === null) return null;
  if (score >= 85) return "Excellent match";
  if (score >= 70) return "Strong match";
  if (score >= 55) return "Good match";
  if (score >= 40) return "Partial match";
  return "Low match";
}

function DossierLogo() {
  return (
    <svg className="brand-logo" width="34" height="34" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#1B4A5C" />
      <path d="M7 8h8a5 5 0 0 1 0 10H7V8z" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="7" y1="14" x2="18" y2="14" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function RetryIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 6v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.8 10a7 7 0 0 1 11.7-3.2L20 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 18v-5h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.2 14a7 7 0 0 1-11.7 3.2L4 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Popup() {
  const [state, setState] = useState<PopupState>({ status: "loading", message: "Preparing..." });

  const load = useCallback(async () => {
    setState({ status: "loading", message: "Checking JobOS login..." });

    const session = await getSessionStatus().catch(() => ({ authenticated: false }));

    if (!session.authenticated) {
      setState({ status: "not-logged-in" });
      return;
    }

    let job: ExtractedJob;
    const tab = await activeTabRequired();

    let snapshot: PageSnapshot;
    try {
      snapshot = await snapshotFromTab(tab);
    } catch {
      setState({
        status: "not-job-page",
        message: "Could not read this page",
      });
      return;
    }

    const signature = await snapshotSignature(snapshot);
    const cachedJob = await cachedExtractionForTab(tab, signature);

    if (cachedJob) {
      job = cachedJob;
    } else {
      setState({ status: "loading", message: "Extracting this job with AI..." });

      try {
        const ai = await extractJobWithAi(snapshot);
        job = ai.job;
        await cacheExtractionForTab(tab, snapshot, job);
      } catch (error) {
        setState({
          status: "not-job-page",
          message: error instanceof Error ? error.message : "Could not extract this job with AI",
        });
        return;
      }
    }

    if (!job) {
      setState({ status: "not-job-page", message: "Open a job listing to save it" });
      return;
    }

    setState({ status: "loading", message: "Checking saved status..." });

    try {
      const existing = await checkExistingJob(job.applicationUrl);
      if (existing.status === "duplicate") {
        setState({ status: "duplicate", result: existing });
        return;
      }
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Could not check this job",
        job,
      });
      return;
    }

    setState({ status: "ready", job });
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [load]);

  const save = async (job: ExtractedJob) => {
    setState({ status: "saving", job });

    try {
      const result = await syncJob(job);
      const tab = await activeTabRequired().catch(() => null);
      if (tab) await clearExtractionCacheForTab(tab);
      if (result.status === "duplicate") setState({ status: "duplicate", result });
      else setState({ status: "saved", result });
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Could not save this job",
        job,
      });
    }
  };

  const reloadAndRetry = async () => {
    setState({ status: "loading", message: "Reloading this page..." });

    try {
      const tab = await activeTabRequired();
      await clearExtractionCacheForTab(tab);
      await chrome.tabs.reload(tab.id);
      await waitForTabComplete(tab.id);
      await load();
    } catch {
      setState({
        status: "not-job-page",
        message: "Could not reload this page",
      });
    }
  };

  const activeJob: ExtractedJob | null =
    state.status === "ready" || state.status === "saving"
      ? state.job
      : state.status === "error" && state.job
        ? state.job
        : null;
  const isAiLoading = state.status === "loading" && state.message.toLowerCase().includes("ai");

  return (
    <main className="popup">
      <header className="header">
        <DossierLogo />
        <div>
          <h1>Dossier</h1>
          <p>Save this job listing</p>
        </div>
      </header>

      {state.status === "loading" && (
        <section className={`panel ${isAiLoading ? "ai-loading-panel" : "loading-panel"}`}>
          {isAiLoading ? (
            <>
              <div className="pixel-stage" aria-hidden="true">
                <div className="pixel-card">
                  <span className="pixel-card-title" />
                  <span className="pixel-card-line pixel-card-line-a" />
                  <span className="pixel-card-line pixel-card-line-b" />
                  <span className="pixel-card-chip" />
                  <span className="pixel-card-chip pixel-card-chip-alt" />
                </div>
                <span className="pixel-scan" />
                <span className="pixel-dot pixel-dot-a" />
                <span className="pixel-dot pixel-dot-b" />
                <span className="pixel-dot pixel-dot-c" />
              </div>
              <div className="ai-loading-copy">
                <p className="source">AI extraction</p>
                <p className="ai-loading-title">Reading the job page</p>
                <div className="phrase-rail" aria-live="polite">
                  <span>Finding the selected listing...</span>
                  <span>Separating detail panel from search cards...</span>
                  <span>Reading salary, role, and company signals...</span>
                  <span>Formatting the description for JobOS...</span>
                  <span>Checking the page for useful job data...</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <span className="spinner" aria-hidden="true" />
              <p className="muted">{state.message}</p>
            </>
          )}
        </section>
      )}

      {state.status === "not-logged-in" && (
        <section className="panel">
          <p>Log in to JobOS to start saving jobs.</p>
          <a className="button" href={jobosUrl("/login")} target="_blank" rel="noreferrer">Log in</a>
        </section>
      )}

      {state.status === "not-job-page" && (
        <section className="panel">
          <p>{state.message}</p>
          <button className="secondary" onClick={reloadAndRetry}>Retry</button>
        </section>
      )}

      {activeJob && (
        <section className="panel">
          <div className="preview">
            <div className="preview-header">
              <p className="source">{activeJob.source}</p>
              <button className="icon-button" type="button" onClick={reloadAndRetry} aria-label="Retry AI extraction" title="Retry AI extraction">
                <RetryIcon />
              </button>
            </div>
            <h2>{activeJob.title}</h2>
            <p className="company">{activeJob.company}</p>
            {jobMeta(activeJob) && <p className="muted">{jobMeta(activeJob)}</p>}
            {(activeJob.salaryMin || activeJob.salaryMax) && (
              <p className="muted">
                {[activeJob.salaryMin, activeJob.salaryMax].filter(Boolean).join(" - ")} {activeJob.salaryCurrency}
                {salaryPeriodLabel(activeJob.salaryPeriod) ? ` · ${salaryPeriodLabel(activeJob.salaryPeriod)}` : ""}
              </p>
            )}
            <p className="description">{compactDescription(activeJob.description)}</p>
          </div>

          {state.status === "error" && (
            <p className="error">{state.message}</p>
          )}

          <button className="button" disabled={state.status === "saving"} onClick={() => save(activeJob)}>
            {state.status === "saving" ? "Saving..." : state.status === "error" ? "Retry" : "Save to JobOS"}
          </button>
        </section>
      )}

      {state.status === "duplicate" && (
        <section className="panel success">
          <p className="source">Already in your list</p>
          <h2>{state.result.job.title}</h2>
          <p className="company">{state.result.job.company}</p>
          {state.result.job.matchScore !== null && (
            <p className="score">{state.result.job.matchScore}% · {scoreLabel(state.result.job.matchScore)}</p>
          )}
          <a className="button" href={jobosUrl(state.result.job.viewUrl)} target="_blank" rel="noreferrer">View in JobOS</a>
        </section>
      )}

      {state.status === "saved" && (
        <section className="panel success">
          <p className="source">Saved!</p>
          <h2>{state.result.job.title}</h2>
          {state.result.job.matchScore !== null && (
            <p className="score">{state.result.job.matchScore}% · {scoreLabel(state.result.job.matchScore)}</p>
          )}
          <a className="button" href={jobosUrl(state.result.job.viewUrl)} target="_blank" rel="noreferrer">View in JobOS</a>
        </section>
      )}
    </main>
  );
}

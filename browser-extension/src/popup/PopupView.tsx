import { useCallback, useEffect, useState } from "react";
import type { ExtractedJob, ExtractionResult } from "../content/types";
import { checkExistingJob, getSessionStatus, jobosUrl, syncJob, type SyncResponse } from "../api/jobosClient";

type PopupState =
  | { status: "loading"; message: string }
  | { status: "not-logged-in" }
  | { status: "not-job-page"; message: string }
  | { status: "ready"; job: ExtractedJob }
  | { status: "saving"; job: ExtractedJob }
  | { status: "duplicate"; result: Extract<SyncResponse, { status: "duplicate" }> }
  | { status: "saved"; result: Extract<SyncResponse, { status: "created" }> }
  | { status: "error"; message: string; job?: ExtractedJob };

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function extractFromActiveTab(): Promise<ExtractionResult> {
  const tab = await activeTab();
  if (!tab?.id) {
    return { ok: false, reason: "unsupported-page", message: "Open a job listing to save it" };
  }

  try {
    return await chrome.tabs.sendMessage(tab.id, { type: "JOBOS_EXTRACT_JOB" });
  } catch {
    return { ok: false, reason: "unsupported-page", message: "Open a job listing to save it" };
  }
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

export function Popup() {
  const [state, setState] = useState<PopupState>({ status: "loading", message: "Preparing..." });

  const load = useCallback(async () => {
    setState({ status: "loading", message: "Checking JobOS login..." });

    const session = await getSessionStatus().catch(() => ({ authenticated: false }));

    if (!session.authenticated) {
      setState({ status: "not-logged-in" });
      return;
    }

    setState({ status: "loading", message: "Scraping this job listing..." });

    const extraction = await extractFromActiveTab();

    if (!extraction.ok) {
      setState({ status: "not-job-page", message: extraction.message });
      return;
    }

    setState({ status: "loading", message: "Checking saved status..." });

    try {
      const existing = await checkExistingJob(extraction.job.applicationUrl);
      if (existing.status === "duplicate") {
        setState({ status: "duplicate", result: existing });
        return;
      }
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Could not check this job",
        job: extraction.job,
      });
      return;
    }

    setState({ status: "ready", job: extraction.job });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (job: ExtractedJob) => {
    setState({ status: "saving", job });

    try {
      const result = await syncJob(job);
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

  const activeJob: ExtractedJob | null =
    state.status === "ready" || state.status === "saving"
      ? state.job
      : state.status === "error" && state.job
        ? state.job
        : null;

  return (
    <main className="popup">
      <header className="header">
        <div className="logo">J</div>
        <div>
          <h1>JobOS</h1>
          <p>Save this job listing</p>
        </div>
      </header>

      {state.status === "loading" && (
        <section className="panel loading-panel">
          <span className="spinner" aria-hidden="true" />
          <p className="muted">{state.message}</p>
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
          <button className="secondary" onClick={load}>Retry</button>
        </section>
      )}

      {activeJob && (
        <section className="panel">
          <div className="preview">
            <p className="source">{activeJob.source}</p>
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

          {state.status === "error" && <p className="error">{state.message}</p>}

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

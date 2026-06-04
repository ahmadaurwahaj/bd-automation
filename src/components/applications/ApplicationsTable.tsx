"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  MoreHorizontal, 
  ExternalLink, 
  Trash2, 
  Loader2, 
  Star, 
  MapPin, 
  DollarSign, 
  Calendar,
  History,
  LayoutGrid,
  Search
} from "lucide-react";
import { MatchRing } from "@/components/shared/MatchRing";
import { CustomDropdown } from "@/components/shared/CustomDropdown";

type JobData = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  remotePolicy: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  description: string;
  status: string;
  appliedAt: Date | null;
  updatedAt: Date;
  matchScore: number | null;
  applicationUrl: string;
};

const STATUS_LABELS: Record<string, string> = {
  APPLYING: "Applying",
  PENDING_CONFIRMATION: "Pending",
  APPLIED: "Applied",
  INTERVIEW: "Interviewing",
  OFFER: "Offer Received",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const STATUS_OPTIONS = [
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interviewing" },
  { value: "OFFER", label: "Offer Received" },
  { value: "REJECTED", label: "Rejected" },
  { value: "WITHDRAWN", label: "Withdrawn" },
];

const FILTER_STATUS_OPTIONS = [{ value: "ALL", label: "All Statuses" }, ...STATUS_OPTIONS];

const REMOTE_OPTIONS = [
  { value: "ALL", label: "All Locations" },
  { value: "remote", label: "Remote Only" },
  { value: "onsite", label: "On-site / Hybrid" },
];

const SCORE_OPTIONS = [
  { value: 0, label: "Any Match" },
  { value: 80, label: "High (80%+)" },
  { value: 90, label: "Perfect (90%+)" },
];

const SORT_OPTIONS = [
  { value: "updatedAt", label: "Recently Updated" },
  { value: "appliedAt", label: "Date Applied" },
  { value: "matchScore", label: "Match Score" },
];

function ActionMenu({ jobId, jobUrl, title }: { jobId: string, jobUrl: string, title: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete the application for ${title}?`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      router.refresh();
    } catch (e) {
      console.error(e);
      setDeleting(false);
    }
  };

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(!open)}
        style={{ background: "transparent", border: "none", padding: 6, borderRadius: 6, cursor: "pointer", color: "var(--muted)" }}
        onMouseEnter={e => { e.currentTarget.style.background = "var(--surface-2)"; e.currentTarget.style.color = "var(--accent)"; }}
        onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--muted)"; }}
      >
        <MoreHorizontal size={16} />
      </button>

      {open && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
          <div style={{
            position: "absolute", right: 0, top: "100%", zIndex: 50, marginTop: 4, width: 180,
            background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10,
            boxShadow: "var(--shadow)", padding: 6, display: "flex", flexDirection: "column", gap: 2
          }}>
            <Link
              href={`/jobs/${jobId}`}
              onClick={() => setOpen(false)}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", fontSize: 13, color: "var(--fg)", textDecoration: "none", borderRadius: 6 }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--bg-2)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
            >
              <LayoutGrid size={14} /> View Details
            </Link>
            
            <a
              href={jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", fontSize: 13, color: "var(--fg)", textDecoration: "none", borderRadius: 6 }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--bg-2)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
            >
              <ExternalLink size={14} /> Original Listing
            </a>

            <div style={{ height: 1, background: "var(--border)", margin: "4px 0" }} />
            
            <button
              onClick={handleDelete}
              disabled={deleting}
              style={{
                display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", fontSize: 13, color: "var(--negative)", 
                background: "transparent", border: "none", cursor: "pointer", textAlign: "left", borderRadius: 6, width: "100%"
              }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--negative-bg)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
            >
              {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} 
              Delete Application
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function ApplicationsTable({ jobs }: { jobs: JobData[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [remoteFilter, setRemoteFilter] = useState("ALL");
  const [minScore, setMinScore] = useState(0);
  const [sortBy, setSortBy] = useState<"updatedAt" | "appliedAt" | "matchScore">("updatedAt");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filteredJobs = useMemo(() => {
    return jobs.filter(j => {
      if (q && ![j.title, j.company].join(" ").toLowerCase().includes(q.toLowerCase())) return false;
      if (statusFilter !== "ALL" && j.status !== statusFilter) return false;
      if (remoteFilter !== "ALL") {
        if (remoteFilter === "remote" && j.remotePolicy !== "remote") return false;
        if (remoteFilter === "onsite" && j.remotePolicy === "remote") return false;
      }
      if (minScore > 0 && (j.matchScore ?? 0) < minScore) return false;
      return true;
    }).sort((a, b) => {
      if (sortBy === "updatedAt") return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      if (sortBy === "appliedAt") return new Date(b.appliedAt || 0).getTime() - new Date(a.appliedAt || 0).getTime();
      if (sortBy === "matchScore") return (b.matchScore ?? 0) - (a.matchScore ?? 0);
      return 0;
    });
  }, [jobs, q, statusFilter, remoteFilter, minScore, sortBy]);

  const handleStatusChange = async (jobId: string, newStatus: string) => {
    setUpdatingId(jobId);
    try {
      await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const getRecentActivity = (job: JobData) => {
    const time = new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
      Math.ceil((new Date(job.updatedAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      "day"
    );
    const action = STATUS_LABELS[job.status] || job.status;
    return `Status updated to ${action} ${time}`;
  };

  const salaryPeriodSuffix = (period: string | null) => {
    if (period === "monthly") return " / mo";
    if (period === "hourly") return " / hr";
    if (period === "annual") return " / yr";
    return "";
  };

  const inferSalaryPeriod = (period: string | null, description: string) => {
    if (period) return period;
    if (/(?:\/\s*(?:month|monat|mo\.?|mth)|\b(?:pro|per)?\s*(?:monat|monate|monatsgehalt|monatlich|monthly|mtl\.?|month)\b)/i.test(description)) return "monthly";
    if (/(?:\/\s*(?:hour|hr|h|stunde)|\b(?:hour|hourly|stunde|stündlich)\b)/i.test(description)) return "hourly";
    if (/\b(?:jährlich|year|yearly|annual|annually|jahresgehalt)\b/i.test(description)) return "annual";
    return null;
  };

  const formatSalary = (min: number | null, max: number | null, currency: string | null, period: string | null, description: string) => {
    if (!min && !max) return null;
    const c = currency || "EUR";
    const f = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);
    const suffix = salaryPeriodSuffix(inferSalaryPeriod(period, description));
    if (min && max) return `${f(min)} – ${f(max)}${suffix}`;
    return min ? `${f(min)}+${suffix}` : `Up to ${f(max!)}${suffix}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: 20 }}>
      {/* Search & Filters */}
      <div style={{ 
        display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", 
        background: "var(--surface)", padding: 12, borderRadius: 12, 
        border: "1px solid var(--border)", boxShadow: "var(--shadow-sm)" 
      }}>
        <div style={{ 
          display: "flex", alignItems: "center", gap: 8, background: "var(--bg-2)", 
          border: "1px solid var(--border)", borderRadius: 8, padding: "0 12px", 
          height: 38, flex: "1 1 240px" 
        }}>
          <Search size={14} color="var(--muted)" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, company..."
            style={{ border: "none", background: "transparent", outline: "none", fontSize: 13, color: "var(--fg)", width: "100%" }}
          />
        </div>

        <CustomDropdown options={FILTER_STATUS_OPTIONS} value={statusFilter} onChange={setStatusFilter} width={140} />
        <CustomDropdown options={REMOTE_OPTIONS} value={remoteFilter} onChange={setRemoteFilter} width={150} />
        <CustomDropdown options={SCORE_OPTIONS} value={minScore} onChange={setMinScore} width={130} />
        <CustomDropdown options={SORT_OPTIONS} value={sortBy} onChange={setSortBy} width={160} />
      </div>

      {/* Main Table */}
      <div style={{ 
        background: "var(--surface)", border: "1px solid var(--border)", 
        borderRadius: 12, boxShadow: "var(--shadow)", overflow: "hidden", 
        display: "flex", flexDirection: "column", flex: 1 
      }}>
        <div style={{ overflowX: "auto", flex: 1 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: 900 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--bg-2)" }}>
                <th style={{ padding: "14px 20px", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Role & Company</th>
                <th style={{ padding: "14px 20px", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Status</th>
                <th style={{ padding: "14px 20px", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", textAlign: "center" }}>Match</th>
                <th style={{ padding: "14px 20px", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Recent Activity</th>
                <th style={{ padding: "14px 20px", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Dates</th>
                <th style={{ padding: "14px 20px", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", textAlign: "right" }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: 48, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
                    No applications match your current filters.
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job) => {
                  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, job.description);
                  const location = job.remotePolicy === "remote" ? "Remote" : job.location || "On-site";

                  return (
                    <tr key={job.id} style={{ borderBottom: "1px solid var(--border)", transition: "background 0.15s" }} className="hover:bg-[rgba(24,20,14,0.015)]">
                      <td style={{ padding: "18px 20px" }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: "var(--fg)", marginBottom: 4 }}>{job.title}</div>
                        <div style={{ fontSize: 12.5, color: "var(--muted)", display: "flex", gap: 12, alignItems: "center" }}>
                          <span>{job.company}</span>
                          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><MapPin size={12} /> {location}</span>
                          {salary && <span style={{ display: "flex", alignItems: "center", gap: 4 }}><DollarSign size={12} /> {salary}</span>}
                        </div>
                      </td>
                      <td style={{ padding: "18px 20px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {updatingId === job.id && <Loader2 size={14} className="animate-spin" color="var(--accent)" />}
                          <CustomDropdown 
                            variant="ghost" 
                            options={STATUS_OPTIONS} 
                            value={job.status} 
                            onChange={(val) => handleStatusChange(job.id, val)}
                            width={140}
                          />
                        </div>
                      </td>
                      <td style={{ padding: "18px 20px" }}>
                        <div style={{ display: "flex", justifyContent: "center" }}>
                          <MatchRing pct={job.matchScore ?? 0} size={34} color={job.matchScore && job.matchScore > 80 ? "var(--positive)" : "var(--accent)"} />
                        </div>
                      </td>
                      <td style={{ padding: "18px 20px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--fg)" }}>
                          <History size={14} style={{ opacity: 0.4 }} />
                          {getRecentActivity(job)}
                        </div>
                      </td>
                      <td style={{ padding: "18px 20px" }}>
                        <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)" }}>
                            <Calendar size={12} /> 
                            <span>Applied {job.appliedAt ? new Date(job.appliedAt).toLocaleDateString() : "-"}</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--accent)" }}>
                            <Star size={12} />
                            <span>Updated {new Date(job.updatedAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "18px 20px", textAlign: "right" }}>
                        <ActionMenu jobId={job.id} jobUrl={job.applicationUrl} title={job.title} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

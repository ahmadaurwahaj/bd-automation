"use client";

import Link from "next/link";
import { FileText, ExternalLink } from "lucide-react";
import { StatusUpdater } from "./StatusUpdater";
import { ApplyButton } from "@/components/apply/ApplyButton";
import { ScheduleFollowUpModal } from "@/components/followups/ScheduleFollowUpModal";
import { DeleteJobButton } from "./DeleteJobButton";

interface JobSidebarActionsProps {
  job: {
    id: string;
    status: string;
    title: string;
    applicationUrl: string;
  };
  hasTailoredCV: boolean;
  isApplied: boolean;
}

export function JobSidebarActions({ job, hasTailoredCV, isApplied }: JobSidebarActionsProps) {
  return (
    <div style={{
      background: "var(--surface)", border: "1px solid var(--border)",
      borderRadius: 16, padding: "32px 28px", boxShadow: "var(--shadow)",
    }}>
      <h3 style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 24 }}>
        Workflow Command Center
      </h3>
      
      <div className="space-y-5">
        <StatusUpdater jobId={job.id} currentStatus={job.status} />
        
        <div style={{ height: 1, background: "var(--border)", margin: "16px 0", opacity: 0.6 }} />

        <div style={{ marginBottom: 8 }}>
          <ApplyButton jobId={job.id} hasTailoredCV={hasTailoredCV} jobStatus={job.status} />
        </div>

        <Link
          href={`/jobs/${job.id}/cv`}
          style={{ 
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            padding: "12px 20px", borderRadius: 8, border: "1px solid var(--accent)",
            background: isApplied ? "transparent" : "var(--accent-light)",
            color: "var(--accent)", fontSize: 14, fontWeight: 600,
            textDecoration: "none", transition: "all 0.15s"
          }}
          onMouseEnter={(e) => { 
            if (!isApplied) e.currentTarget.style.background = "var(--surface-2)";
            else e.currentTarget.style.background = "var(--accent-light)";
            e.currentTarget.style.transform = "translateY(-1px)";
          }}
          onMouseLeave={(e) => { 
            e.currentTarget.style.background = isApplied ? "transparent" : "var(--accent-light)";
            e.currentTarget.style.transform = "none";
          }}
        >
          <FileText size={16} />
          {isApplied ? (hasTailoredCV ? "View Applied CV" : "CV Details") : (hasTailoredCV ? "Refine Tailored CV" : "Craft Tailored CV →")}
        </Link>

        <a
          href={job.applicationUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ 
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            padding: "12px 20px", borderRadius: 8, border: "1px solid var(--border)",
            background: "transparent", color: "var(--muted)", fontSize: 13, fontWeight: 500,
            textDecoration: "none", transition: "all 0.15s"
          }}
          onMouseEnter={(e) => { 
            e.currentTarget.style.borderColor = "var(--accent)"; 
            e.currentTarget.style.color = "var(--accent)";
            e.currentTarget.style.background = "var(--bg-2)";
          }}
          onMouseLeave={(e) => { 
            e.currentTarget.style.borderColor = "var(--border)"; 
            e.currentTarget.style.color = "var(--muted)";
            e.currentTarget.style.background = "transparent";
          }}
        >
          <ExternalLink size={16} /> Source Posting
        </a>

        <div style={{ paddingTop: 8 }}>
          <ScheduleFollowUpModal jobId={job.id} jobTitle={job.title} />
        </div>
      </div>

      <div style={{ marginTop: 32, paddingTop: 20, borderTop: "1px solid var(--border)", opacity: 0.8 }}>
        <DeleteJobButton jobId={job.id} variant="full" redirectTo="/jobs" />
      </div>
    </div>
  );
}

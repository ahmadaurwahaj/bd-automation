"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Loader2, Upload, AlertTriangle, AlertCircle, CheckCircle2, Camera, X } from "lucide-react";
import { PdfPreview } from "@/components/cv/PdfPreview";
import type { PDFATSIssue } from "@/lib/cv/pdf-ats-check";
import type { ExtractedFields } from "@/lib/cv/extract";

// ─── Profile field diff types ─────────────────────────────────────────────────

interface CurrentProfile {
  fullName?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  currentRole?: string | null;
  currentCompany?: string | null;
  technicalSkills?: string[];
  education?: unknown;
  experience?: unknown;
}

interface DiffRow {
  key: string;
  label: string;
  current: string;
  extracted: string;
  checked: boolean;
}

function formatValue(val: unknown): string {
  if (!val) return "";
  if (Array.isArray(val)) {
    if (val.length === 0) return "";
    if (typeof val[0] === "object" && val[0] !== null) {
      return (val as Record<string, unknown>[])
        .map((item) => {
          const obj = item as Record<string, string>;
          if (obj.degree && obj.institution) return `${obj.degree} @ ${obj.institution}`;
          if (obj.title && obj.company) return `${obj.title} @ ${obj.company}`;
          return JSON.stringify(obj);
        })
        .join("; ");
    }
    return (val as string[]).join(", ");
  }
  return String(val);
}

function buildDiffRows(current: CurrentProfile, extracted: ExtractedFields): DiffRow[] {
  const fields: Array<{ key: string; label: string; cur: unknown; ext: unknown }> = [
    { key: "fullName", label: "Full Name", cur: current.fullName, ext: extracted.fullName },
    { key: "currentRole", label: "Current Role", cur: current.currentRole, ext: extracted.currentRole },
    { key: "currentCompany", label: "Current Company", cur: current.currentCompany, ext: extracted.currentCompany },
    { key: "phone", label: "Phone", cur: current.phone, ext: extracted.phone },
    { key: "linkedinUrl", label: "LinkedIn URL", cur: current.linkedinUrl, ext: extracted.linkedinUrl },
    { key: "githubUrl", label: "GitHub URL", cur: current.githubUrl, ext: extracted.githubUrl },
    { key: "technicalSkills", label: "Technical Skills", cur: current.technicalSkills, ext: extracted.technicalSkills },
    { key: "education", label: "Education", cur: current.education, ext: extracted.education },
    { key: "experience", label: "Experience", cur: current.experience, ext: extracted.experience },
  ];

  return fields
    .map((f) => ({
      key: f.key,
      label: f.label,
      current: formatValue(f.cur),
      extracted: formatValue(f.ext),
      checked: true,
    }))
    .filter((row) => row.extracted && row.extracted !== row.current);
}

// ─── ProfileFieldDiff panel ───────────────────────────────────────────────────

interface ProfileFieldDiffProps {
  extractedFields: ExtractedFields;
  currentProfile: CurrentProfile;
  onDismiss: () => void;
}

function ProfileFieldDiff({ extractedFields, currentProfile, onDismiss }: ProfileFieldDiffProps) {
  const [rows, setRows] = useState<DiffRow[]>(() => buildDiffRows(currentProfile, extractedFields));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleRow(key: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, checked: !r.checked } : r)));
  }

  async function handleUpdate() {
    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = {};
    for (const row of rows) {
      if (!row.checked) continue;
      if (row.key === "technicalSkills") {
        payload.technicalSkills = extractedFields.technicalSkills;
      } else if (row.key === "education") {
        payload.education = extractedFields.education;
      } else if (row.key === "experience") {
        payload.experience = extractedFields.experience;
      } else {
        payload[row.key] = extractedFields[row.key as keyof ExtractedFields];
      }
    }

    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update profile");
      setSaved(true);
      setTimeout(onDismiss, 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  if (rows.length === 0) return null;

  return (
    <div
      className="border-2 border-l-4 p-4 mt-4"
      style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}
    >
      <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>
        Fields found in CV
      </p>
      <p className="text-sm mb-4" style={{ color: "var(--fg)" }}>
        We extracted these fields from your CV. Select which ones to update in your profile:
      </p>

      <div className="space-y-2 mb-4">
        {rows.map((row) => (
          <label
            key={row.key}
            className="flex items-start gap-3 p-2 cursor-pointer"
            style={{ background: row.checked ? "var(--surface-2)" : "transparent" }}
          >
            <input
              type="checkbox"
              checked={row.checked}
              onChange={() => toggleRow(row.key)}
              className="mt-0.5 flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-mono uppercase tracking-wider mb-0.5" style={{ color: "var(--muted)" }}>
                {row.label}
              </p>
              <div className="flex flex-col gap-0.5">
                {row.current && (
                  <p className="text-xs truncate" style={{ color: "var(--muted)" }}>Current: {row.current}</p>
                )}
                <p className="text-xs font-mono truncate" style={{ color: "var(--fg)" }}>Found: {row.extracted}</p>
              </div>
            </div>
          </label>
        ))}
      </div>

      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1 mb-3"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}
      {saved && (
        <p className="text-xs font-mono mb-3" style={{ color: "var(--positive)" }}>✓ Profile updated</p>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={handleUpdate}
          disabled={saving || rows.every((r) => !r.checked)}
          className="px-5 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "var(--accent-hover)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
        >
          {saving ? "Updating..." : "Update selected →"}
        </button>
        <button
          onClick={onDismiss}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          Skip
        </button>
      </div>
    </div>
  );
}

// ─── Main CvEditorTab ─────────────────────────────────────────────────────────

type UploadState = "checking" | "no-cv" | "uploading" | "has-cv";

export function CvEditorTab() {
  const [uploadState, setUploadState] = useState<UploadState>("checking");
  const [atsIssues, setAtsIssues] = useState<PDFATSIssue[]>([]);
  const [extractedFields, setExtractedFields] = useState<ExtractedFields | null>(null);
  const [currentProfile, setCurrentProfile] = useState<CurrentProfile | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Photo state ──────────────────────────────────────────────────────────────
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [includePhoto, setIncludePhoto] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSuccess, setPhotoSuccess] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function check() {
      const [cvRes, photoRes, profileRes] = await Promise.all([
        fetch("/api/cv/base").catch(() => null),
        fetch("/api/settings/photo").catch(() => null),
        fetch("/api/settings/profile").catch(() => null),
      ]);
      setUploadState(cvRes?.ok ? "has-cv" : "no-cv");
      if (photoRes?.ok) {
        // Photo exists — create object URL for preview
        const blob = await photoRes.blob().catch(() => null);
        if (blob) setPhotoUrl(URL.createObjectURL(blob));
      }
      if (profileRes?.ok) {
        const data = await profileRes.json().catch(() => null);
        if (data?.profile) setIncludePhoto(!!data.profile.includePhotoInCv);
      }
    }
    check();
  }, []);

  async function handlePhotoFile(file: File) {
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setPhotoError("Only JPEG, PNG, or WebP images are accepted.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Photo must be under 5 MB.");
      return;
    }

    setPhotoUploading(true);
    setPhotoError(null);
    setPhotoSuccess(false);

    const form = new FormData();
    form.append("photo", file);

    try {
      const res = await fetch("/api/settings/photo", { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setPhotoError(data.error ?? "Upload failed");
        return;
      }
      // Refresh preview
      const previewRes = await fetch("/api/settings/photo");
      if (previewRes.ok) {
        const blob = await previewRes.blob();
        setPhotoUrl(URL.createObjectURL(blob));
      }
      setPhotoSuccess(true);
      setTimeout(() => setPhotoSuccess(false), 3000);
    } catch {
      setPhotoError("Upload failed — please try again.");
    } finally {
      setPhotoUploading(false);
    }
  }

  async function toggleIncludePhoto(val: boolean) {
    setIncludePhoto(val);
    await fetch("/api/settings/photo", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ includePhotoInCv: val }),
    });
  }

  async function removePhoto() {
    setPhotoUrl(null);
    setIncludePhoto(false);
    // No DELETE endpoint needed — just hide the preview; photo stays on disk but won't be included
    await fetch("/api/settings/photo", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ includePhotoInCv: false }),
    });
  }

  const handleFile = useCallback(async (file: File) => {
    const isPDF =
      file.name.toLowerCase().endsWith(".pdf") ||
      file.type === "application/pdf";

    if (!isPDF) {
      setUploadError("Only PDF files are accepted. Export your CV as PDF from Word, Google Docs, or LibreOffice.");
      return;
    }

    setUploadState("uploading");
    setUploadError(null);
    setExtractedFields(null);
    setShowDiff(false);
    setAtsIssues([]);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/cv/upload", { method: "POST", body: form });
      const data = await res.json();

      if (!res.ok) {
        // If ATS errors blocked the upload, show them
        if (data.atsIssues?.length) {
          setAtsIssues(data.atsIssues);
        }
        setUploadError(data.error ?? "Upload failed");
        setUploadState("no-cv");
        return;
      }

      setAtsIssues(data.atsIssues ?? []);
      setCurrentProfile(data.currentProfile ?? null);

      if (data.extractedFields) {
        setExtractedFields(data.extractedFields);
        setShowDiff(true);
      }

      setUploadState("has-cv");
    } catch {
      setUploadError("Upload failed — please try again.");
      setUploadState("no-cv");
    }
  }, []);

  function onFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  // ── ATS issue display helper ─────────────────────────────────────────────────
  const renderAtsIssues = (issues: PDFATSIssue[]) =>
    issues.map((issue, i) => (
      <div
        key={i}
        className="border-2 border-l-4 p-3 flex items-start gap-3"
        style={{
          borderColor: "var(--border)",
          borderLeftColor: issue.severity === "error" ? "var(--negative)" : "var(--accent)",
          background: issue.severity === "error" ? "var(--negative-bg)" : "var(--surface)",
        }}
      >
        {issue.severity === "error" ? (
          <AlertCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color: "var(--negative)" }} />
        ) : (
          <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" style={{ color: "var(--accent)" }} />
        )}
        <div>
          <p className="text-xs font-semibold mb-0.5" style={{ color: "var(--fg)" }}>{issue.message}</p>
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>{issue.suggestion}</p>
        </div>
      </div>
    ));

  // ── checking ─────────────────────────────────────────────────────────────────
  if (uploadState === "checking") {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading...</span>
      </div>
    );
  }

  // ── uploading ─────────────────────────────────────────────────────────────────
  if (uploadState === "uploading") {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--accent)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>
          Uploading and checking ATS compatibility...
        </span>
      </div>
    );
  }

  // ── no-cv: dropzone ───────────────────────────────────────────────────────────
  if (uploadState === "no-cv") {
    return (
      <div className="space-y-4">
        <div
          className="border-2 p-10 text-center cursor-pointer transition-colors"
          style={{
            borderColor: dragging ? "var(--accent)" : "var(--border)",
            background: dragging ? "var(--surface-2)" : "var(--surface)",
            borderStyle: "dashed",
          }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={24} className="mx-auto mb-3" style={{ color: "var(--muted)" }} />
          <p className="text-sm font-mono mb-1" style={{ color: "var(--fg)" }}>
            Click to upload or drag &amp; drop your CV
          </p>
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            Accepted format: .pdf — ATS checked automatically on upload
          </p>
        </div>

        <input ref={fileInputRef} type="file" accept=".pdf,application/pdf" onChange={onFileInput} className="hidden" />

        {/* ATS errors that blocked upload */}
        {atsIssues.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
              ATS Compatibility Issues
            </p>
            {renderAtsIssues(atsIssues)}
          </div>
        )}

        {uploadError && (
          <p className="text-xs font-mono border-l-2 pl-3 py-1"
            style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
            {uploadError}
          </p>
        )}

        <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          Your base CV is used as the template for all tailored applications.
          Export it as PDF from Word, Google Docs, or LibreOffice — do not scan or print to PDF.
        </p>
      </div>
    );
  }

  // ── has-cv ────────────────────────────────────────────────────────────────────
  const warnings = atsIssues.filter((i) => i.severity === "warning");

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
          Base CV (PDF)
        </p>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-1.5 text-xs font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          Replace CV
        </button>
        <input ref={fileInputRef} type="file" accept=".pdf,application/pdf" onChange={onFileInput} className="hidden" />
      </div>

      {/* ATS status */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
            ATS Compatibility
          </p>
          {renderAtsIssues(warnings)}
        </div>
      )}

      {warnings.length === 0 && extractedFields && (
        <div
          className="flex items-center gap-2 p-3 border-2 border-l-4"
          style={{ borderColor: "var(--border)", borderLeftColor: "var(--positive)", background: "var(--surface)" }}
        >
          <CheckCircle2 size={14} style={{ color: "var(--positive)" }} />
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>ATS check passed — no issues detected.</p>
        </div>
      )}

      {/* PDF preview */}
      <PdfPreview url="/api/cv/base" height="500px" />

      {/* Profile field diff */}
      {showDiff && extractedFields && currentProfile && (
        <ProfileFieldDiff
          extractedFields={extractedFields}
          currentProfile={currentProfile}
          onDismiss={() => setShowDiff(false)}
        />
      )}

      {uploadError && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {uploadError}
        </p>
      )}

      {/* ── Photo section ─────────────────────────────────────────────────────── */}
      <div className="border-t-2 pt-6 mt-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Profile Photo (CV)
        </p>

        <div className="flex items-start gap-5">
          {/* Preview box */}
          <div
            className="flex-shrink-0 border-2 flex items-center justify-center overflow-hidden relative"
            style={{
              width: 90,
              height: 112,
              borderColor: "var(--border)",
              background: "var(--surface-2)",
            }}
          >
            {photoUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl} alt="Profile photo" className="w-full h-full object-cover" />
                <button
                  onClick={removePhoto}
                  className="absolute top-0.5 right-0.5 p-0.5"
                  style={{ background: "var(--negative)", color: "#fff" }}
                  title="Remove photo"
                >
                  <X size={10} />
                </button>
              </>
            ) : (
              <Camera size={24} style={{ color: "var(--muted)" }} />
            )}
          </div>

          {/* Controls */}
          <div className="flex-1 space-y-3">
            <p className="text-sm" style={{ color: "var(--fg)" }}>
              Upload a professional headshot to include in your tailored CV PDF. Supports JPEG, PNG, or WebP (max 5 MB).
            </p>

            <button
              onClick={() => photoInputRef.current?.click()}
              disabled={photoUploading}
              className="px-4 py-2 text-xs font-mono border-2 transition-colors disabled:opacity-50 flex items-center gap-2"
              style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
              onMouseEnter={(e) => { if (!photoUploading) e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              {photoUploading ? (
                <><Loader2 size={12} className="animate-spin" /> Uploading...</>
              ) : (
                <><Upload size={12} /> {photoUrl ? "Replace photo" : "Upload photo"}</>
              )}
            </button>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePhotoFile(f);
                e.target.value = "";
              }}
            />

            {/* Include in CV toggle */}
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <div
                className="relative flex-shrink-0 border-2 transition-colors"
                style={{
                  width: 36,
                  height: 20,
                  background: includePhoto ? "var(--accent)" : "var(--surface-2)",
                  borderColor: includePhoto ? "var(--accent)" : "var(--border)",
                }}
                onClick={() => toggleIncludePhoto(!includePhoto)}
              >
                <div
                  className="absolute top-0.5 transition-all"
                  style={{
                    width: 14,
                    height: 14,
                    background: "white",
                    left: includePhoto ? 18 : 2,
                  }}
                />
              </div>
              <span className="text-sm" style={{ color: "var(--fg)" }}>
                Include photo in CV
              </span>
            </label>

            <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
              When enabled, the photo will appear in the top-right corner of your exported PDF.
              Disable for regions where photos on CVs are discouraged (e.g. US, UK).
            </p>

            {photoError && (
              <p className="text-xs font-mono border-l-2 pl-3 py-1"
                style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
                {photoError}
              </p>
            )}
            {photoSuccess && (
              <p className="text-xs font-mono flex items-center gap-1.5" style={{ color: "var(--positive)" }}>
                <CheckCircle2 size={12} /> Photo uploaded successfully
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

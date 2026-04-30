"use client";

/**
 * CVSectionEditor — editable form for all AI-generated CV sections.
 *
 * Data flow:
 *   content (JSON string) → parse → edit in form → serialize → onChange(newJSON)
 *
 * What is editable:
 *   • Summary          — full textarea
 *   • Experience       — bullet text per job (title/company/dates are read-only facts)
 *   • Education        — grade field (degree/institution/dates are read-only facts)
 *   • Skills           — add / remove chips for technical, soft, certifications
 *   • Languages        — add / remove / edit rows
 *
 * onChange fires on every field change so the parent can keep content in sync.
 */

import { useState, useEffect, KeyboardEvent, useRef } from "react";
import { parseCVSections } from "@/lib/cv/cv-types";
import type { CVSections } from "@/lib/cv/cv-types";
import { Plus, X, GripVertical } from "lucide-react";

// ── Design-system helpers ─────────────────────────────────────────────────────

const inputCls = "w-full border-2 px-3 py-2 text-sm font-mono outline-none transition-colors";
const inputSty = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" } as const;

function onFocus(e: React.FocusEvent<HTMLElement>) {
  (e.target as HTMLElement).style.borderColor = "var(--accent)";
}
function onBlur(e: React.FocusEvent<HTMLElement>) {
  (e.target as HTMLElement).style.borderColor = "var(--border)";
}

function SectionHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <p className="text-[10px] font-mono uppercase tracking-widest flex-shrink-0" style={{ color: "var(--muted)" }}>
        {title}
      </p>
      <div className="flex-1 border-t-2" style={{ borderColor: "var(--border)" }} />
      {hint && <p className="text-[10px] font-mono flex-shrink-0" style={{ color: "var(--muted)" }}>{hint}</p>}
    </div>
  );
}

// ── Tag chip input (add/remove) ───────────────────────────────────────────────

function ChipInput({
  label,
  values,
  onChange,
  readOnly = false,
  baseCVContent = "",
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  readOnly?: boolean;
  baseCVContent?: string;
}) {
  const [input, setInput] = useState("");

  const add = () => {
    if (readOnly) return;
    const v = input.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setInput("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (readOnly) return;
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
    if (e.key === "Backspace" && !input && values.length) onChange(values.slice(0, -1));
  };

  return (
    <div>
      <label className="block text-[10px] font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
        {label}
      </label>
      <div
        className="flex flex-wrap gap-1.5 border-2 px-2 py-2 min-h-[42px] cursor-text"
        style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        onClick={(e) => !readOnly && (e.currentTarget.querySelector("input") as HTMLInputElement)?.focus()}
      >
        {values.map((v, i) => {
          const chipChanged = isAIChanged(v, baseCVContent);
          return (
            <span
              key={i}
              className="flex items-center gap-1 text-xs font-mono px-2 py-0.5 border-2"
              style={{
                background: chipChanged ? "var(--bg)" : "var(--surface-2)",
                borderColor: chipChanged ? "var(--accent)" : "var(--border)",
                color: chipChanged ? "var(--accent)" : "var(--fg)",
              }}
            >
              {v}
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => onChange(values.filter((_, j) => j !== i))}
                  style={{ color: chipChanged ? "var(--accent)" : "var(--muted)" }}
                >
                  <X size={10} />
                </button>
              )}
            </span>
          );
        })}
        {!readOnly && (
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            onBlur={() => { if (input.trim()) add(); }}
            placeholder={values.length === 0 ? "Type and press Enter to add…" : ""}
            className="flex-1 min-w-[140px] text-xs font-mono bg-transparent outline-none"
            style={{ color: "var(--fg)" }}
          />
        )}
      </div>
    </div>
  );
}

// ── Auto-resize textarea ──────────────────────────────────────────────────────

function AutoTextarea({
  value,
  onChange,
  placeholder,
  minRows = 2,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  minRows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      className={`${inputCls} resize-none`}
      style={inputSty}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      placeholder={placeholder}
    />
  );
}

// ── Diff helpers ──────────────────────────────────────────────────────────────

/**
 * Returns true if `text` does NOT appear in `base` — meaning the AI changed it.
 * Uses the first 60 characters as a fingerprint (enough to be distinctive).
 */
function isAIChanged(text: string | undefined | null, base: string): boolean {
  if (!base || !text?.trim()) return false;
  const fingerprint = text.trim().toLowerCase().slice(0, 60);
  if (fingerprint.length < 8) return false; // too short to be meaningful
  return !base.toLowerCase().includes(fingerprint);
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  content: string;
  onChange?: (newContent: string) => void;
  readOnly?: boolean;
  baseCVContent?: string;
}

export function CVSectionEditor({ content, onChange, readOnly = false, baseCVContent = "" }: Props) {
  const [sections, setSections] = useState<CVSections | null>(null);
  const [parseError, setParseError] = useState(false);

  // Parse on mount only — after that, the local state is canonical
  useEffect(() => {
    const parsed = parseCVSections(content);
    if (parsed) {
      setSections(parsed);
      setParseError(false);
    } else {
      setParseError(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally only on mount

  if (parseError || !sections) {
    return (
      <div className="p-8">
        <p
          className="text-xs font-mono border-l-2 pl-3 py-1"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}
        >
          Could not parse CV content — try re-crafting the CV.
        </p>
      </div>
    );
  }

  // Emit updated JSON whenever sections change
  const update = (next: CVSections) => {
    if (readOnly) return;
    setSections(next);
    onChange?.(JSON.stringify(next));
  };

  // ── Section updaters ──────────────────────────────────────────────────────

  const setSummary = (summary: string) => update({ ...sections, summary });

  const setBullet = (ei: number, bi: number, val: string) =>
    update({
      ...sections,
      experience: sections.experience.map((e, i) =>
        i !== ei ? e : { ...e, bullets: e.bullets.map((b, j) => (j !== bi ? b : val)) }
      ),
    });

  const addBullet = (ei: number) =>
    update({
      ...sections,
      experience: sections.experience.map((e, i) =>
        i !== ei ? e : { ...e, bullets: [...e.bullets, ""] }
      ),
    });

  const removeBullet = (ei: number, bi: number) =>
    update({
      ...sections,
      experience: sections.experience.map((e, i) =>
        i !== ei ? e : { ...e, bullets: e.bullets.filter((_, j) => j !== bi) }
      ),
    });

  const setGrade = (ei: number, grade: string) =>
    update({
      ...sections,
      education: sections.education.map((e, i) => (i !== ei ? e : { ...e, grade })),
    });

  type SkillKey = "technical" | "soft" | "certifications";
  const setSkills = (key: SkillKey, vals: string[]) =>
    update({ ...sections, skills: { ...sections.skills, [key]: vals } });

  const setLang = (li: number, field: "language" | "level", val: string) =>
    update({
      ...sections,
      languages: sections.languages.map((l, i) => (i !== li ? l : { ...l, [field]: val })),
    });

  const addLang = () =>
    update({ ...sections, languages: [...sections.languages, { language: "", level: "" }] });

  const removeLang = (li: number) =>
    update({ ...sections, languages: sections.languages.filter((_, i) => i !== li) });

  // ── Render ────────────────────────────────────────────────────────────────

  const summaryChanged = isAIChanged(sections.summary, baseCVContent);

  return (
    <div className="p-8 space-y-8" style={{ background: "var(--bg)" }}>

      {/* ── Legend ───────────────────────────────────────────────────────────── */}
      {baseCVContent && (
        <div className="flex items-center gap-3 text-[10px] font-mono" style={{ color: "var(--muted)" }}>
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block w-3 border-l-4"
              style={{ height: "14px", borderColor: "var(--accent)" }}
            />
            AI-crafted (changed from base CV)
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block w-3 border-l-4"
              style={{ height: "14px", borderColor: "var(--border)" }}
            />
            Unchanged
          </span>
        </div>
      )}

      {/* ── Summary ────────────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Professional Summary" hint="AI tailored — fully editable" />
        <div
          className="border-l-4 pl-3"
          style={{ borderColor: summaryChanged ? "var(--accent)" : "var(--border)" }}
        >
          <AutoTextarea
            value={sections.summary ?? ""}
            onChange={setSummary}
            placeholder="Write a 2–4 sentence summary tailored to the role…"
            minRows={3}
          />
        </div>
      </section>

      {/* ── Experience ─────────────────────────────────────────────────────── */}
      {sections.experience.length > 0 && (
        <section>
          <SectionHeader title="Experience" hint="Edit bullets — title / dates are read-only" />
          <div className="space-y-6">
            {sections.experience.map((exp, ei) => {
              const dateStr = exp.current
                ? `${exp.startDate} – Present`
                : `${exp.startDate} – ${exp.endDate}`;
              return (
                <div key={ei} className="border-2 p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                  {/* Read-only header */}
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "var(--fg)" }}>{exp.title}</p>
                      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                        {exp.company}{exp.location ? ` · ${exp.location}` : ""}
                      </p>
                    </div>
                    <p className="text-xs font-mono flex-shrink-0" style={{ color: "var(--muted)" }}>{dateStr}</p>
                  </div>

                  {/* Editable bullets */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                      Bullets
                    </p>
                    {exp.bullets.map((bullet, bi) => {
                      const bulletChanged = isAIChanged(bullet, baseCVContent);
                      return (
                        <div key={bi} className="flex items-start gap-2">
                          <div
                            className="mt-2 w-1 self-stretch flex-shrink-0"
                            style={{ background: bulletChanged ? "var(--accent)" : "var(--border)", minHeight: "24px" }}
                          />
                          <div className="flex-1">
                            <AutoTextarea
                              value={bullet}
                              onChange={(val) => setBullet(ei, bi, val)}
                              placeholder="Describe an achievement or responsibility…"
                              minRows={1}
                            />
                          </div>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => removeBullet(ei, bi)}
                              className="mt-2.5 flex-shrink-0 p-1 border"
                              style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                              title="Remove bullet"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => addBullet(ei)}
                        className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 border-2 transition-colors"
                        style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                      >
                        <Plus size={11} /> Add bullet
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Education ──────────────────────────────────────────────────────── */}
      {sections.education.length > 0 && (
        <section>
          <SectionHeader title="Education" hint="Grade is editable — other fields are read-only" />
          <div className="space-y-3">
            {sections.education.map((edu, ei) => {
              const degreeStr = [edu.degree, edu.field].filter(Boolean).join(" in ");
              const yearStr   = [edu.startYear, edu.endYear].filter(Boolean).join(" – ");
              return (
                <div key={ei} className="border-2 p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "var(--fg)" }}>{degreeStr}</p>
                      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                        {[edu.institution, edu.location].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    {yearStr && (
                      <p className="text-xs font-mono flex-shrink-0" style={{ color: "var(--muted)" }}>{yearStr}</p>
                    )}
                  </div>
                  <div className="w-48">
                    <label className="block text-[10px] font-mono uppercase tracking-wider mb-1.5" style={{ color: "var(--muted)" }}>
                      Grade / GPA
                    </label>
                    <input
                      type="text"
                      className={inputCls}
                      style={inputSty}
                      value={edu.grade ?? ""}
                      onChange={(e) => setGrade(ei, e.target.value)}
                      onFocus={onFocus}
                      onBlur={onBlur}
                      placeholder="e.g. 1.8, First Class, 3.9 GPA"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Skills ─────────────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Skills" />
        <div className="space-y-4">
          <ChipInput
            label="Technical skills"
            values={sections.skills.technical}
            onChange={(v) => setSkills("technical", v)}
            readOnly={readOnly}
            baseCVContent={baseCVContent}
          />
          <ChipInput
            label="Soft skills"
            values={sections.skills.soft}
            onChange={(v) => setSkills("soft", v)}
            readOnly={readOnly}
            baseCVContent={baseCVContent}
          />
          <ChipInput
            label="Certifications"
            values={sections.skills.certifications}
            onChange={(v) => setSkills("certifications", v)}
            readOnly={readOnly}
            baseCVContent={baseCVContent}
          />
        </div>
      </section>

      {/* ── Languages ──────────────────────────────────────────────────────── */}
      <section>
        <SectionHeader title="Languages" />
        <div className="space-y-2">
          {sections.languages.map((lang, li) => (
            <div key={li} className="flex items-center gap-2">
              <div className="flex-1">
                <input
                  type="text"
                  className={inputCls}
                  style={inputSty}
                  value={lang.language}
                  onChange={(e) => setLang(li, "language", e.target.value)}
                  onFocus={onFocus}
                  onBlur={onBlur}
                  placeholder="Language"
                />
              </div>
              <div className="w-40">
                <input
                  type="text"
                  className={inputCls}
                  style={inputSty}
                  value={lang.level}
                  onChange={(e) => setLang(li, "level", e.target.value)}
                  onFocus={onFocus}
                  onBlur={onBlur}
                  placeholder="Level (e.g. Native)"
                />
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => removeLang(li)}
                  className="p-2 border-2 flex-shrink-0"
                  style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--negative)"; e.currentTarget.style.color = "var(--negative)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
          {!readOnly && (
            <button
              type="button"
              onClick={addLang}
              className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 border-2 transition-colors"
              style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
            >
              <Plus size={11} /> Add language
            </button>
          )}
        </div>
      </section>

    </div>
  );
}

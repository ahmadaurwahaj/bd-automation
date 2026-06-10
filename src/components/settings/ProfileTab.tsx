"use client";

import { useState, useEffect, KeyboardEvent } from "react";
import { ChevronDown, X, Loader2 } from "lucide-react";

interface LanguageEntry {
  language: string;
  level: string;
}

interface ProfileData {
  email: string;
  fullName: string;
  phone: string;
  city: string;
  country: string;
  headline: string;
  linkedinUrl: string;
  githubUrl: string;
  xingUrl: string;
  portfolioUrl: string;
  currentRole: string;
  currentCompany: string;
  yearsExperience: string;
  noticePeriod: string;
  salaryExpectationMin: string;
  salaryExpectationMax: string;
  salaryExpectationCurrency: string;
  remotePreference: string;
  preferredContractType: string;
  targetRoles: string[];
  targetLocations: string[];
  technicalSkills: string[];
  softSkills: string[];
  certifications: string[];
  languages: LanguageEntry[];
  workPermit: string;
  rightToWork: string;
  requiresSponsorship: boolean;
  willingToRelocate: boolean;
  professionalSummary: string;
  motivationSummary: string;
  cvCraftInstructions: string;
}

const REMOTE_OPTIONS = ["remote", "hybrid", "onsite", "flexible"];
const CURRENCY_OPTIONS = ["EUR", "USD", "GBP", "CHF", "Other"];
const CONTRACT_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "fulltime", label: "Full-time" },
  { value: "contract", label: "Contract / Freelance" },
  { value: "both", label: "Both" },
];
const LANGUAGE_LEVEL_OPTIONS = ["Native", "C2", "C1", "B2", "B1", "A2", "A1"];

function TagInput({
  label,
  values,
  onChange,
  placeholder,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [input, setInput] = useState("");

  const add = () => {
    const v = input.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setInput("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
    if (e.key === "Backspace" && !input && values.length) onChange(values.slice(0, -1));
  };

  return (
    <div>
      <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
        {label}
      </label>
      <div
        className="flex flex-wrap gap-1.5 border-2 px-2 py-2 min-h-[42px] transition-colors"
        style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        onClick={(e) => (e.currentTarget.querySelector("input") as HTMLInputElement)?.focus()}
      >
        {values.map((v) => (
          <span
            key={v}
            className="flex items-center gap-1 text-xs font-mono px-2 py-0.5 border"
            style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}
          >
            {v}
            <button onClick={() => onChange(values.filter((x) => x !== v))} style={{ color: "var(--muted)" }}>
              <X size={10} />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => input.trim() && add()}
          placeholder={values.length === 0 ? placeholder : ""}
          className="flex-1 min-w-[120px] text-xs font-mono bg-transparent outline-none"
          style={{ color: "var(--fg)" }}
        />
      </div>
      <p className="text-xs mt-1 font-mono" style={{ color: "var(--muted)" }}>Press Enter or comma to add</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
        {label}
      </label>
      {children}
    </div>
  );
}

const inputBase = "w-full border-2 px-3 py-2.5 text-sm outline-none transition-colors font-mono";
const inputStyle: React.CSSProperties = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" };
const selectStyle: React.CSSProperties = { ...inputStyle, appearance: "none", paddingRight: 44 };

const numberOrNull = (value: string) => {
  const trimmed = value.trim();
  return trimmed ? parseInt(trimmed, 10) : null;
};

function SelectControl({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ position: "relative", ...style }}>
      {children}
      <ChevronDown
        size={15}
        style={{
          position: "absolute",
          right: 14,
          top: "50%",
          transform: "translateY(-50%)",
          pointerEvents: "none",
          color: "var(--fg)",
        }}
      />
    </div>
  );
}

function LanguageRepeater({
  values,
  onChange,
}: {
  values: LanguageEntry[];
  onChange: (v: LanguageEntry[]) => void;
}) {
  const add = () => onChange([...values, { language: "", level: "" }]);
  const remove = (i: number) => onChange(values.filter((_, idx) => idx !== i));
  const update = (i: number, key: keyof LanguageEntry, val: string) =>
    onChange(values.map((entry, idx) => (idx === i ? { ...entry, [key]: val } : entry)));

  return (
    <div>
      <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
        Languages
      </label>
      <div className="space-y-2">
        {values.map((entry, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input
              className={inputBase}
              style={{ ...inputStyle, flex: 1 }}
              value={entry.language}
              onChange={(e) => update(i, "language", e.target.value)}
              placeholder="German"
            />
            <SelectControl style={{ width: 130, flex: "none" }}>
              <select
                className={inputBase}
                style={selectStyle}
                value={entry.level}
                onChange={(e) => update(i, "level", e.target.value)}
              >
                <option value="">Level</option>
                {LANGUAGE_LEVEL_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </SelectControl>
            <button
              onClick={() => remove(i)}
              className="flex-shrink-0 p-1"
              style={{ color: "var(--muted)" }}
              type="button"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={add}
        className="mt-2 text-xs font-mono px-3 py-1.5 border-2 transition-colors"
        style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
        onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(27,74,92,0.3)"; e.currentTarget.style.color = "var(--accent)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
        type="button"
      >
        + Add Language
      </button>
    </div>
  );
}

function CheckboxField({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <div>
      <label className="flex items-center gap-2.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="w-4 h-4"
          style={{ accentColor: "var(--accent)" }}
        />
        <span className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--muted)" }}>
          {label}
        </span>
      </label>
      {hint && (
        <p className="text-xs font-mono mt-1.5 ml-6" style={{ color: "var(--muted)" }}>{hint}</p>
      )}
    </div>
  );
}


export function ProfileTab() {
  const [data, setData] = useState<ProfileData>({
    email: "", fullName: "", phone: "", city: "", country: "Germany", headline: "",
    linkedinUrl: "", githubUrl: "", xingUrl: "", portfolioUrl: "",
    currentRole: "", currentCompany: "", yearsExperience: "", noticePeriod: "",
    salaryExpectationMin: "", salaryExpectationMax: "", salaryExpectationCurrency: "EUR",
    remotePreference: "", preferredContractType: "",
    targetRoles: [], targetLocations: [], technicalSkills: [], softSkills: [],
    certifications: [], languages: [],
    workPermit: "", rightToWork: "", requiresSponsorship: false, willingToRelocate: false,
    professionalSummary: "", motivationSummary: "", cvCraftInstructions: "",
  });
  const [authEmail, setAuthEmail] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetch("/api/settings/profile")
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((d) => {
        if (cancelled) return;

        const p = d?.profile ?? {};
        // d.user.email is the auth identity; shown as hint when profile.email is blank
        if (d?.user?.email) setAuthEmail(d.user.email);
        setData((prev) => ({
          ...prev,
          email: p.email ?? "",
          fullName: p.fullName ?? "",
          phone: p.phone ?? "",
          city: p.city ?? "",
          country: p.country ?? "Germany",
          headline: p.headline ?? "",
          linkedinUrl: p.linkedinUrl ?? "",
          githubUrl: p.githubUrl ?? "",
          xingUrl: p.xingUrl ?? "",
          portfolioUrl: p.portfolioUrl ?? "",
          currentRole: p.currentRole ?? "",
          currentCompany: p.currentCompany ?? "",
          yearsExperience: p.yearsExperience != null ? String(p.yearsExperience) : "",
          noticePeriod: p.noticePeriod ?? "",
          salaryExpectationMin: p.salaryExpectationMin != null ? String(p.salaryExpectationMin) : "",
          salaryExpectationMax: p.salaryExpectationMax != null ? String(p.salaryExpectationMax) : "",
          salaryExpectationCurrency: p.salaryExpectationCurrency ?? "EUR",
          remotePreference: p.remotePreference ?? "",
          preferredContractType: p.preferredContractType ?? "",
          targetRoles: p.targetRoles ?? [],
          targetLocations: p.targetLocations ?? [],
          technicalSkills: p.technicalSkills ?? [],
          softSkills: p.softSkills ?? [],
          certifications: p.certifications ?? [],
          languages: Array.isArray(p.languages) ? p.languages : [],
          workPermit: p.workPermit ?? "",
          rightToWork: p.rightToWork ?? "",
          requiresSponsorship: p.requiresSponsorship ?? false,
          willingToRelocate: p.willingToRelocate ?? false,
          professionalSummary: p.professionalSummary ?? "",
          motivationSummary: p.motivationSummary ?? "",
          cvCraftInstructions: p.cvCraftInstructions ?? "",
        }));
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const set = <K extends keyof ProfileData>(key: K, val: ProfileData[K]) =>
    setData((prev) => ({ ...prev, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    setError("");
    const res = await fetch("/api/settings/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        yearsExperience: numberOrNull(data.yearsExperience),
        salaryExpectationMin: numberOrNull(data.salaryExpectationMin),
        salaryExpectationMax: numberOrNull(data.salaryExpectationMax),
        languages: data.languages.filter((e) => e.language.trim()),
        preferredContractType: data.preferredContractType,
        workPermit: data.workPermit,
        rightToWork: data.rightToWork,
      }),
    });
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  };

  const focus = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    (e.target.style.borderColor = "var(--accent)");
  const blur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    (e.target.style.borderColor = "var(--border)");

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading profile...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-2xl">
      {/* Identity */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Identity
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Full Name">
            <input className={inputBase} style={inputStyle} value={data.fullName}
              onChange={(e) => set("fullName", e.target.value)} onFocus={focus} onBlur={blur} />
          </Field>
          <Field label="Contact Email (shown in CV)">
            <input
              className={inputBase} style={inputStyle} type="email"
              value={data.email}
              onChange={(e) => set("email", e.target.value)}
              onFocus={focus} onBlur={blur}
              placeholder={authEmail || "your@email.com"}
            />
            {authEmail && !data.email && (
              <p className="text-xs font-mono mt-1" style={{ color: "var(--muted)" }}>
                Using account email: <span style={{ color: "var(--fg)" }}>{authEmail}</span>
              </p>
            )}
          </Field>
          <Field label="Phone">
            <input className={inputBase} style={inputStyle} value={data.phone}
              onChange={(e) => set("phone", e.target.value)} onFocus={focus} onBlur={blur} placeholder="+49 151 000 0000" />
          </Field>
          <Field label="Headline">
            <input className={inputBase} style={inputStyle} value={data.headline}
              onChange={(e) => set("headline", e.target.value)} onFocus={focus} onBlur={blur} placeholder="Senior Software Engineer" />
          </Field>
          <Field label="City">
            <input className={inputBase} style={inputStyle} value={data.city}
              onChange={(e) => set("city", e.target.value)} onFocus={focus} onBlur={blur} placeholder="Berlin" />
          </Field>
          <Field label="Country">
            <input className={inputBase} style={inputStyle} value={data.country}
              onChange={(e) => set("country", e.target.value)} onFocus={focus} onBlur={blur} placeholder="Germany" />
          </Field>
        </div>
      </section>

      {/* Online presence */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Online Presence
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="LinkedIn URL">
            <input className={inputBase} style={inputStyle} value={data.linkedinUrl}
              onChange={(e) => set("linkedinUrl", e.target.value)} onFocus={focus} onBlur={blur} placeholder="linkedin.com/in/you" />
          </Field>
          <Field label="GitHub URL">
            <input className={inputBase} style={inputStyle} value={data.githubUrl}
              onChange={(e) => set("githubUrl", e.target.value)} onFocus={focus} onBlur={blur} placeholder="github.com/you" />
          </Field>
          <Field label="Xing URL">
            <input className={inputBase} style={inputStyle} value={data.xingUrl}
              onChange={(e) => set("xingUrl", e.target.value)} onFocus={focus} onBlur={blur} placeholder="xing.com/profile/you" />
          </Field>
          <Field label="Portfolio URL">
            <input className={inputBase} style={inputStyle} value={data.portfolioUrl}
              onChange={(e) => set("portfolioUrl", e.target.value)} onFocus={focus} onBlur={blur} placeholder="https://you.com" />
          </Field>
        </div>
      </section>

      {/* Professional */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Professional
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Current Role">
            <input className={inputBase} style={inputStyle} value={data.currentRole}
              onChange={(e) => set("currentRole", e.target.value)} onFocus={focus} onBlur={blur} placeholder="Senior Engineer" />
          </Field>
          <Field label="Current Company">
            <input className={inputBase} style={inputStyle} value={data.currentCompany}
              onChange={(e) => set("currentCompany", e.target.value)} onFocus={focus} onBlur={blur} placeholder="Acme GmbH" />
          </Field>
          <Field label="Years of Experience">
            <input type="number" min={0} max={50} className={inputBase} style={inputStyle} value={data.yearsExperience}
              onChange={(e) => set("yearsExperience", e.target.value)} onFocus={focus} onBlur={blur} placeholder="5" />
          </Field>
          <Field label="Notice Period">
            <input className={inputBase} style={inputStyle} value={data.noticePeriod}
              onChange={(e) => set("noticePeriod", e.target.value)} onFocus={focus} onBlur={blur} placeholder="3 months" />
          </Field>
        </div>
      </section>

      {/* Compensation */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Compensation
        </p>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Min (gross/year)">
            <input className={inputBase} style={inputStyle} value={data.salaryExpectationMin}
              onChange={(e) => set("salaryExpectationMin", e.target.value)} onFocus={focus} onBlur={blur} placeholder="70000" />
          </Field>
          <Field label="Max (gross/year)">
            <input className={inputBase} style={inputStyle} value={data.salaryExpectationMax}
              onChange={(e) => set("salaryExpectationMax", e.target.value)} onFocus={focus} onBlur={blur} placeholder="100000" />
          </Field>
          <Field label="Currency">
            <SelectControl>
              <select className={inputBase} style={selectStyle} value={data.salaryExpectationCurrency}
                onChange={(e) => set("salaryExpectationCurrency", e.target.value)} onFocus={focus} onBlur={blur}>
                {CURRENCY_OPTIONS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </SelectControl>
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <Field label="Remote preference">
            <SelectControl>
              <select className={inputBase} style={selectStyle} value={data.remotePreference}
                onChange={(e) => set("remotePreference", e.target.value)} onFocus={focus} onBlur={blur}>
                <option value="">Not set</option>
                {REMOTE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </SelectControl>
          </Field>
          <Field label="Contract preference">
            <SelectControl>
              <select className={inputBase} style={selectStyle} value={data.preferredContractType}
                onChange={(e) => set("preferredContractType", e.target.value)} onFocus={focus} onBlur={blur}>
                {CONTRACT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </SelectControl>
          </Field>
        </div>
      </section>

      {/* Work Authorization */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Work Authorization
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Work permit / visa status">
            <input className={inputBase} style={inputStyle} value={data.workPermit}
              onChange={(e) => set("workPermit", e.target.value)} onFocus={focus} onBlur={blur}
              placeholder="EU Blue Card, German work permit..." />
          </Field>
          <Field label="Right to work">
            <input className={inputBase} style={inputStyle} value={data.rightToWork}
              onChange={(e) => set("rightToWork", e.target.value)} onFocus={focus} onBlur={blur}
              placeholder="Right to work in Germany, EU/EEA..." />
          </Field>
        </div>
        <p className="text-xs font-mono mt-1 mb-4" style={{ color: "var(--muted)" }}>
          Keywords like &quot;EU citizen&quot;, &quot;work permit&quot;, &quot;Blue Card&quot; are used by the scoring engine.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CheckboxField
            label="I require visa sponsorship"
            checked={data.requiresSponsorship}
            onChange={(v) => set("requiresSponsorship", v)}
            hint="Jobs without sponsorship will receive lower match scores."
          />
          <CheckboxField
            label="Willing to relocate"
            checked={data.willingToRelocate}
            onChange={(v) => set("willingToRelocate", v)}
            hint="Reduces penalty for onsite jobs outside your location."
          />
        </div>
      </section>

      {/* Job targets */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Job Targets
        </p>
        <div className="space-y-4">
          <TagInput label="Target Roles" values={data.targetRoles} onChange={(v) => set("targetRoles", v)}
            placeholder="Backend Engineer, AI Product Manager..." />
          <TagInput label="Target Locations" values={data.targetLocations} onChange={(v) => set("targetLocations", v)}
            placeholder="Berlin, Munich, Hamburg, Remote..." />
          <TagInput label="Technical Skills" values={data.technicalSkills} onChange={(v) => set("technicalSkills", v)}
            placeholder="TypeScript, Python, React..." />
          <TagInput label="Soft Skills" values={data.softSkills} onChange={(v) => set("softSkills", v)}
            placeholder="Leadership, Communication, Problem Solving..." />
        </div>
      </section>

      {/* Certifications */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Certifications
        </p>
        <TagInput label="Certifications" values={data.certifications} onChange={(v) => set("certifications", v)}
          placeholder="AWS Solutions Architect, Scrum Master, PMP..." />
        <p className="text-xs font-mono mt-1" style={{ color: "var(--muted)" }}>
          Canonical names are matched automatically (e.g. AWS SAA = AWS Solutions Architect)
        </p>
      </section>

      {/* Languages */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Languages
        </p>
        <LanguageRepeater values={data.languages} onChange={(v) => set("languages", v)} />
        <p className="text-xs font-mono mt-2" style={{ color: "var(--muted)" }}>
          Language names are normalized automatically (e.g. Deutsch → German). CEFR levels are used for precise matching.
        </p>
      </section>

      {/* Summary */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-4 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          Summaries
        </p>
        <div className="space-y-4">
          <Field label="Professional summary">
            <textarea
              rows={4}
              className="w-full border-2 px-3 py-2.5 text-sm font-mono resize-none outline-none transition-colors"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" }}
              value={data.professionalSummary}
              onChange={(e) => set("professionalSummary", e.target.value)}
              onFocus={focus} onBlur={blur}
              placeholder="Your background, expertise, and what you bring to the table."
            />
          </Field>
          <Field label="Motivation / cover letter template">
            <textarea
              rows={4}
              className="w-full border-2 px-3 py-2.5 text-sm font-mono resize-none outline-none transition-colors"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" }}
              value={data.motivationSummary}
              onChange={(e) => set("motivationSummary", e.target.value)}
              onFocus={focus} onBlur={blur}
              placeholder="Why you are interested in this type of role. Used to pre-fill motivation fields in applications."
            />
          </Field>
        </div>
      </section>

      {/* CV Craft Instructions */}
      <section>
        <p className="text-xs font-mono uppercase tracking-widest mb-1 pb-2 border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
          CV Crafting Instructions
        </p>
        <p className="text-xs font-mono mb-4" style={{ color: "var(--muted)" }}>
          These instructions are injected into every CV craft request. Use them to enforce your preferences — tone, emphasis, things to always or never mention.
        </p>
        <div
          className="border-2 border-l-4 p-3 mb-4"
          style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}
        >
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            Examples: &quot;Always emphasise leadership experience&quot; · &quot;Never mention salary expectations&quot; · &quot;Use formal British English&quot; · &quot;Highlight open-source contributions&quot;
          </p>
        </div>
        <textarea
          rows={5}
          className="w-full border-2 px-3 py-2.5 text-sm font-mono resize-none outline-none transition-colors"
          style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" }}
          value={data.cvCraftInstructions}
          onChange={(e) => set("cvCraftInstructions", e.target.value)}
          onFocus={focus} onBlur={blur}
          placeholder={"Always emphasise my leadership experience.\nUse British English spelling.\nDo not mention hobbies or personal interests."}
        />
      </section>

      {/* Save */}
      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-6 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "var(--accent-hover)"; }}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          {saving ? "Saving..." : "Save Profile"}
        </button>
        {saved && (
          <span className="text-xs font-mono" style={{ color: "var(--positive)" }}>
            ✓ Saved
          </span>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback, KeyboardEvent } from "react";
import { X, Loader2 } from "lucide-react";

interface ProfileData {
  email: string;          // contact email shown in CV (overrides auth email)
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
  targetRoles: string[];
  technicalSkills: string[];
  professionalSummary: string;
  motivationSummary: string;
  cvCraftInstructions: string;
}

const REMOTE_OPTIONS = ["remote", "hybrid", "onsite", "flexible"];
const CURRENCY_OPTIONS = ["EUR", "USD", "GBP", "CHF", "Other"];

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
const inputStyle = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" };

export function ProfileTab() {
  const [data, setData] = useState<ProfileData>({
    email: "", fullName: "", phone: "", city: "", country: "Germany", headline: "",
    linkedinUrl: "", githubUrl: "", xingUrl: "", portfolioUrl: "",
    currentRole: "", currentCompany: "", yearsExperience: "", noticePeriod: "",
    salaryExpectationMin: "", salaryExpectationMax: "", salaryExpectationCurrency: "EUR",
    remotePreference: "", targetRoles: [], technicalSkills: [],
    professionalSummary: "", motivationSummary: "", cvCraftInstructions: "",
  });
  const [authEmail, setAuthEmail] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/profile").catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      const p = d.profile ?? {};
      // d.user.email is the auth identity; shown as hint when profile.email is blank
      if (d.user?.email) setAuthEmail(d.user.email);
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
        targetRoles: p.targetRoles ?? [],
        technicalSkills: p.technicalSkills ?? [],
        professionalSummary: p.professionalSummary ?? "",
        motivationSummary: p.motivationSummary ?? "",
        cvCraftInstructions: p.cvCraftInstructions ?? "",
      }));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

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
        yearsExperience: data.yearsExperience ? parseInt(data.yearsExperience) : undefined,
        salaryExpectationMin: data.salaryExpectationMin ? parseInt(data.salaryExpectationMin) : undefined,
        salaryExpectationMax: data.salaryExpectationMax ? parseInt(data.salaryExpectationMax) : undefined,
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
            <select className={inputBase} style={inputStyle} value={data.salaryExpectationCurrency}
              onChange={(e) => set("salaryExpectationCurrency", e.target.value)} onFocus={focus} onBlur={blur}>
              {CURRENCY_OPTIONS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Remote preference">
            <select className={inputBase} style={inputStyle} value={data.remotePreference}
              onChange={(e) => set("remotePreference", e.target.value)} onFocus={focus} onBlur={blur}>
              <option value="">Not set</option>
              {REMOTE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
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
          <TagInput label="Technical Skills" values={data.technicalSkills} onChange={(v) => set("technicalSkills", v)}
            placeholder="TypeScript, Python, React..." />
        </div>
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

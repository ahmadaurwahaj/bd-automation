"use client";

import { useState } from "react";
import {
  Bot, Code2, BarChart3, Palette, PenLine,
  Users, Megaphone, DollarSign, Server, Briefcase, Plus, X
} from "lucide-react";
import { StepProps } from "../types";

interface RoleCategory {
  id: string;
  label: string;
  icon: React.ElementType;
  roles: string[];
}

const CATEGORIES: RoleCategory[] = [
  {
    id: "AI / Machine Learning",
    label: "AI / Machine Learning",
    icon: Bot,
    roles: ["AI Platform Engineer", "LLMOps Engineer", "ML Engineer", "AI Research Engineer",
      "Applied AI Engineer", "AI Agent Developer", "AI Solutions Architect",
      "Technical AI PM", "AI Forward Deployed Engineer", "NLP Engineer",
      "Computer Vision Engineer", "MLOps Engineer", "AI Transformation Lead"],
  },
  {
    id: "Software Engineering",
    label: "Software Engineering",
    icon: Code2,
    roles: ["Frontend Engineer", "Backend Engineer", "Full Stack Engineer",
      "Mobile Engineer (iOS)", "Mobile Engineer (Android)", "React Native Developer",
      "Platform Engineer", "Security Engineer", "QA / SDET", "Embedded Engineer",
      "Game Developer", "Blockchain Developer"],
  },
  {
    id: "DevOps / Infrastructure",
    label: "DevOps / Infrastructure",
    icon: Server,
    roles: ["DevOps Engineer", "Site Reliability Engineer (SRE)", "Cloud Engineer",
      "Infrastructure Engineer", "Kubernetes Engineer", "Solutions Engineer",
      "Database Engineer", "Network Engineer"],
  },
  {
    id: "Data & Analytics",
    label: "Data & Analytics",
    icon: BarChart3,
    roles: ["Data Scientist", "Data Analyst", "Data Engineer", "Analytics Engineer",
      "Business Intelligence Developer", "Quantitative Analyst", "Research Scientist"],
  },
  {
    id: "Product & Design",
    label: "Product & Design",
    icon: Palette,
    roles: ["Product Manager", "Technical Product Manager", "UX Designer",
      "Product Designer", "UI Designer", "UX Researcher", "Design Lead",
      "Head of Product", "VP of Product"],
  },
  {
    id: "Content & Writing",
    label: "Content & Writing",
    icon: PenLine,
    roles: ["Technical Writer", "Content Writer", "Copywriter", "Content Strategist",
      "Developer Advocate", "Developer Relations", "Documentation Engineer",
      "SEO Specialist", "Editor"],
  },
  {
    id: "HR & People",
    label: "HR & People",
    icon: Users,
    roles: ["HR Manager", "People Partner", "Talent Acquisition", "Recruiter",
      "HR Business Partner", "Head of People", "Learning & Development",
      "Compensation & Benefits", "HR Operations"],
  },
  {
    id: "Marketing",
    label: "Marketing",
    icon: Megaphone,
    roles: ["Product Marketing Manager", "Growth Marketer", "Demand Generation",
      "Content Marketing", "Brand Manager", "Social Media Manager",
      "Performance Marketing", "CMO", "Field Marketing"],
  },
  {
    id: "Sales & GTM",
    label: "Sales & GTM",
    icon: DollarSign,
    roles: ["Account Executive", "Sales Engineer", "Customer Success Manager",
      "Business Development", "SDR / BDR", "VP of Sales", "Revenue Operations",
      "Partnership Manager", "GTM Specialist"],
  },
  {
    id: "Management",
    label: "Management & Leadership",
    icon: Briefcase,
    roles: ["Engineering Manager", "Director of Engineering", "VP of Engineering",
      "CTO", "Head of AI", "Chief of Staff", "Project Manager",
      "Program Manager", "Scrum Master"],
  },
];

const SENIORITY = ["Intern", "Junior", "Mid", "Senior", "Staff / Principal", "Director", "VP / C-Level"];

export function Step2Career({ data, update, onNext, onBack }: StepProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [customRole, setCustomRole] = useState("");

  function toggleCategory(id: string) {
    setExpandedCategory(prev => prev === id ? null : id);
  }

  function toggleRole(role: string) {
    const current = data.targetRoles;
    if (current.includes(role)) {
      update({ targetRoles: current.filter(r => r !== role) });
    } else {
      update({ targetRoles: [...current, role] });
    }
  }

  function addCustomRole() {
    const val = customRole.trim();
    if (val && !data.targetRoles.includes(val)) {
      update({ targetRoles: [...data.targetRoles, val] });
    }
    setCustomRole("");
  }

  const seniorityIdx = SENIORITY.indexOf(data.seniority);

  return (
    <div className="max-w-2xl w-full mx-auto">
      <div className="mb-6 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 2 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Career direction</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Select your domain, then pick the specific roles you&apos;re targeting.
        </p>
      </div>

      {/* Selected roles chips */}
      {data.targetRoles.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4 p-3 border-2" style={{ borderColor: "var(--accent)", background: "var(--surface-2)" }}>
          {data.targetRoles.map(role => (
            <span
              key={role}
              className="flex items-center gap-1 px-2 py-1 text-xs font-mono border-2"
              style={{ borderColor: "var(--accent)", background: "var(--surface)", color: "var(--fg)" }}
            >
              {role}
              <button onClick={() => toggleRole(role)} style={{ color: "var(--muted)" }}>
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Category grid */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        {CATEGORIES.map(({ id, label, icon: Icon }) => {
          const isExpanded = expandedCategory === id;
          const hasSelected = data.targetRoles.some(r =>
            CATEGORIES.find(c => c.id === id)?.roles.includes(r)
          );
          return (
            <div key={id}>
              <button
                onClick={() => toggleCategory(id)}
                className="w-full text-left px-4 py-3 border-2 transition-colors flex items-center gap-3"
                style={{
                  borderColor: isExpanded ? "var(--accent)" : hasSelected ? "var(--accent)" : "var(--border)",
                  background: isExpanded ? "var(--surface-2)" : hasSelected ? "var(--surface-2)" : "var(--surface)",
                  borderLeft: (isExpanded || hasSelected) ? "4px solid var(--accent)" : "2px solid var(--border)",
                }}
              >
                <Icon size={15} style={{ color: (isExpanded || hasSelected) ? "var(--accent)" : "var(--muted)", flexShrink: 0 }} />
                <span className="text-sm font-semibold truncate">{label}</span>
                {hasSelected && (
                  <span className="ml-auto text-xs font-mono shrink-0" style={{ color: "var(--accent)" }}>
                    {data.targetRoles.filter(r => CATEGORIES.find(c => c.id === id)?.roles.includes(r)).length}
                  </span>
                )}
              </button>

              {/* Subfields */}
              {isExpanded && (
                <div className="border-2 border-t-0 p-3" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.find(c => c.id === id)!.roles.map(role => {
                      const selected = data.targetRoles.includes(role);
                      return (
                        <button
                          key={role}
                          onClick={() => toggleRole(role)}
                          className="px-2 py-1 text-xs font-mono border-2 transition-colors"
                          style={{
                            borderColor: selected ? "var(--accent)" : "var(--border)",
                            background: selected ? "var(--accent)" : "var(--surface-2)",
                            color: selected ? "var(--accent-fg)" : "var(--fg)",
                          }}
                        >
                          {selected ? "✓ " : ""}{role}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Custom role */}
      <div className="mb-6">
        <div className="flex gap-2">
          <input
            className="flex-1 border-2 px-3 py-2 text-sm outline-none font-mono transition-colors"
            style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" }}
            value={customRole}
            onChange={(e) => setCustomRole(e.target.value)}
            onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomRole(); } }}
            placeholder="Add a custom role title…"
          />
          <button
            onClick={addCustomRole}
            disabled={!customRole.trim()}
            className="px-3 py-2 border-2 transition-colors disabled:opacity-40"
            style={{ borderColor: "var(--border)", background: "var(--surface)", color: "var(--muted)" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--surface)")}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* Seniority */}
      <div className="border-2 p-5 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between mb-4">
          <label className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
            Seniority level
          </label>
          <span className="text-sm font-mono font-semibold" style={{ color: "var(--accent)" }}>
            {data.seniority}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={SENIORITY.length - 1}
          step={1}
          value={seniorityIdx === -1 ? 3 : seniorityIdx}
          onChange={(e) => update({ seniority: SENIORITY[parseInt(e.target.value)] })}
          className="w-full"
          style={{ "--pct": `${((seniorityIdx === -1 ? 3 : seniorityIdx) / (SENIORITY.length - 1)) * 100}%` } as React.CSSProperties}
        />
        <div className="flex justify-between mt-2">
          {SENIORITY.map((s) => (
            <span key={s} className="text-xs font-mono" style={{ color: data.seniority === s ? "var(--accent)" : "var(--muted)" }}>
              {s.split(" ")[0]}
            </span>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          ← Back
        </button>
        <button
          onClick={onNext}
          disabled={data.targetRoles.length === 0}
          className="flex-1 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-40"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          Continue {data.targetRoles.length > 0 ? `(${data.targetRoles.length} selected)` : ""} →
        </button>
      </div>
    </div>
  );
}

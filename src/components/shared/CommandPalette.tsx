"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { LayoutDashboard, Briefcase, Bell, Settings, Search } from "lucide-react";

interface Command {
  id: string;
  label: string;
  description?: string;
  icon: React.ElementType;
  href?: string;
  action?: () => void;
  group: string;
}

const COMMANDS: Command[] = [
  { id: "dashboard", label: "Dashboard",   description: "Go to overview",               icon: LayoutDashboard, href: "/dashboard", group: "Navigate" },
  { id: "jobs",      label: "Jobs",         description: "Browse and manage jobs",       icon: Briefcase,       href: "/jobs",      group: "Navigate" },
  { id: "followups", label: "Follow-ups",   description: "Track and manage follow-ups",  icon: Bell,            href: "/followups", group: "Navigate" },
  { id: "settings",  label: "Settings",     description: "Manage profile, API key, CV",  icon: Settings,        href: "/settings",  group: "Account"  },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape" && open) onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  useEffect(() => {
    if (open) { setTimeout(() => inputRef.current?.focus(), 10); setQuery(""); setActiveIdx(0); }
  }, [open]);

  const filtered = query.trim()
    ? COMMANDS.filter((c) =>
        c.label.toLowerCase().includes(query.toLowerCase()) ||
        c.description?.toLowerCase().includes(query.toLowerCase()) ||
        c.group.toLowerCase().includes(query.toLowerCase())
      )
    : COMMANDS;

  const execute = useCallback((cmd: Command) => {
    onClose();
    if (cmd.action) cmd.action();
    else if (cmd.href) router.push(cmd.href);
  }, [onClose, router]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, filtered.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (filtered[activeIdx]) execute(filtered[activeIdx]); }
  };

  useEffect(() => setActiveIdx(0), [query]);

  if (!open) return null;

  const groups = Array.from(new Set(filtered.map((c) => c.group)));

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50"
        style={{ background: "rgba(24,20,14,0.4)" }}
        onClick={onClose}
      />

      {/* Palette */}
      <div
        className="fixed z-50 overflow-hidden flex flex-col"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border-strong)",
          borderRadius: 12,
          top: "20%",
          left: "50%",
          transform: "translateX(-50%)",
          width: "min(560px, calc(100vw - 32px))",
          maxHeight: "60vh",
          boxShadow: "0 24px 64px rgba(24,20,14,0.18)",
        }}
      >
        {/* Search input */}
        <div
          className="flex items-center gap-3 px-4 transition-colors"
          style={{
            borderBottom: `1px solid ${inputFocused ? "var(--accent)" : "var(--border)"}`,
          }}
        >
          <Search
            size={15}
            style={{ color: inputFocused ? "var(--accent)" : "var(--muted)", flexShrink: 0, transition: "color 0.15s" }}
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder="Search commands…"
            className="flex-1 py-4 text-sm bg-transparent"
            style={{ color: "var(--fg)", outline: "none", boxShadow: "none", border: "none" }}
          />
          <kbd style={{
            fontSize: 11, fontFamily: "var(--font-jetbrains-mono)", padding: "2px 6px",
            border: "1px solid var(--border)", borderRadius: 4, color: "var(--muted)",
            background: "var(--bg)", flexShrink: 0,
          }}>ESC</kbd>
        </div>

        {/* Results */}
        <div className="overflow-y-auto flex-1 py-2">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm" style={{ color: "var(--muted)" }}>
              No commands found for &quot;{query}&quot;
            </p>
          ) : (
            groups.map((group) => {
              const items = filtered.filter((c) => c.group === group);
              return (
                <div key={group}>
                  <p className="px-4 py-1.5 text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
                    {group}
                  </p>
                  {items.map((cmd) => {
                    const globalIdx = filtered.indexOf(cmd);
                    const isActiveItem = globalIdx === activeIdx;
                    const Icon = cmd.icon;
                    return (
                      <button
                        key={cmd.id}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors"
                        style={{
                          background: isActiveItem ? "var(--accent-light)" : "transparent",
                          color: isActiveItem ? "var(--accent)" : "var(--muted)",
                          borderRadius: 6,
                        }}
                        onMouseEnter={() => setActiveIdx(globalIdx)}
                        onClick={() => execute(cmd)}
                      >
                        <Icon size={15} style={{ flexShrink: 0, color: isActiveItem ? "var(--accent)" : "var(--muted)" }} />
                        <span className="flex-1 font-medium">{cmd.label}</span>
                        {cmd.description && (
                          <span className="text-xs opacity-60">{cmd.description}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer hint */}
        <div
          className="px-4 py-2 flex items-center gap-4 text-xs font-mono"
          style={{ borderTop: "1px solid var(--border)", color: "var(--muted)", background: "var(--bg)" }}
        >
          <span><kbd>↑↓</kbd> navigate</span>
          <span><kbd>↵</kbd> select</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </>
  );
}

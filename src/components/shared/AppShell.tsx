"use client";

import { useState, useCallback, useEffect } from "react";
import { SidebarNav } from "./SidebarNav";
import { CommandPalette } from "./CommandPalette";
import { JobStatusBar } from "./JobStatusBar";

interface AppShellProps {
  children: React.ReactNode;
  user: { email: string; name?: string | null; headline?: string | null };
  pipelineCount?: number;
  userId: string;
}

export function AppShell({ children, user, pipelineCount, userId }: AppShellProps) {
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const openPalette = useCallback(() => { setSidebarOpen(false); setCmdOpen(true); }, []);
  const closePalette = useCallback(() => setCmdOpen(false), []);

  // Global Cmd+K / Ctrl+K handler lives here so it always works
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCmdOpen((prev) => {
          if (prev) return false; // already open → close
          setSidebarOpen(false);
          return true;
        });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg)" }}>
      <SidebarNav
        user={user}
        pipelineCount={pipelineCount}
        onCommandPalette={openPalette}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpen={() => setSidebarOpen(true)}
      />

      {/* Main content — offset top on mobile for the sticky top bar */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <main
          className="flex-1 overflow-y-auto pt-[52px] lg:pt-0"
          style={{ background: "var(--bg)" }}
        >
          {children}
        </main>
        <JobStatusBar userId={userId} />
      </div>

      <CommandPalette open={cmdOpen} onClose={closePalette} />
    </div>
  );
}

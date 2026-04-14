"use client";

import { useState } from "react";
import { ProfileTab } from "./ProfileTab";
import { CvEditorTab } from "./CvEditorTab";
import { PortalsTab } from "./PortalsTab";
import { ApiKeyTab } from "./ApiKeyTab";
import { SystemTab } from "./SystemTab";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "cv", label: "CV Editor" },
  { id: "portals", label: "Portals" },
  { id: "api-key", label: "API Key" },
  { id: "system", label: "System" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SettingsClient({ defaultTab = "profile" }: { defaultTab?: TabId }) {
  const [active, setActive] = useState<TabId>(defaultTab);

  return (
    <div>
      {/* Tab bar */}
      <div className="flex border-b-2 mb-6 lg:mb-8 gap-0" style={{ borderColor: "var(--border)" }}>
        {TABS.map((tab) => {
          const isActive = tab.id === active;
          return (
            <button
              key={tab.id}
              onClick={() => setActive(tab.id)}
              className="px-4 py-2.5 text-xs font-mono uppercase tracking-widest border-b-2 transition-colors -mb-[2px]"
              style={{
                borderColor: isActive ? "var(--accent)" : "transparent",
                color: isActive ? "var(--fg)" : "var(--muted)",
                background: "transparent",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {active === "profile" && <ProfileTab />}
      {active === "cv" && <CvEditorTab />}
      {active === "portals" && <PortalsTab />}
      {active === "api-key" && <ApiKeyTab />}
      {active === "system" && <SystemTab />}
    </div>
  );
}

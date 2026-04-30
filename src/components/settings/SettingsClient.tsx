"use client";

import { useState } from "react";
import { ProfileTab } from "./ProfileTab";
import { CvEditorTab } from "./CvEditorTab";
import { PortalsTab } from "./PortalsTab";
import { ApiKeyTab } from "./ApiKeyTab";
import { SystemTab } from "./SystemTab";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "cv",      label: "CV Editor" },
  { id: "portals", label: "Portals" },
  { id: "api-key", label: "API Key" },
  { id: "system",  label: "System" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SettingsClient({ defaultTab = "profile" }: { defaultTab?: TabId }) {
  const [active, setActive] = useState<TabId>(defaultTab);

  return (
    <div>
      {/* Tab bar */}
      <div className="flex mb-6 lg:mb-8" style={{ borderBottom: "1px solid var(--border)" }}>
        {TABS.map((tab) => {
          const isActive = tab.id === active;
          return (
            <button
              key={tab.id}
              onClick={() => setActive(tab.id)}
              style={{
                padding: "10px 16px",
                fontSize: 13, fontWeight: isActive ? 600 : 400,
                borderBottom: `2px solid ${isActive ? "var(--accent)" : "transparent"}`,
                marginBottom: -1,
                color: isActive ? "var(--accent)" : "var(--muted)",
                background: "transparent",
                border: "none",
                borderBottomStyle: "solid",
                borderBottomWidth: 2,
                borderBottomColor: isActive ? "var(--accent)" : "transparent",
                cursor: "pointer",
                transition: "color 0.15s, border-color 0.15s",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {active === "profile" && <ProfileTab />}
      {active === "cv"      && <CvEditorTab />}
      {active === "portals" && <PortalsTab />}
      {active === "api-key" && <ApiKeyTab />}
      {active === "system"  && <SystemTab />}
    </div>
  );
}

import { auth } from "@/auth";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const session = await auth();

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Page header */}
      <div className="mb-8 pb-6" style={{ borderBottom: "1px solid var(--border)" }}>
        <p style={{ fontSize: 12, fontWeight: 500, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
          Account
        </p>
        <h1
          style={{
            fontFamily: "var(--font-cormorant), Georgia, serif",
            fontSize: "clamp(26px, 4vw, 34px)",
            fontWeight: 600,
            color: "var(--fg)",
            letterSpacing: "-0.3px",
          }}
        >
          Settings
        </h1>
        {session?.user?.email && (
          <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
            {session.user.email}
          </p>
        )}
      </div>

      <SettingsClient />
    </div>
  );
}

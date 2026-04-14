import { auth } from "@/auth";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const session = await auth();

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Page header */}
      <div className="mb-6 lg:mb-8 pb-5 lg:pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Account
        </p>
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          {session?.user?.email}
        </p>
      </div>

      <SettingsClient />
    </div>
  );
}

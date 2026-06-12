"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react";

type PortalConnection = {
  status: string;
  username: string | null;
  loginUrl: string | null;
  hasPassword: boolean;
  lastVerifiedAt: string | null;
  lastError: string | null;
};

type PortalRow = {
  id: string;
  name: string;
  slug: string;
  domainPatterns: string[];
  authStrategy: string;
  isCustom: boolean;
  connection: PortalConnection | null;
};

type EditState = Record<string, {
  username: string;
  password: string;
  loginUrl: string;
  showPassword: boolean;
}>;

const inputClass = "w-full px-3 py-2.5 text-sm outline-none font-mono transition-colors";
const inputStyle = {
  background: "var(--bg)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--fg)",
};

const focusIn = (e: React.FocusEvent<HTMLInputElement>) => {
  e.target.style.borderColor = "var(--accent)";
};

const focusOut = (e: React.FocusEvent<HTMLInputElement>) => {
  e.target.style.borderColor = "var(--border)";
};

function statusLabel(status?: string | null) {
  if (!status || status === "DISCONNECTED") return "Disconnected";
  if (status === "CONNECTED") return "Connected";
  if (status === "NEEDS_REAUTH") return "Needs verification";
  if (status === "FAILED") return "Failed";
  return status;
}

function statusColor(status?: string | null) {
  if (status === "CONNECTED") return "var(--positive)";
  if (status === "FAILED" || status === "NEEDS_REAUTH") return "var(--negative)";
  return "var(--muted)";
}

export function PortalsTab() {
  const [portals, setPortals] = useState<PortalRow[]>([]);
  const [edits, setEdits] = useState<EditState>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [newPortal, setNewPortal] = useState({ name: "", domain: "", loginUrl: "" });

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/settings/portals").catch(() => null);
    if (!res?.ok) {
      setError("Failed to load portals.");
      setLoading(false);
      return;
    }

    const data = await res.json();
    const rows = (data.portals ?? []) as PortalRow[];
    setPortals(rows);
    setEdits((prev) => {
      const next: EditState = {};
      for (const portal of rows) {
        next[portal.id] = {
          username: prev[portal.id]?.username ?? portal.connection?.username ?? "",
          password: "",
          loginUrl: prev[portal.id]?.loginUrl ?? portal.connection?.loginUrl ?? "",
          showPassword: prev[portal.id]?.showPassword ?? false,
        };
      }
      return next;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  function updateEdit(portalId: string, patch: Partial<EditState[string]>) {
    setEdits((current) => ({
      ...current,
      [portalId]: { ...current[portalId], ...patch },
    }));
  }

  async function saveConnection(portal: PortalRow) {
    const edit = edits[portal.id];
    setSavingId(portal.id);
    setError("");
    setSaved("");

    const res = await fetch(`/api/settings/portals/${portal.id}/connection`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: edit.username,
        password: edit.password || undefined,
        loginUrl: edit.loginUrl || undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to save portal credentials.");
    } else {
      setSaved(`${portal.name} saved.`);
      updateEdit(portal.id, { password: "" });
      await load();
    }
    setSavingId(null);
  }

  async function testConnection(portal: PortalRow) {
    setTestingId(portal.id);
    setError("");
    setSaved("");
    const res = await fetch(`/api/settings/portals/${portal.id}/test`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message ?? data.error ?? "Connection test failed.");
    } else {
      setSaved(`${portal.name} connection verified.`);
    }
    await load();
    setTestingId(null);
  }

  async function disconnect(portal: PortalRow) {
    setSavingId(portal.id);
    setError("");
    setSaved("");
    const res = await fetch(`/api/settings/portals/${portal.id}/connection`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to disconnect portal.");
    } else {
      setSaved(`${portal.name} disconnected.`);
      await load();
    }
    setSavingId(null);
  }

  async function addPortal() {
    setSavingId("new");
    setError("");
    setSaved("");
    const res = await fetch("/api/settings/portals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPortal),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Failed to add portal.");
    } else {
      setNewPortal({ name: "", domain: "", loginUrl: "" });
      setSaved("Portal added.");
      await load();
    }
    setSavingId(null);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
        Portal credentials are encrypted at rest and used only inside the browser automation session. Passwords are write-only.
      </p>

      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-2"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}
      {saved && (
        <p className="text-xs font-mono border-l-2 pl-3 py-2"
          style={{ color: "var(--positive)", borderColor: "var(--positive)", background: "var(--positive-bg)" }}>
          {saved}
        </p>
      )}

      <div className="space-y-4">
        {portals.map((portal) => {
          const edit = edits[portal.id] ?? { username: "", password: "", loginUrl: "", showPassword: false };
          const saving = savingId === portal.id;
          const testing = testingId === portal.id;
          return (
            <div key={portal.id} style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: 20,
              boxShadow: "var(--shadow-sm)",
            }}>
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p style={{ fontSize: 15, fontWeight: 700, color: "var(--fg)" }}>{portal.name}</p>
                    {portal.isCustom && (
                      <span style={{ fontSize: 11, color: "var(--accent)", background: "var(--accent-light)", borderRadius: 5, padding: "2px 7px", fontWeight: 600 }}>
                        Custom
                      </span>
                    )}
                  </div>
                  <p className="font-mono" style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                    {portal.domainPatterns.join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-2" style={{ color: statusColor(portal.connection?.status) }}>
                  <ShieldCheck size={14} />
                  <span className="font-mono" style={{ fontSize: 12 }}>{statusLabel(portal.connection?.status)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                    Username / Email
                  </label>
                  <input
                    className={inputClass}
                    style={inputStyle}
                    value={edit.username}
                    onChange={(e) => updateEdit(portal.id, { username: e.target.value })}
                    onFocus={focusIn}
                    onBlur={focusOut}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                    Password {portal.connection?.hasPassword && <span style={{ textTransform: "none" }}>(leave blank to keep)</span>}
                  </label>
                  <div className="relative">
                    <input
                      type={edit.showPassword ? "text" : "password"}
                      className={`${inputClass} pr-10`}
                      style={inputStyle}
                      value={edit.password}
                      onChange={(e) => updateEdit(portal.id, { password: e.target.value })}
                      onFocus={focusIn}
                      onBlur={focusOut}
                      placeholder={portal.connection?.hasPassword ? "Saved password" : "Password"}
                    />
                    <button
                      type="button"
                      onClick={() => updateEdit(portal.id, { showPassword: !edit.showPassword })}
                      className="absolute right-3 top-1/2 -translate-y-1/2"
                      style={{ color: "var(--muted)" }}
                    >
                      {edit.showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                    Login URL
                  </label>
                  <input
                    className={inputClass}
                    style={inputStyle}
                    value={edit.loginUrl}
                    onChange={(e) => updateEdit(portal.id, { loginUrl: e.target.value })}
                    onFocus={focusIn}
                    onBlur={focusOut}
                    placeholder={`https://${portal.domainPatterns[0]}/login`}
                  />
                </div>
              </div>

              {portal.connection?.lastError && (
                <p className="text-xs font-mono mt-3" style={{ color: "var(--negative)" }}>
                  {portal.connection.lastError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 mt-4">
                <button
                  onClick={() => saveConnection(portal)}
                  disabled={saving || testing}
                  style={{ padding: "9px 16px", borderRadius: 8, border: "none", cursor: "pointer", background: "var(--accent)", color: "var(--accent-fg)", fontSize: 13, fontWeight: 600 }}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
                <button
                  onClick={() => testConnection(portal)}
                  disabled={saving || testing || !portal.connection?.hasPassword}
                  style={{ padding: "9px 16px", borderRadius: 8, border: "1px solid var(--border)", cursor: portal.connection?.hasPassword ? "pointer" : "not-allowed", background: "transparent", color: "var(--muted)", fontSize: 13, fontWeight: 600 }}
                >
                  {testing ? "Testing..." : "Test connection"}
                </button>
                <button
                  onClick={() => disconnect(portal)}
                  disabled={saving || testing || !portal.connection?.hasPassword}
                  className="flex items-center gap-2"
                  style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid var(--border)", cursor: "pointer", background: "transparent", color: "var(--negative)", fontSize: 13, fontWeight: 600 }}
                >
                  <Trash2 size={14} /> Disconnect
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
        boxShadow: "var(--shadow-sm)",
      }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Add custom portal
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            className={inputClass}
            style={inputStyle}
            value={newPortal.name}
            onChange={(e) => setNewPortal((current) => ({ ...current, name: e.target.value }))}
            onFocus={focusIn}
            onBlur={focusOut}
            placeholder="Portal name"
          />
          <input
            className={inputClass}
            style={inputStyle}
            value={newPortal.domain}
            onChange={(e) => setNewPortal((current) => ({ ...current, domain: e.target.value }))}
            onFocus={focusIn}
            onBlur={focusOut}
            placeholder="jobs.example.com"
          />
          <input
            className={inputClass}
            style={inputStyle}
            value={newPortal.loginUrl}
            onChange={(e) => setNewPortal((current) => ({ ...current, loginUrl: e.target.value }))}
            onFocus={focusIn}
            onBlur={focusOut}
            placeholder="Optional login URL"
          />
        </div>
        <button
          onClick={addPortal}
          disabled={savingId === "new"}
          className="flex items-center gap-2 mt-4"
          style={{ padding: "9px 16px", borderRadius: 8, border: "none", cursor: "pointer", background: "var(--cta)", color: "var(--cta-fg)", fontSize: 13, fontWeight: 600 }}
        >
          <Plus size={14} /> {savingId === "new" ? "Adding..." : "Add portal"}
        </button>
      </div>
    </div>
  );
}

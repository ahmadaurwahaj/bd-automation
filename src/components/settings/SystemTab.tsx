"use client";

export function SystemTab() {
  return (
    <div className="space-y-6 max-w-2xl">
      {/* About */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>About</p>
        <div className="space-y-2 text-sm" style={{ color: "var(--muted)" }}>
          <p>
            <strong style={{ color: "var(--fg)" }}>Dossier</strong> is an AI-powered job application system. It tailors your CV for each job and automates form submission.
          </p>
          <p>
            Your data (CV, job applications, profile) is stored locally and in your database. Nothing is transmitted to third parties.
          </p>
        </div>
      </div>

      {/* Data */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>Data storage</p>
        <div className="space-y-2 text-sm font-mono" style={{ color: "var(--muted)" }}>
          <p>CV exports are saved to <code className="text-xs px-1 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}>data/users/&#123;userId&#125;/output/</code></p>
          <p>Base CV is stored in <code className="text-xs px-1 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}>data/users/&#123;userId&#125;/cv-original.pdf</code></p>
          <p>All credentials are encrypted with AES-256-GCM before database storage.</p>
        </div>
      </div>
    </div>
  );
}

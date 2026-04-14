export default function BatchPage() {
  return (
    <div className="p-4 lg:p-8 max-w-4xl">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Automation
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Batch Process</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Evaluate multiple offers in parallel with concurrent Claude workers.
        </p>
      </div>

      <div className="border-2 p-8 flex flex-col items-center justify-center text-center" style={{ background: "var(--surface)", borderColor: "var(--border)", minHeight: 300 }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--accent)" }}>
          Phase 8
        </p>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Batch processing with parallel workers coming in Phase 8.
        </p>
      </div>
    </div>
  );
}

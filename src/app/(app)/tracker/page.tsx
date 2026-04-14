export default function TrackerPage() {
  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Pipeline
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Applications</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          All evaluated offers — sortable, filterable, with inline status updates.
        </p>
      </div>

      <div className="border-2 p-8 flex flex-col items-center justify-center text-center" style={{ background: "var(--surface)", borderColor: "var(--border)", minHeight: 400 }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--accent)" }}>
          Phase 6
        </p>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Sortable application tracker coming in Phase 6.
        </p>
      </div>
    </div>
  );
}

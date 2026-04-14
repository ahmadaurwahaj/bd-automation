export default function InterviewPrepPage() {
  return (
    <div className="p-4 lg:p-8 max-w-4xl">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Preparation
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Interview Prep</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Company-specific research, STAR stories, and interview intel.
        </p>
      </div>

      <div className="border-2 p-8 flex flex-col items-center justify-center text-center" style={{ background: "var(--surface)", borderColor: "var(--border)", minHeight: 300 }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--accent)" }}>
          Phase 9
        </p>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Interview prep with story bank and company intel coming in Phase 9.
        </p>
      </div>
    </div>
  );
}

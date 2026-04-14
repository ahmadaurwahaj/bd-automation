import { auth } from "@/auth";
import { countPipelineItems } from "@/lib/files";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default async function DashboardPage() {
  const session = await auth();
  const userId = session?.user?.id ?? "";
  const pipelineCount = userId ? await countPipelineItems(userId) : 0;

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Page header */}
      <div className="mb-6 lg:mb-8 pb-5 lg:pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Overview
        </p>
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          {session?.user?.email}
        </p>
      </div>

      <DashboardClient pipelineCount={pipelineCount} />
    </div>
  );
}

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { FollowUpCard } from "@/components/followups/FollowUpCard";
import { Bell, Inbox } from "lucide-react";

interface Props {
  searchParams: Promise<{ tab?: string }>;
}

export default async function FollowUpsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "pending" ? "pending" : "current";

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrowStart = new Date(todayStart.getTime() + 86_400_000);

  const where =
    tab === "pending"
      ? { userId: session.user.id, status: "PENDING" as const, dueDate: { gte: tomorrowStart } }
      : { userId: session.user.id, status: "PENDING" as const, dueDate: { lt: tomorrowStart } };

  const followUps = await prisma.followUp.findMany({
    where,
    orderBy: { dueDate: "asc" },
    include: { job: { select: { id: true, title: true, company: true } } },
  });

  // Count badges for both tabs
  const [currentCount, pendingCount] = await Promise.all([
    prisma.followUp.count({ where: { userId: session.user.id, status: "PENDING", dueDate: { lt: tomorrowStart } } }),
    prisma.followUp.count({ where: { userId: session.user.id, status: "PENDING", dueDate: { gte: tomorrowStart } } }),
  ]);

  return (
    <div className="p-4 lg:p-8 max-w-4xl">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>Dossier</p>
        <div className="flex items-end justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">Follow-ups</h1>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            {currentCount + pendingCount} pending
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b-2 mb-6" style={{ borderColor: "var(--border)" }}>
        {[
          { key: "current", label: "Current", count: currentCount, desc: "Due today or overdue" },
          { key: "pending", label: "Pending", count: pendingCount, desc: "Scheduled upcoming" },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <a
              key={t.key}
              href={`/followups?tab=${t.key}`}
              className="flex items-center gap-2 px-5 py-3 text-sm font-mono border-b-2 -mb-[2px] transition-colors"
              style={{
                borderColor: active ? "var(--accent)" : "transparent",
                color: active ? "var(--accent)" : "var(--muted)",
              }}
            >
              {t.label}
              {t.count > 0 && (
                <span
                  className="text-xs px-1.5 py-0.5 font-mono"
                  style={{
                    background: active ? "var(--accent)" : "var(--border)",
                    color: active ? "var(--accent-fg)" : "var(--fg)",
                  }}
                >
                  {t.count}
                </span>
              )}
            </a>
          );
        })}
      </div>

      {/* List */}
      {followUps.length === 0 ? (
        <div
          className="border-2 p-12 flex flex-col items-center text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          {tab === "current" ? (
            <>
              <Bell size={28} style={{ color: "var(--positive)", marginBottom: 12 }} />
              <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>All clear</p>
              <p className="text-sm" style={{ color: "var(--muted)" }}>No follow-ups due today or overdue.</p>
            </>
          ) : (
            <>
              <Inbox size={28} style={{ color: "var(--muted)", marginBottom: 12 }} />
              <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>Nothing scheduled</p>
              <p className="text-sm" style={{ color: "var(--muted)" }}>
                Schedule follow-ups from a job's detail page.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {followUps.map((f) => (
            <FollowUpCard
              key={f.id}
              id={f.id}
              jobId={f.job.id}
              jobTitle={f.job.title}
              jobCompany={f.job.company}
              contactName={f.contactName}
              contactEmail={f.contactEmail}
              contactRole={f.contactRole}
              dueDate={f.dueDate.toISOString()}
              notes={f.notes}
              attempt={f.attempt}
              isOverdue={f.dueDate < now}
            />
          ))}
        </div>
      )}
    </div>
  );
}

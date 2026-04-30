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

  const [currentCount, pendingCount] = await Promise.all([
    prisma.followUp.count({ where: { userId: session.user.id, status: "PENDING", dueDate: { lt: tomorrowStart } } }),
    prisma.followUp.count({ where: { userId: session.user.id, status: "PENDING", dueDate: { gte: tomorrowStart } } }),
  ]);

  return (
    <div className="p-4 lg:p-8 max-w-4xl">
      {/* Header */}
      <div className="mb-8 pb-6" style={{ borderBottom: "1px solid var(--border)" }}>
        <p style={{ fontSize: 12, fontWeight: 500, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
          Dossier
        </p>
        <div className="flex items-end justify-between gap-4">
          <h1
            style={{
              fontFamily: "var(--font-cormorant), Georgia, serif",
              fontSize: "clamp(26px, 4vw, 34px)",
              fontWeight: 600,
              color: "var(--fg)",
              letterSpacing: "-0.3px",
            }}
          >
            Follow-ups
          </h1>
          <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
            {currentCount + pendingCount} pending
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex mb-6" style={{ borderBottom: "1px solid var(--border)" }}>
        {[
          { key: "current", label: "Current", count: currentCount },
          { key: "pending", label: "Pending", count: pendingCount },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <a
              key={t.key}
              href={`/followups?tab=${t.key}`}
              className="flex items-center gap-2 px-5 py-3 text-sm transition-colors"
              style={{
                borderBottom: `2px solid ${active ? "var(--accent)" : "transparent"}`,
                marginBottom: -1,
                color: active ? "var(--accent)" : "var(--muted)",
                fontWeight: active ? 600 : 400,
                textDecoration: "none",
              }}
            >
              {t.label}
              {t.count > 0 && (
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: "2px 7px",
                  borderRadius: 10,
                  background: active ? "var(--accent)" : "rgba(24,20,14,0.08)",
                  color: active ? "white" : "var(--muted)",
                }}>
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
          className="flex flex-col items-center text-center"
          style={{
            background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: 12, padding: "60px 40px", boxShadow: "var(--shadow-sm)",
          }}
        >
          {tab === "current" ? (
            <>
              <div style={{
                width: 52, height: 52, borderRadius: 12,
                background: "var(--positive-bg)", display: "flex", alignItems: "center",
                justifyContent: "center", marginBottom: 16,
              }}>
                <Bell size={24} style={{ color: "var(--positive)" }} />
              </div>
              <p style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>All clear</p>
              <p style={{ fontSize: 13.5, color: "var(--muted)" }}>No follow-ups due today or overdue.</p>
            </>
          ) : (
            <>
              <div style={{
                width: 52, height: 52, borderRadius: 12,
                background: "rgba(24,20,14,0.05)", display: "flex", alignItems: "center",
                justifyContent: "center", marginBottom: 16,
              }}>
                <Inbox size={24} style={{ color: "var(--muted)" }} />
              </div>
              <p style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Nothing scheduled</p>
              <p style={{ fontSize: 13.5, color: "var(--muted)" }}>
                Schedule follow-ups from a job&apos;s detail page.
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

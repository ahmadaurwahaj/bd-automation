import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { EvaluateClient } from "@/components/evaluate/EvaluateClient";

export default async function EvaluatePage() {
  const session = await auth();

  // Check if user has an API key stored
  const user = session?.user?.id
    ? await prisma.user
        .findUnique({ where: { id: session.user.id }, select: { anthropicKeyEnc: true } })
        .catch(() => null)
    : null;

  const hasApiKey = Boolean(user?.anthropicKeyEnc);

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Page header */}
      <div className="mb-6 lg:mb-8 pb-5 lg:pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          AI Evaluation
        </p>
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">Evaluate Offer</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Paste a job URL or description — Claude scores it across 6 dimensions (A–F) and gives a go/no-go recommendation.
        </p>
      </div>

      <EvaluateClient hasApiKey={hasApiKey} />
    </div>
  );
}

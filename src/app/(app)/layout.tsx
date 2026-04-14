import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/shared/AppShell";
import { countPipelineItems } from "@/lib/files";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const userId = session.user.id;

  // Fetch profile for sidebar (best-effort — don't crash if missing)
  const profile = await prisma.profile.findUnique({ where: { userId } }).catch(() => null);

  // Count pending pipeline items (best-effort)
  const pipelineCount = await countPipelineItems(userId).catch(() => 0);

  const user = {
    email: session.user.email ?? "",
    name: profile?.fullName ?? session.user.name,
    headline: profile?.headline ?? null,
  };

  return (
    <AppShell user={user} pipelineCount={pipelineCount} userId={userId}>
      {children}
    </AppShell>
  );
}

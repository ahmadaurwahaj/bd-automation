import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { notFound, redirect } from "next/navigation";

export default async function JobDetailRedirect({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const job = await prisma.job.findUnique({
    where: { id, userId: session.user.id },
    select: { id: true },
  });

  if (!job) notFound();

  redirect(`/jobs?jobId=${job.id}`);
}

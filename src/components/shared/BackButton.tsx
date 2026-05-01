"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function BackButton({ label = "Back" }: { label?: string }) {
  const router = useRouter();

  return (
    <>
      <style>{`.job-back-link { color: var(--muted); background: transparent; border: none; padding: 0; outline: none; cursor: pointer; } .job-back-link:hover { color: var(--accent); }`}</style>
      <button
        onClick={() => router.back()}
        className="job-back-link inline-flex items-center gap-1.5 text-xs mb-6 transition-colors"
        style={{ textDecoration: "none", fontWeight: 500 }}
      >
        <ArrowLeft size={12} /> {label}
      </button>
    </>
  );
}

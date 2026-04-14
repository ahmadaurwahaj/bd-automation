"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="text-xs font-mono uppercase tracking-wider transition-colors"
      style={{ color: "var(--muted)" }}
      onMouseEnter={(e) => ((e.currentTarget).style.color = "var(--fg)")}
      onMouseLeave={(e) => ((e.currentTarget).style.color = "var(--muted)")}
    >
      Sign out
    </button>
  );
}

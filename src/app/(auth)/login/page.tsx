"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);

    if (result?.error) {
      setError("Invalid email or password");
    } else {
      router.push("/dashboard");
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "var(--bg)" }}>
      <div style={{ width: "100%", maxWidth: 380 }}>
        {/* Brand */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 40 }}>
          <svg width="32" height="32" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="6" fill="var(--accent)" />
            <path d="M7 8h8a5 5 0 0 1 0 10H7V8z" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <line x1="7" y1="14" x2="18" y2="14" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
          <span style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize: 24, fontWeight: 500, color: "var(--fg)", letterSpacing: "-0.2px" }}>
            Dossier
          </span>
        </div>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <h1 style={{
            fontFamily: "var(--font-cormorant), Georgia, serif",
            fontSize: 36, fontWeight: 400, color: "var(--fg)",
            letterSpacing: "-0.5px", lineHeight: 1.1, fontStyle: "italic",
            marginBottom: 8,
          }}>
            Welcome <span style={{ fontStyle: "normal", fontWeight: 600 }}>back.</span>
          </h1>
          <p style={{ fontSize: 13.5, color: "var(--muted)" }}>
            Your pipeline is waiting.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{
                width: "100%", border: "1px solid var(--border)", borderRadius: 8,
                padding: "10px 14px", fontSize: 14, outline: "none",
                background: "var(--surface)", color: "var(--fg)",
                transition: "border-color 0.15s", boxShadow: "var(--shadow-sm)",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: "100%", border: "1px solid var(--border)", borderRadius: 8,
                padding: "10px 14px", fontSize: 14, outline: "none",
                background: "var(--surface)", color: "var(--fg)",
                transition: "border-color 0.15s", boxShadow: "var(--shadow-sm)",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            />
          </div>

          {error && (
            <div style={{
              fontSize: 12, padding: "10px 14px", borderRadius: 8,
              background: "var(--negative-bg)", color: "var(--negative)",
              borderLeft: "3px solid var(--negative)",
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: "12px 20px", borderRadius: 8,
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              background: "var(--cta)", color: "var(--cta-fg)",
              fontSize: 14, fontWeight: 600, letterSpacing: "0.01em",
              opacity: loading ? 0.6 : 1,
              boxShadow: "0 2px 8px rgba(191,91,39,0.28)",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = "var(--cta-hover)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "var(--cta)"; }}
          >
            {loading ? "Signing in…" : "Sign in →"}
          </button>
        </form>

        <p style={{ marginTop: 28, fontSize: 13, color: "var(--muted)" }}>
          No account?{" "}
          <Link href="/signup" style={{ color: "var(--accent)", fontWeight: 600, textDecoration: "none" }}>
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

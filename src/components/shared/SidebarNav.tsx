"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LayoutDashboard, Briefcase, Bell, Settings, LogOut, X, Menu, FileText } from "lucide-react";

interface NavUser {
  email: string;
  name?: string | null;
  headline?: string | null;
}

interface SidebarNavProps {
  user: NavUser;
  onCommandPalette?: () => void;
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
}

const mainNav = [
  { label: "Dashboard",   href: "/dashboard",    icon: LayoutDashboard },
  { label: "Browse Jobs", href: "/jobs",         icon: Briefcase       },
  { label: "Applications",href: "/applications", icon: FileText        },
  { label: "Follow-ups",  href: "/followups",    icon: Bell            },
];

function DossierLogo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" style={{ flexShrink: 0 }}>
      <rect width="28" height="28" rx="6" fill="#1B4A5C" />
      <path d="M7 8h8a5 5 0 0 1 0 10H7V8z" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="7" y1="14" x2="18" y2="14" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );
}

function NavContent({
  user,
  onClose,
  isActive,
}: {
  user: NavUser;
  onClose: () => void;
  isActive: (href: string) => boolean;
}) {
  const initials = user.name
    ? user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : user.email.slice(0, 2).toUpperCase();

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "28px 16px" }}>

      {/* Wordmark */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 34 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "0 8px" }}>
          <DossierLogo />
          <span style={{
            fontFamily: "var(--font-cormorant), Georgia, serif",
            fontSize: 21, fontWeight: 500, color: "#18140E", letterSpacing: "-0.2px",
          }}>
            Dossier
          </span>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden"
          style={{ color: "#8A7D6B", background: "none", border: "none", cursor: "pointer", padding: 4 }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
        {mainNav.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onClose}
              style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "9px 12px", borderRadius: 8,
                background: active ? "#EBF3F6" : "transparent",
                color: active ? "#1B4A5C" : "#8A7D6B",
                fontSize: 13.5, fontWeight: active ? 600 : 400,
                textDecoration: "none", transition: "all 0.15s",
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  e.currentTarget.style.background = "#EBF3F6";
                  e.currentTarget.style.color = "#1B4A5C";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = "#8A7D6B";
                }
              }}
            >
              <Icon size={16} style={{ flexShrink: 0 }} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <button
        onClick={async () => { onClose(); window.location.href = "/settings"; }}
        style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "9px 12px", borderRadius: 8, marginBottom: 8,
          background: "transparent", color: "#8A7D6B",
          fontSize: 13.5, fontWeight: 400,
          border: "none", cursor: "pointer", textAlign: "left", width: "100%",
          transition: "all 0.15s",
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "#EBF3F6"; e.currentTarget.style.color = "#1B4A5C"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#8A7D6B"; }}
      >
        <Settings size={16} style={{ flexShrink: 0 }} />
        Settings
      </button>

      {/* User card */}
      <div style={{
        padding: "12px", borderRadius: 10,
        background: "rgba(24,20,14,0.06)",
        border: "1px solid rgba(24,20,14,0.08)",
        display: "flex", alignItems: "center", gap: 10,
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: "50%", flexShrink: 0,
          background: "#1B4A5C", display: "flex", alignItems: "center",
          justifyContent: "center", color: "white",
          fontSize: 11.5, fontWeight: 600, letterSpacing: "0.02em",
        }}>
          {initials}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#18140E", lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {user.name ?? user.email}
          </div>
          {user.headline && (
            <div style={{ fontSize: 11, color: "#8A7D6B", marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {user.headline}
            </div>
          )}
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          style={{ color: "#8A7D6B", flexShrink: 0, background: "none", border: "none", cursor: "pointer", padding: 4 }}
          title="Sign out"
        >
          <LogOut size={14} />
        </button>
      </div>
    </div>
  );
}

export function SidebarNav({ user, open, onClose, onOpen }: SidebarNavProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside
        className="hidden lg:flex flex-shrink-0 flex-col h-screen"
        style={{ width: 224, background: "#FEFCF8", borderRight: "1px solid rgba(24,20,14,0.08)" }}
      >
        <NavContent user={user} onClose={() => {}} isActive={isActive} />
      </aside>

      {/* ── Mobile top bar ── */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center gap-3 px-4"
        style={{ background: "#FEFCF8", borderBottom: "1px solid rgba(24,20,14,0.08)", height: 52 }}
      >
        <button onClick={onOpen} style={{ color: "#18140E", background: "none", border: "none", cursor: "pointer" }}>
          <Menu size={20} />
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <DossierLogo />
          <span style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize: 18, fontWeight: 500, color: "#18140E" }}>
            Dossier
          </span>
        </div>
      </div>

      {/* ── Mobile backdrop ── */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40"
          style={{ background: "rgba(24,20,14,0.4)" }}
          onClick={onClose}
        />
      )}

      {/* ── Mobile drawer ── */}
      <aside
        className="lg:hidden fixed top-0 left-0 bottom-0 z-50 flex flex-col"
        style={{
          width: 264,
          background: "#FEFCF8",
          borderRight: "1px solid rgba(24,20,14,0.08)",
          transform: open ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.2s ease",
        }}
      >
        <NavContent user={user} onClose={onClose} isActive={isActive} />
      </aside>
    </>
  );
}

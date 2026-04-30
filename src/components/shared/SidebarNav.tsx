"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Briefcase,
  Bell,
  Settings,
  LogOut,
  X,
  Menu,
  Search,
} from "lucide-react";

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
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Jobs", href: "/jobs", icon: Briefcase },
  { label: "Follow-ups", href: "/followups", icon: Bell },
];

function NavContent({
  user,
  onCommandPalette,
  onClose,
  isActive,
}: {
  user: NavUser;
  onCommandPalette?: () => void;
  onClose: () => void;
  isActive: (href: string) => boolean;
}) {
  return (
    <>
      {/* Brand + user */}
      <div className="px-5 py-5 border-b-2 flex items-start justify-between" style={{ borderColor: "var(--border)" }}>
        <div className="min-w-0">
          <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--accent)" }}>
            Dossier
          </p>
          <p className="text-sm font-semibold truncate" style={{ color: "var(--fg)" }}>
            {user.name ?? user.email}
          </p>
          {user.headline && (
            <p className="text-xs truncate mt-0.5" style={{ color: "var(--muted)" }}>
              {user.headline}
            </p>
          )}
        </div>
        {/* Close button — only visible on mobile */}
        <button
          onClick={onClose}
          className="lg:hidden p-1 mt-0.5 flex-shrink-0"
          style={{ color: "var(--muted)" }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Search / Cmd+K trigger */}
      <button
        onClick={() => { onClose(); onCommandPalette?.(); }}
        className="mx-3 mt-3 px-3 py-2 border-2 flex items-center gap-2 transition-all border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]"
      >
        <Search size={13} style={{ color: "var(--muted)", flexShrink: 0 }} />
        <span className="flex-1 text-left text-xs font-mono" style={{ color: "var(--muted)" }}>
          Search...
        </span>
        <kbd
          className="text-xs font-mono px-1.5 py-0.5 border leading-none"
          style={{ borderColor: "var(--border)", color: "var(--muted)", background: "var(--bg-2)" }}
        >
          ⌘K
        </kbd>
      </button>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
        {mainNav.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-2 px-2 py-2 text-sm border-l-2 transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--fg)]"
                  : "border-transparent bg-transparent text-[var(--muted)] hover:border-[var(--accent)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
              }`}
              style={{ fontWeight: active ? 600 : 400 }}
            >
              <Icon size={14} style={{ flexShrink: 0 }} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 py-4 border-t-2 space-y-0.5" style={{ borderColor: "var(--border)" }}>
        <Link
          href="/settings"
          onClick={onClose}
          className={`flex items-center gap-2 px-2 py-2 text-sm border-l-2 transition-colors ${
            isActive("/settings")
              ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--fg)]"
              : "border-transparent bg-transparent text-[var(--muted)] hover:border-[var(--accent)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          }`}
        >
          <Settings size={14} />
          Settings
        </Link>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full flex items-center gap-2 px-2 py-2 text-sm border-l-2 border-transparent transition-colors text-[var(--muted)] hover:border-[var(--negative)] hover:text-[var(--negative)]"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </>
  );
}

export function SidebarNav({ user, onCommandPalette, open, onClose, onOpen }: SidebarNavProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  return (
    <>
      {/* ── Desktop sidebar (always visible on lg+) ── */}
      <aside
        className="hidden lg:flex w-56 flex-shrink-0 flex-col border-r-2 h-screen"
        style={{ background: "var(--bg-2)", borderColor: "var(--border)" }}
      >
        <NavContent
          user={user}

          onCommandPalette={onCommandPalette}
          onClose={() => {}}
          isActive={isActive}
        />
      </aside>

      {/* ── Mobile top bar ── */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center gap-3 px-4 border-b-2"
        style={{ background: "var(--bg-2)", borderColor: "var(--border)", height: 52 }}
      >
        <button onClick={onOpen} style={{ color: "var(--fg)" }}>
          <Menu size={20} />
        </button>
        <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--accent)" }}>
          Dossier
        </p>
        <div className="flex-1" />
        <button
          onClick={onCommandPalette}
          className="flex items-center gap-1.5 text-xs font-mono px-2 py-1.5 border-2 transition-colors border-[var(--border)] text-[var(--muted)] bg-[var(--surface)] hover:border-[var(--accent)] hover:text-[var(--fg)]"
        >
          <Search size={13} />
          <span>⌘K</span>
        </button>
      </div>

      {/* ── Mobile drawer backdrop ── */}
      <div
        className="lg:hidden fixed inset-0 z-40"
        style={{ background: "rgba(5,42,30,0.4)", display: open ? "block" : "none" }}
        onClick={onClose}
      />

      {/* ── Mobile drawer ── */}
      <aside
        className="lg:hidden fixed top-0 left-0 bottom-0 z-50 flex flex-col border-r-2 w-64"
        style={{
          background: "var(--bg-2)",
          borderColor: "var(--border)",
          transform: open ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.2s ease",
        }}
      >
        <NavContent
          user={user}

          onCommandPalette={onCommandPalette}
          onClose={onClose}
          isActive={isActive}
        />
      </aside>
    </>
  );
}

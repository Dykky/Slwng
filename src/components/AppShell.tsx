"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Role } from "@prisma/client";

export interface NavUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Beranda" },
  { href: "/members", label: "Anggota", shortLabel: "Anggota" },
  { href: "/activities", label: "Kegiatan & Presensi", shortLabel: "Kegiatan" },
  { href: "/attendance-recap", label: "Rekap Kehadiran", shortLabel: "Rekap" },
  { href: "/finance", label: "Kas & Pengeluaran", shortLabel: "Kas" },
  { href: "/users", label: "Kelola Admin", shortLabel: "Admin", ownerOnly: true },
];

export default function AppShell({
  user,
  organizationName,
  children,
}: {
  user: NavUser;
  organizationName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.ownerOnly || user.role === "OWNER"
  );

  // 4 menu utama di bottom nav mobile + tombol "Menu" untuk menu lain & profil
  const mobilePrimary = visibleItems.slice(0, 4);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-background text-foreground">
      {/* Sidebar Desktop (lg+) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface">
        <div className="px-5 py-5 border-b border-border">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Internal Pengelola
          </p>
          <p className="mt-1 text-base font-bold text-foreground leading-snug">
            {organizationName}
          </p>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center min-h-[44px] rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand text-white"
                    : "text-foreground hover:bg-stone-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-foreground truncate">
              {user.name}
            </p>
            <p className="text-xs text-muted truncate">{user.email}</p>
            <span className="mt-1.5 inline-block rounded-md border border-border bg-stone-100 px-2 py-0.5 text-xs font-semibold text-foreground">
              {user.role === "OWNER" ? "Owner" : "Admin"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-stone-100 transition-colors cursor-pointer"
          >
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </aside>

      {/* Top Header Mobile (< lg) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface px-4 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground truncate">
            {organizationName}
          </p>
          <p className="text-xs text-muted truncate">
            {user.name} ({user.role === "OWNER" ? "Owner" : "Admin"})
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
          className="min-h-[44px] min-w-[44px] rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-foreground hover:bg-stone-100 cursor-pointer"
        >
          {mobileMenuOpen ? "Tutup" : "Menu"}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden fixed inset-x-0 top-[61px] bottom-[68px] z-40 overflow-y-auto border-b border-border bg-surface p-4"
        >
          <nav aria-label="Navigasi lengkap" className="space-y-1.5">
            {visibleItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center min-h-[44px] rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-brand text-white"
                      : "text-foreground hover:bg-stone-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-border pt-4">
            <p className="text-sm font-semibold text-foreground">{user.name}</p>
            <p className="text-xs text-muted mb-3">{user.email}</p>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full min-h-[44px] rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-900 cursor-pointer"
            >
              {loggingOut ? "Keluar..." : "Keluar dari Akun"}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>

      {/* Bottom Navigation Mobile (< lg) */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface px-2 py-1.5 flex items-center justify-around gap-1"
      >
        {mobilePrimary.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex-1 flex items-center justify-center min-h-[44px] rounded-lg px-2 text-xs font-semibold text-center transition-colors ${
                active
                  ? "bg-brand text-white"
                  : "text-foreground hover:bg-stone-100"
              }`}
            >
              {item.shortLabel}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

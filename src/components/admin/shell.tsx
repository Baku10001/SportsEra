"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ScrollText,
  Settings,
  ShieldCheck,
  Swords,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";

import { logoutAction } from "@/actions/auth";
import { BrandLockup, BrandMark } from "@/components/brand";
import { ButtonLink } from "@/components/ui/button";
import { ROLE_LABELS, ROLES } from "@/lib/constants";
import type { NavIcon, NavItem } from "@/lib/navigation";
import { cn, initials } from "@/lib/utils";

const icons: Record<NavIcon, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  events: Trophy,
  students: GraduationCap,
  teams: Users,
  registrations: ClipboardList,
  imports: Upload,
  schedule: CalendarDays,
  matches: Swords,
  reports: BarChart3,
  notifications: Bell,
  audit: ScrollText,
  users: ShieldCheck,
  settings: Settings,
};

const sectionLabels: Record<string, string> = {
  dashboard: "Overview",
  events: "Events",
  students: "Students",
  teams: "Teams",
  registrations: "Registrations",
  imports: "Data imports",
  schedule: "Schedule control",
  matches: "Matches & scoring",
  reports: "Reports",
  notifications: "Notifications",
  audit: "Audit log",
  users: "Staff & users",
  settings: "Settings",
};

export type AdminShellUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export function AdminShell({
  user,
  groups,
  notificationCount,
  children,
}: {
  user: AdminShellUser;
  groups: Array<{ label: string; items: NavItem[] }>;
  notificationCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const current =
    [...groups.flatMap((group) => group.items)]
      .sort((a, b) => b.href.length - a.href.length)
      .find((item) =>
        item.exact ? pathname === item.href : pathname.startsWith(item.href)
      ) ?? groups[0]?.items[0];

  const isAdmin =
    user.role === ROLES.SUPER_ADMIN ||
    user.role === ROLES.ORGANIZER ||
    user.role === ROLES.COORDINATOR;

  return (
    <div className="min-h-dvh bg-[#f3f3f6]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col bg-ink text-white lg:flex">
        <SidebarContent
          user={user}
          groups={groups}
          pathname={pathname}
          notificationCount={notificationCount}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[288px] max-w-[85vw] flex-col bg-ink text-white shadow-2xl">
            <SidebarContent
              user={user}
              groups={groups}
              pathname={pathname}
              notificationCount={notificationCount}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-ink/8 bg-white/90 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open admin menu"
                className="flex size-9 items-center justify-center rounded-lg border border-ink/10 text-ink transition hover:bg-paper lg:hidden"
              >
                <Menu className="size-4" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <span className="hidden font-bold text-muted sm:inline">
                  Control room
                </span>
                <ChevronRight className="hidden size-3 text-muted/50 sm:inline" />
                <span className="truncate font-extrabold text-ink">
                  {current ? sectionLabels[current.icon] ?? current.label : "Dashboard"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {isAdmin && (
                <ButtonLink href="/admin/events/new" size="sm" className="hidden sm:inline-flex">
                  <Plus className="size-3.5" /> New event
                </ButtonLink>
              )}
              <Link
                href="/admin/notifications"
                aria-label={`Notifications${notificationCount ? `, ${notificationCount} unread` : ""}`}
                className="relative flex size-9 items-center justify-center rounded-full border border-ink/10 text-ink/60 transition hover:border-ink/25 hover:text-ink"
              >
                <Bell className="size-4" />
                {notificationCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-red text-[0.5rem] font-extrabold text-white">
                    {notificationCount > 9 ? "9+" : notificationCount}
                  </span>
                )}
              </Link>
              <Link
                href="/"
                className="hidden h-9 items-center gap-1.5 rounded-full border border-ink/10 px-3.5 text-[0.62rem] font-extrabold uppercase tracking-[0.1em] text-ink/60 transition hover:border-ink/25 hover:text-ink sm:inline-flex"
              >
                View site <ExternalLink className="size-3" />
              </Link>
              <div className="ml-1 hidden items-center gap-2.5 border-l border-ink/10 pl-3 sm:flex">
                <span className="flex size-8 items-center justify-center rounded-full bg-purple/10 text-[0.6rem] font-extrabold text-purple">
                  {initials(user.name)}
                </span>
                <div className="hidden xl:block">
                  <p className="max-w-[140px] truncate text-[0.68rem] font-extrabold leading-tight text-ink">
                    {user.name}
                  </p>
                  <p className="text-[0.55rem] font-bold uppercase tracking-[0.1em] text-muted">
                    {ROLE_LABELS[user.role] ?? user.role}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent({
  user,
  groups,
  pathname,
  notificationCount,
  onNavigate,
}: {
  user: AdminShellUser;
  groups: Array<{ label: string; items: NavItem[] }>;
  pathname: string;
  notificationCount: number;
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <Link href="/admin" onClick={onNavigate} aria-label="ASTRA Arena admin home">
          <BrandLockup tone="light" compact />
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="flex size-8 items-center justify-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="mx-3 mt-3 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-green opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-green" />
          </span>
          <span className="text-[0.55rem] font-extrabold uppercase tracking-[0.16em] text-white/50">
            ASTRA CUP 2026
          </span>
        </div>
        <span className="font-mono text-[0.5rem] font-bold uppercase tracking-[0.1em] text-white/25">
          Live ops
        </span>
      </div>

      <nav className="thin-scrollbar flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-2 px-3 text-[0.5rem] font-extrabold uppercase tracking-[0.2em] text-white/25">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = icons[item.icon];
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const badge =
                  item.icon === "notifications" && notificationCount > 0
                    ? notificationCount
                    : null;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.72rem] font-bold transition",
                      active
                        ? "bg-white/[0.09] text-white"
                        : "text-white/45 hover:bg-white/[0.05] hover:text-white/85"
                    )}
                  >
                    {active && (
                      <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-purple-hi" />
                    )}
                    <Icon
                      className={cn(
                        "size-4 shrink-0 transition",
                        active ? "text-purple-hi" : "text-white/30 group-hover:text-white/60"
                      )}
                    />
                    <span className="flex-1">{item.label}</span>
                    {badge ? (
                      <span className="flex min-w-[18px] items-center justify-center rounded-full bg-red px-1.5 py-0.5 text-[0.5rem] font-extrabold text-white">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : (
                      active && <span className="size-1 rounded-full bg-purple-hi" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.04] px-3 py-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-purple text-[0.6rem] font-extrabold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.68rem] font-extrabold text-white/85">
              {user.name}
            </p>
            <p className="truncate text-[0.52rem] font-bold uppercase tracking-[0.1em] text-white/30">
              {ROLE_LABELS[user.role] ?? user.role}
            </p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="flex size-7 items-center justify-center rounded-md text-white/35 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-3.5" />
            </button>
          </form>
        </div>
        <div className="mt-2 flex items-center justify-between px-1">
          <span className="font-mono text-[0.48rem] uppercase tracking-[0.14em] text-white/20">
            Tournament OS v1.0
          </span>
          <BrandMark tone="light" className="size-3 opacity-20" />
        </div>
      </div>
    </>
  );
}

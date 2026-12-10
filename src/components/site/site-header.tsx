"use client";

import { Menu, Trophy, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
  { href: "/schedule", label: "Schedule" },
  { href: "/live", label: "Live Scores" },
  { href: "/results", label: "Results" },
  { href: "/leaderboard", label: "Leaderboard" },
];

type HeaderUser = {
  name: string;
  role: string;
} | null;

export function SiteHeader({ user }: { user: HeaderUser }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  const isHome = pathname === "/";
  const solid = !isHome || scrolled || open;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        solid
          ? "border-b border-white/10 bg-ink/92 text-white backdrop-blur-xl"
          : "bg-transparent text-white"
      }`}
    >
      <div className="container-wide flex h-[76px] items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3" aria-label="ASTRA Arena home">
          <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-bright to-competition shadow-lg shadow-brand/30">
            <Trophy className="size-5 text-white" strokeWidth={2.2} />
          </span>
          <span className="leading-none">
            <span className="display block text-[22px] tracking-[0.02em] text-white">
              ASTRA
            </span>
            <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.32em] text-white/55">
              Arena
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-4 py-2 text-[12px] font-bold uppercase tracking-[0.08em] transition-colors ${
                  active
                    ? "bg-white/12 text-white"
                    : "text-white/68 hover:bg-white/8 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <Link href="/admin" className="btn btn-light btn-sm">
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-[12px] font-bold uppercase tracking-[0.08em] text-white/70 transition-colors hover:text-white"
              >
                Sign in
              </Link>
              <Link href="/events" className="btn btn-primary btn-sm">
                Explore Events
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid size-10 place-items-center rounded-lg border border-white/20 text-white lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-ink/96 px-5 pb-6 pt-3 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-bold uppercase tracking-[0.08em] text-white/75 hover:bg-white/8 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 flex gap-3 border-t border-white/10 pt-4">
              {user ? (
                <Link href="/admin" className="btn btn-light btn-sm flex-1" onClick={() => setOpen(false)}>
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link href="/login" className="btn btn-outline btn-sm flex-1" onClick={() => setOpen(false)}>
                    Sign in
                  </Link>
                  <Link href="/events" className="btn btn-primary btn-sm flex-1" onClick={() => setOpen(false)}>
                    Explore
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

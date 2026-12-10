"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, Radio, X } from "lucide-react";

import { BrandLockup } from "@/components/brand";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
  { href: "/schedule", label: "Schedule" },
  { href: "/live", label: "Live scores" },
  { href: "/results", label: "Results" },
  { href: "/leaderboard", label: "Leaderboard" },
];

export function PublicNavbar({
  user,
}: {
  user: { name: string; role: string } | null;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-500",
          scrolled || open
            ? "border-b border-white/10 bg-ink/85 backdrop-blur-xl"
            : "bg-gradient-to-b from-ink/55 to-transparent"
        )}
      >
        <div className="container-wide flex h-[76px] items-center justify-between gap-6">
          <Link href="/" aria-label="ASTRA ARENA home" className="focus-ring rounded-md">
            <BrandLockup compact />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 xl:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative rounded-full px-3.5 py-2 text-[0.72rem] font-bold uppercase tracking-[0.1em] transition",
                  isActive(link.href)
                    ? "text-white"
                    : "text-white/55 hover:text-white"
                )}
              >
                {link.href === "/live" && (
                  <span className="mr-1.5 inline-block size-1.5 animate-pulse-live rounded-full bg-red align-middle" />
                )}
                {link.label}
                {isActive(link.href) && (
                  <motion.span
                    layoutId="public-nav-active"
                    className="absolute inset-x-3 -bottom-0.5 h-px bg-purple-hi"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 xl:flex">
            {user ? (
              <ButtonLink href="/admin" size="sm" variant="light" className="gap-1.5">
                Control room <ArrowUpRight className="size-3.5" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/login" size="sm" variant="light">
                Sign in
              </ButtonLink>
            )}
            <ButtonLink href="/events" size="sm" className="bg-purple hover:bg-purple-hi">
              Explore events
            </ButtonLink>
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex size-10 items-center justify-center rounded-full border border-white/15 text-white xl:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-ink pt-[76px] text-white xl:hidden"
          >
            <div className="container-wide flex h-[calc(100dvh-76px)] flex-col justify-between overflow-y-auto py-8">
              <nav className="flex flex-col" aria-label="Mobile navigation">
                {links.map((link, index) => (
                  <motion.div
                    key={link.href}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + index * 0.04 }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-baseline justify-between border-b border-white/10 py-4",
                        isActive(link.href) ? "text-white" : "text-white/55"
                      )}
                    >
                      <span className="display text-4xl">{link.label}</span>
                      <span className="numeric text-[0.6rem] text-white/30">
                        0{index + 1}
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </nav>

              <div className="mt-8 space-y-3">
                <div className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-white/40">
                  <Radio className="size-3.5 text-red" /> 1 live match · updated in real time
                </div>
                <ButtonLink href="/events" size="lg" className="w-full" onClick={() => setOpen(false)}>
                  Explore the arena
                </ButtonLink>
                <ButtonLink
                  href={user ? "/admin" : "/login"}
                  size="lg"
                  variant="light"
                  className="w-full"
                  onClick={() => setOpen(false)}
                >
                  {user ? "Open control room" : "Staff sign in"}
                </ButtonLink>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

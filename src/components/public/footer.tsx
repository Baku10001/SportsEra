import Link from "next/link";
import { ArrowUpRight, Instagram, Mail, MapPin, Youtube } from "lucide-react";

import { BrandLockup } from "@/components/brand";

const columns = [
  {
    title: "Championship",
    links: [
      { label: "All events", href: "/events" },
      { label: "Live scores", href: "/live" },
      { label: "Full schedule", href: "/schedule" },
      { label: "Results", href: "/results" },
      { label: "Leaderboard", href: "/leaderboard" },
    ],
  },
  {
    title: "Competition",
    links: [
      { label: "Outdoor sports", href: "/events?category=SPORT" },
      { label: "Indoor sports", href: "/events?category=SPORT&sport=Badminton" },
      { label: "Esports", href: "/events?category=ESPORTS" },
      { label: "Open registrations", href: "/events?registration=open" },
      { label: "Register a team", href: "/events?type=TEAM" },
    ],
  },
  {
    title: "Control room",
    links: [
      { label: "Staff sign in", href: "/login" },
      { label: "Organizer dashboard", href: "/admin" },
      { label: "Scorekeeper desk", href: "/admin/matches" },
      { label: "Reports", href: "/admin/reports" },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-white">
      <div className="absolute inset-0 line-grid opacity-30" />
      <div className="absolute -left-40 top-0 size-[32rem] rounded-full bg-purple/15 blur-[100px]" />
      <div className="container-wide relative z-10">
        <div className="grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.3fr_repeat(3,0.7fr)]">
          <div>
            <BrandLockup />
            <p className="mt-6 max-w-xs text-sm leading-relaxed text-white/50">
              The annual inter-college sports and esports championship. Built
              for the competitors, the crowd, and every impossible finish.
            </p>
            <div className="mt-6 flex items-center gap-2">
              <a
                href="mailto:arena@astra.edu"
                aria-label="Email ASTRA ARENA"
                className="flex size-9 items-center justify-center rounded-full border border-white/12 text-white/60 transition hover:border-purple-hi hover:text-white"
              >
                <Mail className="size-4" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex size-9 items-center justify-center rounded-full border border-white/12 text-white/60 transition hover:border-purple-hi hover:text-white"
              >
                <Instagram className="size-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube"
                className="flex size-9 items-center justify-center rounded-full border border-white/12 text-white/60 transition hover:border-purple-hi hover:text-white"
              >
                <Youtube className="size-4" />
              </a>
            </div>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <p className="eyebrow text-[0.58rem] text-white/35">{column.title}</p>
              <ul className="mt-5 space-y-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-sm text-white/55 transition hover:text-white"
                    >
                      {link.label}
                      <ArrowUpRight className="size-3 opacity-0 transition group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="grid gap-6 border-t border-white/10 py-7 text-[0.65rem] text-white/35 md:grid-cols-[1fr_auto] md:items-center">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3" /> North Campus, Astra Institute
            </span>
            <span>arena@astra.edu</span>
            <span>+91 80 4400 2026</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 md:justify-end">
            <span>© 2026 ASTRA ARENA</span>
            <span>All competition data is officially managed.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

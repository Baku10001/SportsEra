import { Instagram, Trophy, Youtube } from "lucide-react";
import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/events", label: "Events" },
  { href: "/schedule", label: "Schedule" },
  { href: "/live", label: "Live Scores" },
  { href: "/results", label: "Results" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/login", label: "Staff Sign In" },
];

export function SiteFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="container-site grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-brand-bright to-competition">
              <Trophy className="size-5" />
            </span>
            <div>
              <p className="display text-2xl leading-none">ASTRA ARENA</p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.28em] text-white/45">
                Sports &amp; Esports Championship
              </p>
            </div>
          </div>
          <p className="mt-6 max-w-sm text-sm leading-6 text-white/55">
            The official tournament platform for the inter-college sports and
            esports championship. Built for athletes, organizers, and the crowd
            that never sits down.
          </p>
          <div className="mt-6 flex gap-3">
            {[Instagram, Youtube].map((Icon, index) => (
              <span
                key={index}
                className="grid size-9 place-items-center rounded-full border border-white/15 text-white/60"
              >
                <Icon className="size-4" />
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
            Tournament
          </p>
          <ul className="mt-5 space-y-3 text-sm text-white/65">
            {FOOTER_LINKS.slice(0, 5).map((link) => (
              <li key={link.href}>
                <Link className="link-underline transition-colors hover:text-white" href={link.href}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
            Contact
          </p>
          <ul className="mt-5 space-y-3 text-sm text-white/65">
            <li>Sports Complex, Block A</li>
            <li>ASTRA University Campus</li>
            <li>arena@astra.edu</li>
            <li>+91 98765 43210</li>
            <li className="pt-2">
              <Link href="/login" className="text-white/45 hover:text-white">
                Staff &amp; organizer sign in
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-site flex flex-col gap-3 py-6 text-[11px] uppercase tracking-[0.12em] text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ASTRA Arena. All rights reserved.</p>
          <p className="font-mono">Game on. Play fair. Make history.</p>
        </div>
      </div>
    </footer>
  );
}

import { ArrowLeft, ShieldCheck, Trophy } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "admin@astra.arena" },
  { role: "Organizer", email: "organizer@astra.arena" },
  { role: "Coordinator", email: "coordinator@astra.arena" },
  { role: "Scorekeeper", email: "scorekeeper@astra.arena" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getSession();
  if (session) redirect("/admin");

  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") ? params.next : "/admin";

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: "url(/images/hero/championship.jpg)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#16052b]/95 via-ink/85 to-ink" />
        <div className="absolute inset-0 line-grid opacity-25" />

        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-purple-hi to-purple">
              <Trophy className="size-5" />
            </span>
            <span>
              <span className="display block text-2xl leading-none">ASTRA</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/45">
                Arena
              </span>
            </span>
          </Link>
        </div>

        <div className="relative max-w-lg">
          <p className="eyebrow text-white/50">Command centre</p>
          <h1 className="display mt-5 text-[clamp(56px,6.5vw,96px)]">
            RUN THE
            <br />
            CHAMPIONSHIP.
          </h1>
          <p className="mt-6 text-sm leading-7 text-white/55">
            One dashboard for events, student data, teams, fixtures, scheduling
            conflicts, live scores and results. Built for the people who make
            the tournament happen.
          </p>
          <div className="mt-8 flex flex-wrap gap-4 text-[11px] text-white/45">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-green" /> Server-enforced roles
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-green" /> Conflict-aware scheduling
            </span>
          </div>
        </div>

        <p className="relative font-mono text-[9px] uppercase tracking-[0.18em] text-white/30">
          ASTRA Arena · Tournament Operations System
        </p>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-3.5" /> Back to public site
          </Link>

          <div className="mt-10">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-purple">
              Staff access
            </p>
            <h2 className="display mt-3 text-[clamp(40px,5vw,60px)]">WELCOME BACK.</h2>
            <p className="mt-3 text-sm leading-6 text-ink/50">
              Sign in with your organizer account to manage the championship.
            </p>
          </div>

          <div className="mt-8">
            <LoginForm next={next} />
          </div>

          <div className="mt-8 rounded-xl border border-ink/10 bg-paper p-4">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
              Staff accounts are created from the deployment seed configuration.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => (
                <div key={account.email} className="rounded-lg bg-white px-3 py-2">
                  <p className="text-[11px] font-bold text-ink">{account.role}</p>
                  <p className="font-mono text-[9px] text-muted">{account.email}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-8 text-center text-[11px] text-muted">
            Trouble signing in? Contact the tournament office at arena@astra.edu
          </p>
        </div>
      </div>
    </div>
  );
}

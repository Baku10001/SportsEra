import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, Radio, Trophy } from "lucide-react";

import { LiveMatchCard } from "@/components/public/live-match-card";
import { MatchSideNames } from "@/components/public/schedule-row";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { getSportMeta } from "@/lib/constants";
import { formatDateShort, formatTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { dayKey, roundName } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Live Center",
  description:
    "Follow every ASTRA CUP match in real time. Live scores, upcoming fixtures and confirmed results, updated as the arena moves.",
};

export const dynamic = "force-dynamic";

const matchInclude = {
  event: { select: { name: true, slug: true, sport: true, category: true } },
  venue: { select: { name: true } },
  participants: {
    include: {
      team: { select: { id: true, name: true, logoUrl: true } },
      student: { select: { id: true, fullName: true } },
    },
  },
} as const;

export default async function LivePage() {
  const now = new Date();
  const today = dayKey(now);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);

  const [live, upcoming, recent, liveEvents] = await Promise.all([
    prisma.match.findMany({
      where: { status: "LIVE" },
      include: matchInclude,
      orderBy: { scheduledAt: "asc" },
    }),
    prisma.match.findMany({
      where: {
        status: "SCHEDULED",
        scheduledAt: { gte: now },
        event: { status: { in: ["PUBLISHED", "ONGOING"] } },
      },
      include: matchInclude,
      orderBy: { scheduledAt: "asc" },
      take: 10,
    }),
    prisma.match.findMany({
      where: {
        status: "COMPLETED",
        completedAt: { gte: new Date(now.getTime() - 1000 * 60 * 60 * 48) },
      },
      include: matchInclude,
      orderBy: { completedAt: "desc" },
      take: 12,
    }),
    prisma.event.findMany({
      where: { status: "ONGOING" },
      select: {
        id: true,
        name: true,
        slug: true,
        sport: true,
        _count: {
          select: {
            matches: { where: { status: { in: ["LIVE", "SCHEDULED"] } } },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const todayMatches = [...live, ...upcoming, ...recent].filter(
    (match) => match.scheduledAt && dayKey(match.scheduledAt) === today
  );

  const maxRoundByEvent = new Map<string, number>();
  for (const match of [...live, ...upcoming, ...recent]) {
    maxRoundByEvent.set(
      match.event.slug,
      Math.max(maxRoundByEvent.get(match.event.slug) ?? 1, match.round)
    );
  }
  const upcomingByEvent = new Map<
    string,
    { event: (typeof upcoming)[number]["event"]; matches: typeof upcoming }
  >();
  for (const match of upcoming) {
    const existing = upcomingByEvent.get(match.event.slug);
    if (existing) {
      existing.matches.push(match);
    } else {
      upcomingByEvent.set(match.event.slug, {
        event: match.event,
        matches: [match],
      });
    }
  }

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink pb-12 pt-[76px] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,#3b0a17_0%,transparent_50%),radial-gradient(circle_at_85%_30%,#251046_0%,transparent_45%)]" />
        <div className="absolute inset-0 line-grid opacity-30" />
        <div className="container-wide relative z-10 pt-10 md:pt-14">
          <div className="flex flex-wrap items-center gap-3 text-[0.6rem] font-extrabold uppercase tracking-[0.2em] text-white/40">
            <span className="inline-flex items-center gap-2 rounded-full border border-red/30 bg-red/10 px-3 py-1.5 text-red">
              <span className="size-1.5 animate-pulse-live rounded-full bg-red" />
              Live center
            </span>
            <span>{formatDateShort(now)}</span>
            <span>·</span>
            <span>{formatTime(now)}</span>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <h1 className="display text-[clamp(4rem,11vw,9.5rem)]">
                Every point.
                <br />
                <span className="text-red">As it lands.</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/50">
                Scores stream straight from the scorekeeper&apos;s desk. This page
                refreshes automatically — no reload needed. Confirmed results are
                final and audit-logged.
              </p>
            </div>
            <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
              {[
                { value: live.length, label: "Live now", tone: "text-red" },
                { value: upcoming.length, label: "Up next", tone: "text-white" },
                { value: todayMatches.length, label: "Today", tone: "text-purple-hi" },
              ].map((stat) => (
                <div key={stat.label} className="px-4 first:pl-1 last:pr-1">
                  <p className={`numeric text-2xl font-bold ${stat.tone}`}>
                    {stat.value}
                  </p>
                  <p className="mt-1 text-[0.52rem] font-extrabold uppercase tracking-[0.16em] text-white/35">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#141419] pb-16 text-white md:pb-24">
        <div className="absolute inset-0 line-grid opacity-20" />
        <div className="container-wide relative z-10 space-y-14">
          <div>
            <div className="mb-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Radio className="size-4 text-red" />
                <h2 className="text-sm font-extrabold uppercase tracking-[0.16em]">
                  Live right now
                </h2>
              </div>
              <Badge tone="red" dot>
                {live.length} {live.length === 1 ? "match" : "matches"}
              </Badge>
            </div>
            {live.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {live.map((match) => (
                  <LiveMatchCard key={match.id} match={match} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center">
                <Radio className="mx-auto size-6 text-white/25" />
                <p className="mt-3 text-sm font-extrabold text-white">The arena is between matches.</p>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-white/40">
                  No score is being kept right now. The next fixtures are listed
                  below, and this page will refresh the instant one goes live.
                </p>
              </div>
            )}
          </div>

          {liveEvents.length > 0 && (
            <div>
              <div className="mb-5 flex items-center gap-3">
                <Trophy className="size-4 text-orange" />
                <h2 className="text-sm font-extrabold uppercase tracking-[0.16em]">
                  Championships in progress
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {liveEvents.map((event) => {
                  const sport = getSportMeta(event.sport);
                  return (
                    <Link
                      key={event.id}
                      href={`/events/${event.slug}?tab=fixtures`}
                      className="group rounded-xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-white/25 hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="size-2 rounded-full"
                          style={{ background: sport.accent }}
                        />
                        <ArrowUpRight className="size-3.5 text-white/25 transition group-hover:text-white" />
                      </div>
                      <p className="mt-4 text-sm font-extrabold leading-tight">
                        {event.name}
                      </p>
                      <p className="mt-1 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-white/35">
                        {event._count.matches} fixtures left
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid gap-10 xl:grid-cols-[1.4fr_0.6fr]">
            <div>
              <div className="mb-5 flex items-center gap-3">
                <CalendarClock className="size-4 text-purple-hi" />
                <h2 className="text-sm font-extrabold uppercase tracking-[0.16em]">
                  Up next
                </h2>
              </div>
              {upcomingByEvent.size > 0 ? (
                <div className="space-y-4">
                  {Array.from(upcomingByEvent.values()).map(({ event, matches }) => {
                    const sport = getSportMeta(event.sport);
                    return (
                      <div
                        key={event.slug}
                        className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"
                      >
                        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ background: sport.accent }}
                            />
                            <span className="text-[0.6rem] font-extrabold uppercase tracking-[0.14em] text-white/55">
                              {event.name}
                            </span>
                          </div>
                          <Link
                            href={`/events/${event.slug}?tab=fixtures`}
                            className="text-[0.55rem] font-extrabold uppercase tracking-[0.12em] text-purple-hi hover:underline"
                          >
                            Full draw
                          </Link>
                        </div>
                        {matches.map((match) => (
                          <Link
                            key={match.id}
                            href={`/events/${event.slug}?tab=fixtures#match-${match.id}`}
                            className="flex items-center justify-between gap-4 border-b border-white/[0.06] px-4 py-3 transition last:border-0 hover:bg-white/[0.04]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-white/80">
                                <MatchSideNames match={match} />
                              </p>
                              <p className="mt-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-white/30">
                                {roundName(
                                  maxRoundByEvent.get(event.slug) ?? 1,
                                  match.round
                                )}{" "}
                                · {match.venue?.name ?? "Venue TBD"}
                              </p>
                            </div>
                            <span className="numeric shrink-0 text-[0.65rem] font-bold text-white/50">
                              {match.scheduledAt
                                ? `${formatDateShort(match.scheduledAt)} · ${formatTime(match.scheduledAt)}`
                                : "TBD"}
                            </span>
                          </Link>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  title="No upcoming fixtures published"
                  description="The schedule desk is preparing the next round. Check back shortly."
                  className="border-white/10 bg-white/[0.03] text-white"
                />
              )}
            </div>

            <div>
              <div className="mb-5 flex items-center gap-3">
                <Trophy className="size-4 text-green" />
                <h2 className="text-sm font-extrabold uppercase tracking-[0.16em]">
                  Recent results
                </h2>
              </div>
              {recent.length > 0 ? (
                <div className="space-y-2">
                  {recent.map((match) => {
                    const sport = getSportMeta(match.event.sport);
                    const home = match.participants.find((p) => p.side === "HOME");
                    const away = match.participants.find((p) => p.side === "AWAY");
                    return (
                      <Link
                        key={match.id}
                        href={`/events/${match.event.slug}?tab=results`}
                        className="block rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-3 transition hover:border-white/25"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex min-w-0 items-center gap-2 text-[0.55rem] font-extrabold uppercase tracking-[0.1em] text-white/35">
                            <span
                              className="size-1.5 shrink-0 rounded-full"
                              style={{ background: sport.accent }}
                            />
                            <span className="truncate">{match.event.name}</span>
                          </span>
                          <span className="numeric shrink-0 text-[0.55rem] text-white/25">
                            {match.completedAt ? formatDateShort(match.completedAt) : ""}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-3">
                          <span className="truncate text-xs font-bold text-white/70">
                            <MatchSideNames match={match} />
                          </span>
                          <span className="numeric shrink-0 text-sm font-bold">
                            {match.homeScore ?? "–"} : {match.awayScore ?? "–"}
                          </span>
                        </div>
                        <p className="mt-1 text-[0.52rem] font-semibold uppercase tracking-[0.1em] text-green">
                          Final · {match.winnerSide === "HOME"
                            ? home?.team?.name ?? home?.student?.fullName ?? "Winner"
                            : away?.team?.name ?? away?.student?.fullName ?? "Winner"}{" "}
                          won
                        </p>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  title="No recent results"
                  description="Confirmed results from the last 48 hours will appear here."
                  className="border-white/10 bg-white/[0.03] text-white"
                  compact
                />
              )}
              <ButtonLink href="/results" size="sm" variant="light" className="mt-4 w-full">
                All results
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

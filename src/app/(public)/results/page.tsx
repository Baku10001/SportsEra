import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Crown, Medal, Trophy } from "lucide-react";

import { PageMasthead } from "@/components/public/page-masthead";
import { WinnersGrid } from "@/components/public/winners-grid";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { getSportMeta } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getCompletedEventWinners, getEventStandings } from "@/lib/stats";
import { cn, roundName } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Results",
  description:
    "Official ASTRA CUP results. Every confirmed final score, championship winner and runner-up across sports and esports.",
};

export const dynamic = "force-dynamic";

type ResultsSearch = { sport?: string; event?: string };

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<ResultsSearch>;
}) {
  const params = await searchParams;

  const [winners, completedEvents, eventOptions, sports, recentResults] =
    await Promise.all([
      getCompletedEventWinners(24),
      prisma.event.findMany({
        where: {
          status: "COMPLETED",
          ...(params.sport ? { sport: params.sport } : {}),
          ...(params.event ? { id: params.event } : {}),
        },
        include: {
          matches: {
            where: { status: "COMPLETED", winnerSide: { not: null } },
            orderBy: [{ round: "desc" }, { matchNumber: "desc" }],
            include: {
              venue: { select: { name: true } },
              participants: {
                include: {
                  team: { select: { name: true } },
                  student: { select: { fullName: true } },
                },
              },
            },
          },
        },
        orderBy: { endDate: "desc" },
      }),
      prisma.event.findMany({
        where: { status: "COMPLETED" },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.event.findMany({
        where: { status: "COMPLETED" },
        select: { sport: true },
        distinct: ["sport"],
        orderBy: { sport: "asc" },
      }),
      prisma.match.findMany({
        where: { status: "COMPLETED", winnerSide: { not: null } },
        include: {
          event: { select: { name: true, slug: true, sport: true, format: true } },
          participants: {
            include: {
              team: { select: { name: true } },
              student: { select: { fullName: true } },
            },
          },
        },
        orderBy: { completedAt: "desc" },
        take: 24,
      }),
    ]);

  const filteredWinners = winners.filter((winner) => {
    const event = completedEvents.find((item) => item.slug === winner.eventSlug);
    if (!event) {
      if (!params.sport && !params.event) return true;
      return false;
    }
    return true;
  });

  const standingsByEvent = new Map<
    string,
    Awaited<ReturnType<typeof getEventStandings>>
  >();
  await Promise.all(
    completedEvents
      .filter((event) => event.format === "ROUND_ROBIN")
      .map(async (event) => {
        standingsByEvent.set(event.id, await getEventStandings(event.id));
      })
  );

  const medals = ["#F4B740", "#B9BEC9", "#B07A4D"];

  return (
    <>
      <PageMasthead
        index="ARENA / 04"
        eyebrow="Official results"
        title={
          <>
            The record
            <br />
            <span className="text-orange">book.</span>
          </>
        }
        copy="Confirmed finals. Verified scores. Champions crowned. Every result on this page was submitted by an authorized scorekeeper and locked into the tournament audit trail."
        image="/images/hero/outdoor.jpg"
        accent="#F47727"
        aside={
          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
            {[
              { value: winners.length, label: "Champions" },
              { value: completedEvents.length, label: "Events done" },
              { value: recentResults.length, label: "Finals logged" },
            ].map((stat) => (
              <div key={stat.label} className="px-4 first:pl-1 last:pr-1">
                <p className="numeric text-2xl font-bold">{stat.value}</p>
                <p className="mt-1 text-[0.52rem] font-extrabold uppercase tracking-[0.16em] text-white/35">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        }
      />

      <section className="bg-paper">
        <div className="container-wide py-10 md:py-14">
          <form
            action="/results"
            className="flex flex-wrap items-end gap-3 rounded-2xl border border-ink/8 bg-white p-4"
          >
            <label className="block min-w-[180px]">
              <span className="mb-1.5 block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-ink/55">
                Sport
              </span>
              <select
                name="sport"
                defaultValue={params.sport ?? ""}
                className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
              >
                <option value="">All sports</option>
                {sports.map((item) => (
                  <option key={item.sport} value={item.sport}>
                    {item.sport}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-[220px] flex-1">
              <span className="mb-1.5 block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-ink/55">
                Event
              </span>
              <select
                name="event"
                defaultValue={params.event ?? ""}
                className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
              >
                <option value="">All completed events</option>
                {eventOptions.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-xs font-extrabold text-white transition hover:bg-charcoal"
            >
              Filter results
            </button>
            {(params.sport || params.event) && (
              <Link
                href="/results"
                className="inline-flex h-10 items-center rounded-full border border-ink/12 px-4 text-[0.65rem] font-bold text-muted transition hover:border-ink/30 hover:text-ink"
              >
                Reset
              </Link>
            )}
          </form>

          <div className="mt-10">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow text-[0.56rem] text-orange">
                  <span className="h-px w-6 bg-orange" /> Champions
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  Crowned at ASTRA CUP 2026
                </h2>
              </div>
              <Badge tone="orange">
                <Trophy className="size-3" /> {filteredWinners.length} titles decided
              </Badge>
            </div>
            <WinnersGrid winners={filteredWinners} />
          </div>

          <div className="mt-14 space-y-6">
            <div>
              <p className="eyebrow text-[0.56rem] text-muted">
                <span className="h-px w-6 bg-purple" /> Event scorebooks
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                Every confirmed final
              </h2>
            </div>

            {completedEvents.length > 0 ? (
              completedEvents.map((event) => {
                const meta = getSportMeta(event.sport);
                const standings = standingsByEvent.get(event.id) ?? [];
                const maxRound = event.matches.length
                  ? Math.max(...event.matches.map((match) => match.round))
                  : 1;
                return (
                  <div
                    key={event.id}
                    className="overflow-hidden rounded-[18px] border border-ink/8 bg-white"
                  >
                    <div
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                      style={{ background: `${meta.accent}0d` }}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex size-9 items-center justify-center rounded-full text-white"
                          style={{ background: meta.accent }}
                        >
                          <Trophy className="size-4" />
                        </span>
                        <div>
                          <Link
                            href={`/events/${event.slug}?tab=results`}
                            className="text-sm font-extrabold text-ink hover:underline"
                          >
                            {event.name}
                          </Link>
                          <p className="text-[0.58rem] font-bold uppercase tracking-[0.12em] text-muted">
                            {event.sport} ·{" "}
                            {event.format === "SINGLE_ELIMINATION"
                              ? "Single elimination"
                              : "Round robin"}{" "}
                            · ended {formatDate(event.endDate)}
                          </p>
                        </div>
                      </div>
                      <Link
                        href={`/events/${event.slug}?tab=results`}
                        className="inline-flex items-center gap-1 text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-purple hover:underline"
                      >
                        Full scorebook <ArrowUpRight className="size-3" />
                      </Link>
                    </div>

                    {event.format === "ROUND_ROBIN" && standings.length > 0 ? (
                      <div className="grid gap-px bg-ink/5 sm:grid-cols-3">
                        {standings.slice(0, 3).map((row, index) => (
                          <div key={row.key} className="bg-white p-5">
                            <div className="flex items-center justify-between">
                              <span
                                className="flex size-8 items-center justify-center rounded-lg text-[0.6rem] font-extrabold text-white"
                                style={{ background: medals[index] ?? "#92929B" }}
                              >
                                {index + 1}
                              </span>
                              <span className="numeric text-[0.6rem] text-muted">
                                {row.points} pts
                              </span>
                            </div>
                            <p className="mt-3 text-sm font-extrabold text-ink">{row.name}</p>
                            <p className="mt-1 text-[0.58rem] font-bold uppercase tracking-[0.1em] text-muted">
                              {row.wins}W · {row.losses}L · {row.played} played
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : event.matches.length > 0 ? (
                      <div>
                        {event.matches.slice(0, 4).map((match) => {
                          const home = match.participants.find((p) => p.side === "HOME");
                          const away = match.participants.find((p) => p.side === "AWAY");
                          const homeName =
                            home?.team?.name ?? home?.student?.fullName ?? "TBD";
                          const awayName =
                            away?.team?.name ?? away?.student?.fullName ?? "TBD";
                          const homeWon = match.winnerSide === "HOME";
                          return (
                            <div
                              key={match.id}
                              className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/6 px-5 py-3 last:border-0"
                            >
                              <div className="flex items-center gap-3">
                                <span className="numeric w-16 shrink-0 text-[0.55rem] font-bold uppercase tracking-[0.08em] text-muted">
                                  {roundName(maxRound, match.round)}
                                </span>
                                <div className="flex items-center gap-2">
                                  {homeWon && <Crown className="size-3 text-orange" />}
                                  <span
                                    className={cn(
                                      "text-xs font-bold",
                                      homeWon ? "text-ink" : "text-ink/50"
                                    )}
                                  >
                                    {homeName}
                                  </span>
                                  <span className="numeric text-sm font-bold text-ink">
                                    {match.homeScore ?? "–"}–{match.awayScore ?? "–"}
                                  </span>
                                  <span
                                    className={cn(
                                      "text-xs font-bold",
                                      !homeWon ? "text-ink" : "text-ink/50"
                                    )}
                                  >
                                    {awayName}
                                  </span>
                                  {!homeWon && <Crown className="size-3 text-orange" />}
                                </div>
                              </div>
                              <span className="text-[0.55rem] font-semibold text-muted">
                                {match.completedAt
                                  ? formatDateTime(match.completedAt)
                                  : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="px-5 py-6 text-xs text-muted">
                        Final scores for this event are being compiled.
                      </p>
                    )}
                  </div>
                );
              })
            ) : (
              <EmptyState
                title="No completed events match that filter"
                description="Results appear here the moment an event closes and its final is confirmed. Try another sport or clear the event filter."
                action={
                  <ButtonLink href="/results" size="sm">
                    Show all results
                  </ButtonLink>
                }
              />
            )}
          </div>

          {recentResults.length > 0 && (
            <div className="mt-14">
              <div className="mb-5 flex items-center gap-3">
                <Medal className="size-4 text-purple" />
                <h2 className="text-sm font-extrabold uppercase tracking-[0.14em] text-ink">
                  Latest confirmed scores
                </h2>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {recentResults.map((match) => {
                  const meta = getSportMeta(match.event.sport);
                  const home = match.participants.find((p) => p.side === "HOME");
                  const away = match.participants.find((p) => p.side === "AWAY");
                  const homeName = home?.team?.name ?? home?.student?.fullName ?? "TBD";
                  const awayName = away?.team?.name ?? away?.student?.fullName ?? "TBD";
                  const homeWon = match.winnerSide === "HOME";
                  return (
                    <Link
                      key={match.id}
                      href={`/events/${match.event.slug}?tab=results`}
                      className="group rounded-xl border border-ink/8 bg-white p-4 transition hover:border-ink/20"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-2 text-[0.55rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                          <span
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ background: meta.accent }}
                          />
                          <span className="truncate">{match.event.name}</span>
                        </span>
                        <Badge tone="green">Final</Badge>
                      </div>
                      <div className="mt-3 space-y-1.5">
                        {[
                          { name: homeName, score: match.homeScore, won: homeWon },
                          { name: awayName, score: match.awayScore, won: !homeWon },
                        ].map((side) => (
                          <div key={side.name} className="flex items-center justify-between gap-3">
                            <span
                              className={cn(
                                "truncate text-xs font-bold",
                                side.won ? "text-ink" : "text-ink/45"
                              )}
                            >
                              {side.name}
                            </span>
                            <span
                              className={cn(
                                "numeric text-sm font-bold",
                                side.won ? "text-ink" : "text-ink/35"
                              )}
                            >
                              {side.score ?? "–"}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="mt-2.5 text-[0.52rem] font-semibold text-muted">
                        {match.completedAt ? formatDate(match.completedAt) : ""}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

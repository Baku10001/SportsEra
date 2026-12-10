import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Flame, Medal, Target, TrendingUp, Trophy } from "lucide-react";

import { LeaderboardTable } from "@/components/public/leaderboard-table";
import { PageMasthead } from "@/components/public/page-masthead";
import { EmptyState } from "@/components/ui/surface";
import { prisma } from "@/lib/prisma";
import { getLeaderboard } from "@/lib/stats";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Leaderboard",
  description:
    "The ASTRA CUP championship points table. Every win, loss and point across all sports and esports events.",
};

export const dynamic = "force-dynamic";

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const params = await searchParams;

  const [rows, allRows, events] = await Promise.all([
    getLeaderboard({ limit: params.event ? 500 : 100, eventId: params.event }),
    getLeaderboard({ limit: 500 }),
    prisma.event.findMany({
      where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
      select: { id: true, name: true, sport: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const completedCount = await prisma.match.count({
    where: { status: "COMPLETED", winnerSide: { not: null } },
  });
  const totalWins = allRows.reduce((sum, row) => sum + row.wins, 0);
  const topRow = allRows[0];
  const selectedEvent = events.find((event) => event.id === params.event);

  return (
    <>
      <PageMasthead
        index="ARENA / 05"
        eyebrow="Championship leaderboard"
        title={
          <>
            The race
            <br />
            <span className="text-orange">for glory.</span>
          </>
        }
        copy={
          selectedEvent
            ? `Showing the ${selectedEvent.name} points race. Three points for a win. Tiebreaks are applied by wins, then losses.`
            : "Every confirmed match moves the table. Three points for a win, tiebroken by wins and losses. Filter by event to see each race up close."
        }
        image="/images/hero/indoor.jpg"
        accent="#F47727"
        aside={
          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
            {[
              { value: rows.length, label: "Contenders" },
              { value: totalWins, label: "Wins logged" },
              { value: completedCount, label: "Matches scored" },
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

      <section className="relative overflow-hidden bg-purple text-white">
        <div className="absolute inset-0 line-grid opacity-35" />
        <div className="absolute -right-32 top-0 size-[30rem] rounded-full bg-purple-hi/30 blur-[110px]" />
        <div className="container-wide relative z-10 py-10 md:py-14">
          {rows.length === 0 ? (
            <EmptyState
              title="The table is empty — for now."
              description="Standings appear once the first results are confirmed. Every match played adds points to this page automatically."
              className="border-white/15 bg-white/[0.04] text-white"
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                {rows.slice(0, 3).map((row, index) => (
                  <div
                    key={row.key}
                    className={cn(
                      "relative overflow-hidden rounded-[18px] border p-5",
                      index === 0
                        ? "border-orange/50 bg-orange/15 md:order-2"
                        : "border-white/15 bg-white/[0.05]",
                      index === 1 && "md:order-1",
                      index === 2 && "md:order-3"
                    )}
                  >
                    {index === 0 && (
                      <div className="absolute -right-10 -top-10 size-36 rounded-full bg-orange/25 blur-2xl" />
                    )}
                    <div className="relative">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "flex size-9 items-center justify-center rounded-full",
                            index === 0
                              ? "bg-orange text-white"
                              : "bg-white/10 text-white/60"
                          )}
                        >
                          {index === 0 ? (
                            <Crown className="size-4" />
                          ) : (
                            <Medal className="size-4" />
                          )}
                        </span>
                        <span className="numeric text-[0.62rem] text-white/30">
                          #{index + 1}
                        </span>
                      </div>
                      <p className="mt-6 text-lg font-extrabold leading-tight">
                        {row.name}
                      </p>
                      <p className="mt-1 truncate text-[0.58rem] font-bold uppercase tracking-[0.1em] text-white/35">
                        {row.eventNames.join(" · ") || "Championship"}
                      </p>
                      <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-4">
                        <div className="flex gap-5">
                          <div>
                            <p className="numeric text-xl font-bold">{row.wins}</p>
                            <p className="text-[0.5rem] font-extrabold uppercase tracking-[0.14em] text-white/30">
                              Wins
                            </p>
                          </div>
                          <div>
                            <p className="numeric text-xl font-bold">{row.losses}</p>
                            <p className="text-[0.5rem] font-extrabold uppercase tracking-[0.14em] text-white/30">
                              Losses
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="numeric text-3xl font-bold text-orange">
                            {row.points}
                          </p>
                          <p className="text-[0.5rem] font-extrabold uppercase tracking-[0.14em] text-white/30">
                            Points
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: Trophy,
                    label: "Leader",
                    value: topRow?.name ?? "—",
                    detail: `${topRow?.points ?? 0} championship points`,
                  },
                  {
                    icon: Flame,
                    label: "Best win rate",
                    value:
                      [...rows].sort(
                        (a, b) =>
                          b.wins / Math.max(1, b.played) - a.wins / Math.max(1, a.played)
                      )[0]?.name ?? "—",
                    detail: `${
                      Math.round(
                        (([...rows].sort(
                          (a, b) =>
                            b.wins / Math.max(1, b.played) -
                            a.wins / Math.max(1, a.played)
                        )[0]?.wins ?? 0) /
                          Math.max(
                            1,
                            [...rows].sort(
                              (a, b) =>
                                b.wins / Math.max(1, b.played) -
                                a.wins / Math.max(1, a.played)
                            )[0]?.played ?? 1
                          )) *
                          100
                      )
                    }% of matches won`,
                  },
                  {
                    icon: TrendingUp,
                    label: "Total wins",
                    value: String(totalWins),
                    detail: `${completedCount} completed matches`,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5"
                  >
                    <span className="flex size-9 items-center justify-center rounded-full bg-white/10 text-orange">
                      <item.icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.14em] text-white/35">
                        {item.label}
                      </p>
                      <p className="truncate text-xs font-extrabold">{item.value}</p>
                      <p className="truncate text-[0.55rem] text-white/35">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-[18px] bg-white p-1.5">
                <LeaderboardTable
                  rows={rows}
                  events={events}
                  selectedEvent={params.event}
                />
              </div>
            </>
          )}

          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[16px] border border-white/10 bg-white/[0.04] px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Target className="size-4 text-orange" />
              <p className="text-xs leading-relaxed text-white/50">
                Points are calculated from confirmed match winners only. Corrected
                results are re-scored automatically.
              </p>
            </div>
            <Link
              href="/results"
              className="inline-flex items-center gap-1 text-[0.62rem] font-extrabold uppercase tracking-[0.13em] text-white/70 hover:text-white"
            >
              See confirmed results <Trophy className="size-3" />
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-paper">
        <div className="container-wide py-10 md:py-14">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Trophy,
                title: "3 points per win",
                copy: "Every confirmed victory adds three points. Losses add none, but head-to-head tiebreaks still matter.",
              },
              {
                icon: Medal,
                title: "Tiebreak order",
                copy: "Points first, then total wins, then fewest losses. Still tied? The event organiser decides by rulebook.",
              },
              {
                icon: Crown,
                title: "One champion campus",
                copy: "The highest cumulative points across all events earns the ASTRA CUP overall champion title.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-[16px] border border-ink/8 bg-white p-5"
              >
                <item.icon className="size-5 text-purple" />
                <h2 className="mt-4 text-sm font-extrabold text-ink">{item.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-muted">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

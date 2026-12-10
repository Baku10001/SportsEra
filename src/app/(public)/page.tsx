import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, Radio, Trophy } from "lucide-react";

import { EventCard } from "@/components/public/event-card";
import { Hero, type HeroSpotlight } from "@/components/public/hero";
import { LeaderboardTable } from "@/components/public/leaderboard-table";
import { LiveMatchCard } from "@/components/public/live-match-card";
import { ScheduleRow } from "@/components/public/schedule-row";
import { SectionHeading } from "@/components/public/section-heading";
import { StatBand } from "@/components/public/stat-band";
import { UpcomingFilters } from "@/components/public/upcoming-filters";
import { WinnersGrid } from "@/components/public/winners-grid";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { getSportMeta } from "@/lib/constants";
import { formatDateShort, formatTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  getCompletedEventWinners,
  getLeaderboard,
} from "@/lib/stats";

export const metadata: Metadata = {
  title: "Game On. | Inter-College Sports & Esports Championship",
};

export const dynamic = "force-dynamic";

const PUBLIC_STATUSES = ["PUBLISHED", "ONGOING", "COMPLETED"] as const;

const publicMatchInclude = {
  event: { select: { name: true, slug: true, sport: true, category: true } },
  venue: { select: { name: true } },
  participants: {
    include: {
      team: { select: { id: true, name: true, logoUrl: true } },
      student: { select: { id: true, fullName: true } },
    },
  },
} as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string; venue?: string; event?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();

  const publicEventWhere = {
    status: { in: [...PUBLIC_STATUSES] },
  };

  const [
    events,
    liveMatches,
    leaderboardRows,
    winners,
    eventsWithMatches,
    registrationRows,
    teamCount,
    completedMatches,
    remainingMatches,
    studentCount,
    allVenues,
  ] = await Promise.all([
    prisma.event.findMany({
      where: publicEventWhere,
      include: {
        venue: { select: { name: true } },
        _count: { select: { teams: true, registrations: true } },
      },
      orderBy: [{ featured: "desc" }, { startDate: "asc" }],
    }),
    prisma.match.findMany({
      where: { status: "LIVE", event: publicEventWhere },
      include: publicMatchInclude,
      orderBy: { scheduledAt: "asc" },
      take: 6,
    }),
    getLeaderboard({ limit: 8, eventId: params.event }),
    getCompletedEventWinners(3),
    prisma.event.findMany({
      where: { ...publicEventWhere, matches: { some: {} } },
      select: { id: true, name: true, sport: true },
      orderBy: { name: "asc" },
    }),
    prisma.registration.findMany({
      where: {
        status: "CONFIRMED",
        event: { status: { in: [...PUBLIC_STATUSES] } },
      },
      select: { studentId: true, teamId: true },
    }),
    prisma.team.count({
      where: {
        status: { in: ["CONFIRMED", "REGISTERED"] },
        event: { status: { in: [...PUBLIC_STATUSES] } },
      },
    }),
    prisma.match.count({
      where: { status: "COMPLETED", event: publicEventWhere },
    }),
    prisma.match.count({
      where: {
        status: { in: ["SCHEDULED", "LIVE"] },
        event: publicEventWhere,
      },
    }),
    prisma.student.count({ where: { active: true } }),
    prisma.venue.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
  ]);

  const teamRegistrationIds = registrationRows
    .filter((registration) => registration.teamId)
    .map((registration) => registration.teamId as string);

  const teamMembers = teamRegistrationIds.length
    ? await prisma.teamMember.findMany({
        where: { teamId: { in: teamRegistrationIds } },
        select: { teamId: true, studentId: true },
      })
    : [];

  const participantIds = new Set<string>();
  for (const row of registrationRows) {
    if (row.studentId) participantIds.add(row.studentId);
    if (row.teamId) {
      for (const member of teamMembers.filter((item) => item.teamId === row.teamId)) {
        participantIds.add(member.studentId);
      }
    }
  }

  const featuredEvents = events.slice(0, 7);

  // Query upcoming matches separately so optional filters stay composable.
  const upcomingMatches = await prisma.match.findMany({
    where: {
      status: "SCHEDULED",
      scheduledAt: { gte: now },
      ...(params.venue ? { venue: { name: params.venue } } : {}),
      event: {
        status: { in: ["PUBLISHED", "ONGOING"] },
        schedulePublishedAt: { not: null },
        ...(params.sport ? { sport: params.sport } : {}),
      },
    },
    include: publicMatchInclude,
    orderBy: { scheduledAt: "asc" },
    take: 6,
  });

  const nextMatches = liveMatches.length
    ? []
    : await prisma.match.findMany({
        where: {
          status: "SCHEDULED",
          scheduledAt: { gte: now },
          event: { status: { in: ["PUBLISHED", "ONGOING"] } },
        },
        include: publicMatchInclude,
        orderBy: { scheduledAt: "asc" },
        take: 3,
      });

  const displayLive = liveMatches.length > 0 ? liveMatches : nextMatches;
  const championName = winners[0]?.winner;
  const spotlightEvent = events[0];

  const maxEndDate = events.reduce<Date | null>((max, event) => {
    if (!max || event.endDate > max) return event.endDate;
    return max;
  }, null);

  const spotlight: HeroSpotlight | undefined = spotlightEvent
    ? {
        eyebrow: spotlightEvent.status === "ONGOING" ? "Spotlight event" : "Next big stage",
        title: spotlightEvent.name,
        meta: `${formatDateShort(spotlightEvent.startDate).toUpperCase()} · ${
          spotlightEvent.venue?.name?.toUpperCase() ?? "CAMPUS ARENA"
        }`,
        entryCount:
          spotlightEvent.participantType === "TEAM"
            ? spotlightEvent._count.teams
            : spotlightEvent._count.registrations,
        format:
          spotlightEvent.format === "SINGLE_ELIMINATION" ? "KNOCKOUT" : "LEAGUE",
        accent: getSportMeta(spotlightEvent.sport).accent,
        href: `/events/${spotlightEvent.slug}`,
      }
    : undefined;

  const sports = Array.from(new Set(events.map((event) => event.sport))).sort();
  const venues = allVenues.map((venue) => venue.name);

  const stats = [
    {
      label: "Total participants",
      value: participantIds.size,
      detail: `${studentCount} registered students on campus`,
      accent: "#C4A4FF",
    },
    {
      label: "Registered teams",
      value: teamCount,
      detail: "Rosters locked across team events",
      accent: "#FFB27A",
    },
    {
      label: "Championship events",
      value: events.length,
      detail: "Sports and esports combined",
      accent: "#5EE3A1",
    },
    {
      label: "Matches played",
      value: completedMatches,
      detail: "Confirmed final results",
      accent: "#FFFFFF",
    },
    {
      label: "Matches remaining",
      value: remainingMatches,
      detail: "Scheduled or currently live",
      accent: "#FF8DA4",
    },
    {
      label: "Champions crowned",
      value: winners.length,
      detail: "Titles decided so far",
      accent: "#F8DE96",
    },
  ];

  return (
    <>
      <Hero
        eventsCount={events.length}
        athletesCount={participantIds.size || studentCount}
        countdownTo={maxEndDate?.toISOString()}
        championName={championName}
        spotlight={spotlight}
      />

      {/* ---------------------------------------------------------- featured */}
      <section id="featured" className="relative overflow-hidden bg-paper">
        <div className="absolute inset-0 line-grid-dark opacity-60" />
        <div className="container-wide relative section-pad">
          <SectionHeading
            index="01"
            eyebrow="Featured events"
            title={
              <>
                The arena
                <br />
                <span className="text-purple">is yours.</span>
              </>
            }
            copy="From the turf to the server. Pick a stage, learn the rules, and put your name in the bracket. Every event is officially sanctioned and live-scored."
            action={{ href: "/events", label: "Explore all events" }}
          />

          <div className="mt-10 grid gap-4 md:grid-cols-12">
            {featuredEvents[0] && (
              <EventCard
                event={featuredEvents[0]}
                variant="hero"
                className="h-[460px] md:col-span-7 md:h-[540px]"
                priority
              />
            )}
            {featuredEvents[1] && (
              <EventCard
                event={featuredEvents[1]}
                variant="tall"
                className="h-[420px] md:col-span-5 md:h-[540px]"
              />
            )}
            {featuredEvents.slice(2, 5).map((event) => (
              <EventCard
                key={event.id}
                event={event}
                className="h-[310px] md:col-span-4"
              />
            ))}
            {featuredEvents[5] && (
              <EventCard
                event={featuredEvents[5]}
                variant="wide"
                className="h-[290px] md:col-span-5"
              />
            )}
            {featuredEvents[6] && (
              <EventCard
                event={featuredEvents[6]}
                variant="wide"
                className="h-[290px] md:col-span-7"
              />
            )}
          </div>

          <div className="mt-8 flex flex-col gap-4 border-t border-ink/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-xs leading-relaxed text-muted">
              Not sure where you fit? Explore every sport, esport, venue and open
              registration in one searchable place.
            </p>
            <Link
              href="/events?registration=open"
              className="group inline-flex items-center gap-2 self-start text-[0.65rem] font-extrabold uppercase tracking-[0.15em] text-purple sm:self-auto"
            >
              Browse open registrations
              <ArrowRight className="size-3.5 transition group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- editorial */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="absolute inset-0 line-grid opacity-25" />
        <div className="absolute -left-32 bottom-0 size-[30rem] rounded-full bg-purple/20 blur-[100px]" />
        <div className="container-wide relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <p className="eyebrow text-[0.58rem] text-white/40">
              <span className="h-px w-7 bg-orange" /> The championship
            </p>
            <h2 className="display mt-5 text-[clamp(3.6rem,8vw,8rem)]">
              Not just
              <br />
              <span className="text-outline text-white/70">a game.</span>
            </h2>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-white/55">
              It is the 90th minute. The tiebreak at 10–10. The last round before
              the servers reset. ASTRA CUP brings every corner of campus into one
              bracket — and gives every athlete a stage worth showing up for.
            </p>
            <div className="mt-8 grid max-w-md grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-5">
              {[
                ["9", "Event finals"],
                ["5", "Venues"],
                ["1", "Champion campus"],
              ].map(([value, label]) => (
                <div key={label} className="px-4 first:pl-0">
                  <p className="numeric text-3xl font-bold">{value}</p>
                  <p className="mt-1 text-[0.55rem] font-extrabold uppercase tracking-[0.15em] text-white/35">
                    {label}
                  </p>
                </div>
              ))}
            </div>
            <ButtonLink href="/schedule" size="lg" className="mt-8">
              Plan your week
              <ArrowDownRight className="size-4" />
            </ButtonLink>
          </div>

          <div className="relative min-h-[420px]">
            <div className="absolute right-0 top-0 w-[72%] rotate-[3deg] overflow-hidden rounded-[14px] border border-white/15 p-1.5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[10px]">
                <Image
                  src="/images/events/basketball.jpg"
                  alt="Basketball dropping through a hoop under arena lights"
                  fill
                  sizes="(max-width: 768px) 80vw, 40vw"
                  className="object-cover"
                />
              </div>
            </div>
            <div className="absolute bottom-0 left-0 w-[56%] -rotate-[4deg] overflow-hidden rounded-[14px] border border-white/15 p-1.5">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[10px]">
                <Image
                  src="/images/events/valorant.jpg"
                  alt="Esports competitor at a glowing gaming station"
                  fill
                  sizes="(max-width: 768px) 60vw, 30vw"
                  className="object-cover"
                />
              </div>
            </div>
            <div className="absolute bottom-[18%] right-0 z-10 flex items-center gap-2 rounded-full border border-white/15 bg-ink/70 px-4 py-2.5 backdrop-blur-md">
              <Trophy className="size-3.5 text-orange" />
              <span className="text-[0.55rem] font-extrabold uppercase tracking-[0.16em] text-white/60">
                One campus. One crown.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- live */}
      <section className="relative overflow-hidden bg-[#141419] text-white">
        <div className="absolute inset-0 line-grid opacity-25" />
        <div className="absolute right-0 top-0 h-full w-1/2 bg-gradient-to-l from-purple/10 to-transparent" />
        <div className="container-wide relative section-pad">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              index="02"
              eyebrow="Live competition"
              tone="dark"
              title={
                <>
                  It&apos;s happening
                  <br />
                  <span className="text-red">right now.</span>
                </>
              }
              copy={
                liveMatches.length
                  ? "Scores update the moment the scorekeeper confirms them. Stay on this page — the arena is moving."
                  : "No matches are live at this moment. Here is what is coming up next across the championship."
              }
            />
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 rounded-full border border-red/25 bg-red/10 px-4 py-2">
                <Radio className="size-3.5 text-red" />
                <span className="text-[0.6rem] font-extrabold uppercase tracking-[0.16em] text-red">
                  {liveMatches.length} live {liveMatches.length === 1 ? "match" : "matches"}
                </span>
              </div>
              <ButtonLink href="/live" size="sm" variant="light">
                Full live center
              </ButtonLink>
            </div>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {displayLive.length > 0 ? (
              displayLive.slice(0, 3).map((match) => (
                <LiveMatchCard key={match.id} match={match} />
              ))
            ) : (
              <div className="col-span-full">
                <EmptyState
                  title="The next fixture is being prepared"
                  description="The schedule team is finalising participant slots. Check the full schedule for every published match."
                  className="border-white/15 bg-white/[0.03] text-white"
                />
              </div>
            )}
          </div>

          {liveMatches.length > 0 && (
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {leaderboardRows.slice(0, 3).map((row, index) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="numeric text-[0.62rem] text-white/30">
                      #{index + 1}
                    </span>
                    <span className="text-xs font-bold text-white/70">{row.name}</span>
                  </div>
                  <span className="numeric text-sm font-bold text-orange">{row.points} pts</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------------------------------------------------------- stats */}
      <section className="bg-paper">
        <div className="container-wide py-12 md:py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <p className="eyebrow text-[0.58rem] text-muted">
              <span className="h-px w-6 bg-purple" /> Live championship numbers
            </p>
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.12em] text-muted">
              Updated {formatTime(now)} · {formatDateShort(now)}
            </p>
          </div>
          <StatBand stats={stats} />
        </div>
      </section>

      {/* ---------------------------------------------------------- next up */}
      <section id="up-next" className="relative overflow-hidden bg-white">
        <div className="container-wide section-pad">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              index="03"
              eyebrow="Upcoming schedule"
              title={
                <>
                  What&apos;s
                  <br />
                  <span className="text-purple">next?</span>
                </>
              }
              copy="Know exactly where to be. Every published fixture, with venue, time and round."
            />
            <div className="flex flex-col items-start gap-3 lg:items-end">
              <UpcomingFilters
                sports={sports}
                venues={venues}
                selectedSport={params.sport}
                selectedVenue={params.venue}
              />
              <ButtonLink href="/schedule" variant="outline" size="sm">
                Complete schedule
                <ArrowRight className="size-3.5" />
              </ButtonLink>
            </div>
          </div>

          <div className="mt-8 overflow-hidden rounded-[16px] border border-ink/8 bg-white">
            <div className="hidden grid-cols-[80px_1.1fr_1.4fr_0.8fr_32px] gap-4 border-b border-ink/8 bg-paper px-4 py-2.5 text-[0.55rem] font-extrabold uppercase tracking-[0.16em] text-muted sm:grid">
              <span>Time</span>
              <span>Event</span>
              <span>Venue &amp; round</span>
              <span className="text-right">Score</span>
              <span />
            </div>
            {upcomingMatches.length > 0 ? (
              upcomingMatches.map((match) => <ScheduleRow key={match.id} match={match} />)
            ) : (
              <div className="p-4">
                <EmptyState
                  title="No fixtures match this filter"
                  description="Try clearing the sport or venue filter. All published upcoming matches are visible in the full schedule."
                  action={
                    <ButtonLink href="/schedule" size="sm" variant="outline">
                      Open full schedule
                    </ButtonLink>
                  }
                  compact
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- leaderboard */}
      <section className="relative overflow-hidden bg-purple text-white">
        <div className="absolute inset-0 line-grid opacity-40" />
        <div className="absolute -right-24 top-0 size-[36rem] rounded-full bg-purple-hi/30 blur-[120px]" />
        <div className="absolute -left-32 bottom-0 size-[28rem] rounded-full bg-red/20 blur-[100px]" />
        <div className="container-wide relative section-pad">
          <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
            <div>
              <SectionHeading
                index="04"
                eyebrow="Championship leaderboard"
                tone="dark"
                title={
                  <>
                    The race
                    <br />
                    for <span className="text-orange">glory.</span>
                  </>
                }
                copy="Points are earned, not given. Every confirmed win moves the table. Filter by event to see the contenders up close."
              />
              <Link
                href="/leaderboard"
                className="group mt-7 inline-flex items-center gap-2 border-b border-white/25 pb-2 text-[0.65rem] font-extrabold uppercase tracking-[0.16em] text-white/75 transition hover:border-white hover:text-white"
              >
                Full championship table
                <ArrowRight className="size-3.5 transition group-hover:translate-x-1" />
              </Link>
            </div>

            <LeaderboardTable
              rows={leaderboardRows}
              events={eventsWithMatches.map((event) => ({ id: event.id, name: event.name }))}
              selectedEvent={params.event}
              limit={6}
              tone="dark"
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- winners */}
      <section className="bg-paper">
        <div className="container-wide section-pad">
          <SectionHeading
            index="05"
            eyebrow="Winners & results"
            title={
              <>
                Leave with
                <br />
                <span className="text-orange">the story.</span>
              </>
            }
            copy="The finals are decided, the scores are official. Meet the names already written into this year's record book."
            action={{ href: "/results", label: "All results" }}
          />
          <div className="mt-10">
            <WinnersGrid winners={winners} />
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[16px] border border-ink/8 bg-white px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Badge tone="purple">
                <Trophy className="size-3" /> Official results
              </Badge>
              <p className="text-xs text-muted">
                Every final score is confirmed by an authorized scorekeeper and
                audited by the tournament desk.
              </p>
            </div>
            <ButtonLink href="/results" size="sm" variant="dark">
              View all results
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

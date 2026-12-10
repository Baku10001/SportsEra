import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  Radio,
  SlidersHorizontal,
  Timer,
  X,
} from "lucide-react";

import { PageMasthead } from "@/components/public/page-masthead";
import { MatchSideNames, ScheduleRow } from "@/components/public/schedule-row";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { getSportMeta } from "@/lib/constants";
import {
  formatDate,
  formatDayName,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { cn, dayKey, roundName } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Schedule",
  description:
    "The complete ASTRA CUP fixture schedule. Filter every sports and esports match by day, sport, venue or event.",
};

export const dynamic = "force-dynamic";

type ScheduleSearch = {
  sport?: string;
  venue?: string;
  event?: string;
  q?: string;
  status?: string;
};

const matchInclude = {
  event: { select: { name: true, slug: true, sport: true, category: true } },
  venue: { select: { name: true } },
  participants: {
    include: {
      team: { select: { name: true } },
      student: { select: { fullName: true } },
    },
  },
} as const;

function headingForDay(date: Date) {
  return {
    weekday: formatDayName(date),
    day: date.toLocaleDateString("en-IN", { day: "2-digit" }),
    month: date.toLocaleDateString("en-IN", { month: "short" }),
    full: formatDate(date),
    isToday: dayKey(date) === dayKey(new Date()),
  };
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<ScheduleSearch>;
}) {
  const params = await searchParams;
  const q = params.q?.trim();

  const [events, venues, sports] = await Promise.all([
    prisma.event.findMany({
      where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
      select: { id: true, name: true, slug: true, sport: true },
      orderBy: { name: "asc" },
    }),
    prisma.venue.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
    prisma.event.findMany({
      where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
      select: { sport: true },
      distinct: ["sport"],
      orderBy: { sport: "asc" },
    }),
  ]);

  const matches = await prisma.match.findMany({
    where: {
      status: { in: ["SCHEDULED", "LIVE", "COMPLETED", "BYE"] },
      event: {
        status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] },
        schedulePublishedAt: { not: null },
        ...(params.sport ? { sport: params.sport } : {}),
        ...(params.event ? { id: params.event } : {}),
      },
      ...(params.venue ? { venue: { name: params.venue } } : {}),
      ...(params.status === "live" ? { status: "LIVE" } : {}),
      ...(params.status === "upcoming"
        ? { status: "SCHEDULED", scheduledAt: { gte: new Date() } }
        : {}),
      ...(params.status === "completed" ? { status: "COMPLETED" } : {}),
      ...(q
        ? {
            OR: [
              { event: { name: { contains: q } } },
              { venue: { name: { contains: q } } },
              { participants: { some: { team: { name: { contains: q } } } } },
              {
                participants: {
                  some: { student: { fullName: { contains: q } } },
                },
              },
            ],
          }
        : {}),
    },
    include: matchInclude,
    orderBy: [{ scheduledAt: "asc" }, { round: "asc" }, { matchNumber: "asc" }],
  });

  const liveMatches = matches.filter((match) => match.status === "LIVE");
  const upcomingMatches = matches.filter((match) => match.status === "SCHEDULED");
  const completedMatches = matches.filter((match) => match.status === "COMPLETED");

  const grouped = new Map<string, typeof matches>();
  for (const match of matches) {
    if (!match.scheduledAt) continue;
    const key = dayKey(match.scheduledAt);
    const bucket = grouped.get(key) ?? [];
    bucket.push(match);
    grouped.set(key, bucket);
  }
  const days = Array.from(grouped.values()).sort(
    (a, b) =>
      new Date(a[0].scheduledAt as Date).getTime() -
      new Date(b[0].scheduledAt as Date).getTime()
  );

  const activeFilters = [
    params.sport && { key: "sport", label: params.sport },
    params.venue && { key: "venue", label: params.venue },
    params.event && {
      key: "event",
      label: events.find((event) => event.id === params.event)?.name ?? "Event",
    },
    params.status && { key: "status", label: params.status },
    q && { key: "q", label: `“${q}”` },
  ].filter(Boolean) as Array<{ key: string; label: string }>;

  const maxRoundByEvent = new Map<string, number>();
  for (const match of matches) {
    maxRoundByEvent.set(
      match.event.slug,
      Math.max(maxRoundByEvent.get(match.event.slug) ?? 1, match.round)
    );
  }

  return (
    <>
      <PageMasthead
        index="ARENA / 02"
        eyebrow="Match schedule"
        title={
          <>
            Know where
            <br />
            <span className="text-purple-hi">to be.</span>
          </>
        }
        copy="Every published fixture across the championship, in one schedule. Times are campus local, venues are official, and live updates land the moment a score is confirmed."
        image="/images/hero/championship.jpg"
        aside={
          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
            {[
              { value: matches.length, label: "Fixtures" },
              { value: liveMatches.length, label: "Live" },
              { value: days.length, label: "Days" },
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
        <div className="container-wide py-8 md:py-12">
          <div className="rounded-[18px] border border-ink/8 bg-white p-4 sm:p-5">
            <form action="/schedule" className="grid gap-3 lg:grid-cols-[1.4fr_repeat(4,1fr)_auto]">
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-ink/55">
                  <SlidersHorizontal className="size-3" /> Search fixtures
                </span>
                <input
                  name="q"
                  defaultValue={params.q ?? ""}
                  placeholder="Team, player, event or venue…"
                  className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                />
              </label>
              <FilterSelect name="sport" label="Sport" value={params.sport}>
                <option value="">All sports</option>
                {sports.map((item) => (
                  <option key={item.sport} value={item.sport}>
                    {item.sport}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect name="venue" label="Venue" value={params.venue}>
                <option value="">All venues</option>
                {venues.map((venue) => (
                  <option key={venue.name} value={venue.name}>
                    {venue.name}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect name="event" label="Event" value={params.event}>
                <option value="">All events</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect name="status" label="Status" value={params.status}>
                <option value="">Any status</option>
                <option value="live">Live now</option>
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
              </FilterSelect>
              <button
                type="submit"
                className="mt-auto inline-flex h-10 items-center justify-center rounded-full bg-ink px-5 text-xs font-extrabold text-white transition hover:bg-charcoal"
              >
                Apply
              </button>
            </form>

            {activeFilters.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink/8 pt-3">
                <span className="text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted">
                  Active
                </span>
                {activeFilters.map((filter) => (
                  <Badge key={filter.key} tone="purple">
                    {filter.label}
                  </Badge>
                ))}
                <Link
                  href="/schedule"
                  className="inline-flex items-center gap-1 text-[0.62rem] font-bold text-muted hover:text-ink"
                >
                  <X className="size-3" /> Clear all
                </Link>
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Live now",
                value: liveMatches.length,
                icon: Radio,
                tone: "text-red",
                href: "/schedule?status=live",
              },
              {
                label: "Upcoming",
                value: upcomingMatches.length,
                icon: Clock3,
                tone: "text-purple",
                href: "/schedule?status=upcoming",
              },
              {
                label: "Completed",
                value: completedMatches.length,
                icon: CalendarDays,
                tone: "text-green",
                href: "/schedule?status=completed",
              },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group flex items-center justify-between rounded-xl border border-ink/8 bg-white px-4 py-3.5 transition hover:border-ink/20"
              >
                <div className="flex items-center gap-3">
                  <item.icon className={cn("size-4", item.tone)} />
                  <span className="text-xs font-extrabold text-ink">{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="numeric text-xl font-bold text-ink">{item.value}</span>
                  <ChevronRight className="size-3.5 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-8">
            {days.length > 0 ? (
              <div className="space-y-8">
                {days.map((dayMatches) => {
                  const first = dayMatches[0].scheduledAt as Date;
                  const heading = headingForDay(first);
                  return (
                    <section key={dayKey(first)} aria-label={`Fixtures on ${heading.full}`}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              "flex size-14 shrink-0 flex-col items-center justify-center rounded-xl border text-center",
                              heading.isToday
                                ? "border-purple bg-purple text-white"
                                : "border-ink/10 bg-white text-ink"
                            )}
                          >
                            <span className="text-[0.5rem] font-extrabold uppercase tracking-[0.14em] opacity-60">
                              {heading.weekday}
                            </span>
                            <span className="numeric text-xl font-bold leading-none">
                              {heading.day}
                            </span>
                          </div>
                          <div>
                            <h2 className="text-sm font-extrabold text-ink">
                              {heading.full}
                              {heading.isToday && (
                                <Badge tone="red" dot className="ml-2">
                                  Today
                                </Badge>
                              )}
                            </h2>
                            <p className="mt-0.5 text-[0.62rem] text-muted">
                              {dayMatches.length}{" "}
                              {dayMatches.length === 1 ? "fixture" : "fixtures"} ·{" "}
                              {heading.month}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-[16px] border border-ink/8 bg-white">
                        <div className="hidden grid-cols-[80px_1.1fr_1.4fr_0.8fr_32px] gap-4 border-b border-ink/8 bg-paper px-4 py-2.5 text-[0.55rem] font-extrabold uppercase tracking-[0.16em] text-muted sm:grid">
                          <span>Time</span>
                          <span>Event</span>
                          <span>Venue &amp; round</span>
                          <span className="text-right">Score</span>
                          <span />
                        </div>
                        {dayMatches.map((match) => (
                          <ScheduleRow key={match.id} match={match} />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No fixtures match these filters"
                description="Try another day, sport or venue. Only published fixtures are listed on the public schedule."
                action={
                  <ButtonLink href="/schedule" size="sm">
                    Reset schedule filters
                  </ButtonLink>
                }
              />
            )}
          </div>

          {matches.some((match) => !match.scheduledAt) && (
            <div className="mt-8 rounded-[16px] border border-dashed border-ink/15 bg-white p-5">
              <p className="flex items-center gap-2 text-xs font-extrabold text-ink">
                <Timer className="size-4 text-muted" /> Awaiting slot confirmation
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {matches
                  .filter((match) => !match.scheduledAt)
                  .map((match) => {
                    const sport = getSportMeta(match.event.sport);
                    return (
                      <Link
                        key={match.id}
                        href={`/events/${match.event.slug}?tab=fixtures#match-${match.id}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-ink/8 px-3.5 py-2.5 text-xs transition hover:border-ink/25"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ background: sport.accent }}
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-[0.58rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                              {match.event.name} ·{" "}
                              {roundName(
                                maxRoundByEvent.get(match.event.slug) ?? 1,
                                match.round
                              )}
                            </span>
                            <span className="block truncate font-bold text-ink">
                              <MatchSideNames match={match} />
                            </span>
                          </span>
                        </div>
                        <span className="shrink-0 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-muted">
                          TBD
                        </span>
                      </Link>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-[16px] bg-ink p-6 text-white sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-extrabold">Looking for a specific event?</p>
              <p className="mt-1 text-xs text-white/45">
                Open the event page for its full bracket, standings and results.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/events" size="sm" variant="light">
                Browse events
              </ButtonLink>
              <ButtonLink
                href="/live"
                size="sm"
                className="border border-white/20 bg-white/[0.04] text-white hover:bg-white/10"
              >
                <Radio className="size-3.5" /> Live center
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function FilterSelect({
  name,
  label,
  value,
  children,
}: {
  name: string;
  label: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-ink/55">
        {label}
      </span>
      <select
        name={name}
        defaultValue={value ?? ""}
        className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
      >
        {children}
      </select>
    </label>
  );
}

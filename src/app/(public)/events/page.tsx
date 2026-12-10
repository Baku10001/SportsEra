import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarSearch, Filter, Search, X } from "lucide-react";

import { EventCard } from "@/components/public/event-card";
import { PageMasthead } from "@/components/public/page-masthead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { CATEGORY_LABELS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Events",
  description: "Browse every sport and esport at the ASTRA CUP. Search by event, athlete, team, venue or date.",
};

export const dynamic = "force-dynamic";

type EventSearchParams = {
  q?: string;
  category?: string;
  sport?: string;
  status?: string;
  registration?: string;
  type?: string;
  venue?: string;
  date?: string;
};

function statusLabel(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<EventSearchParams>;
}) {
  const params = await searchParams;
  const q = params.q?.trim();
  const now = new Date();
  const dayStart = params.date ? new Date(`${params.date}T00:00:00`) : null;
  const dayEnd = params.date ? new Date(`${params.date}T23:59:59`) : null;

  const [events, venues, sports] = await Promise.all([
    prisma.event.findMany({
      where: {
        status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] },
        ...(params.category ? { category: params.category } : {}),
        ...(params.sport ? { sport: params.sport } : {}),
        ...(params.venue ? { venue: { name: params.venue } } : {}),
        ...(params.type ? { participantType: params.type } : {}),
        ...(params.status === "completed" ? { status: "COMPLETED" } : {}),
        ...(params.status === "ongoing" ? { status: "ONGOING" } : {}),
        ...(params.status === "upcoming"
          ? { status: "PUBLISHED", startDate: { gt: now } }
          : {}),
        ...(params.registration === "open"
          ? {
              status: "PUBLISHED",
              registrationOpen: { lte: now },
              registrationClose: { gte: now },
            }
          : {}),
        ...(params.registration === "closed"
          ? {
              OR: [
                { status: { not: "PUBLISHED" } },
                { registrationClose: { lt: now } },
                { registrationOpen: { gt: now } },
              ],
            }
          : {}),
        ...(dayStart && dayEnd
          ? { startDate: { lte: dayEnd }, endDate: { gte: dayStart } }
          : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { sport: { contains: q } },
                { description: { contains: q } },
                { venue: { name: { contains: q } } },
                { teams: { some: { name: { contains: q } } } },
                { registrations: { some: { student: { fullName: { contains: q } } } } },
                { registrations: { some: { student: { studentId: { contains: q } } } } },
              ],
            }
          : {}),
      },
      include: {
        venue: { select: { name: true } },
        _count: { select: { teams: true, registrations: true } },
      },
      orderBy: [{ featured: "desc" }, { startDate: "asc" }],
    }),
    prisma.venue.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
    prisma.event.findMany({
      where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
      select: { sport: true, category: true },
      distinct: ["sport"],
      orderBy: { sport: "asc" },
    }),
  ]);

  const openCount = events.filter(
    (event) =>
      event.status === "PUBLISHED" &&
      event.registrationOpen <= now &&
      event.registrationClose >= now
  ).length;
  const activeFilters = Object.entries(params).filter(
    ([key, value]) => key !== "q" && Boolean(value)
  );

  return (
    <>
      <PageMasthead
        index="ARENA / 01"
        eyebrow="Find your competition"
        title={
          <>
            Every sport.
            <br />
            <span className="text-purple-hi">One stage.</span>
          </>
        }
        copy="Nine events. Individual brackets and team battles. Search the full championship, check registration windows, and find the arena calling your name."
        image="/images/events/championship.jpg"
        aside={
          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
            {[
              { value: events.length, label: "Events" },
              { value: openCount, label: "Open now" },
              { value: venues.length, label: "Venues" },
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

      <section className="relative bg-paper">
        <div className="container-wide py-10 md:py-14">
          <div className="flex flex-col gap-5 border-b border-ink/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow text-[0.58rem] text-purple">
                <span className="h-px w-6 bg-purple" /> Event directory
              </p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
                {events.length} {events.length === 1 ? "event" : "events"} found
              </h2>
              <p className="mt-1 text-xs text-muted">
                Search event names, sports, athletes, student IDs and teams.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="muted">
                <CalendarSearch className="size-3" /> {statusLabel(params.status ?? "all statuses")}
              </Badge>
              {params.category && (
                <Badge tone="purple">
                  {CATEGORY_LABELS[params.category] ?? params.category}
                </Badge>
              )}
              {params.type && <Badge tone="green">{params.type === "TEAM" ? "Team event" : "Individual"}</Badge>}
              {params.registration && (
                <Badge tone={params.registration === "open" ? "green" : "muted"}>
                  Registration {params.registration}
                </Badge>
              )}
              {activeFilters.length > 0 && (
                <Link
                  href="/events"
                  className="inline-flex items-center gap-1 text-[0.62rem] font-bold text-muted hover:text-ink"
                >
                  <X className="size-3" /> Clear
                </Link>
              )}
            </div>
          </div>

          <details className="group mt-5 rounded-2xl border border-ink/10 bg-white lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-sm font-extrabold">
              <span className="inline-flex items-center gap-2">
                <Filter className="size-4 text-purple" /> Search &amp; filters
              </span>
              <span className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-muted group-open:hidden">
                Open
              </span>
              <span className="hidden text-[0.6rem] font-bold uppercase tracking-[0.12em] text-muted group-open:inline">
                Close
              </span>
            </summary>
            <div className="border-t border-ink/8 p-3">
              <FilterForm
                params={params}
                venues={venues.map((venue) => venue.name)}
                sports={sports}
              />
            </div>
          </details>

          <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
            <aside className="hidden lg:block">
              <div className="sticky top-24 rounded-2xl border border-ink/8 bg-white p-4">
                <FilterForm
                  params={params}
                  venues={venues.map((venue) => venue.name)}
                  sports={sports}
                />
              </div>
            </aside>

            <div>
              {events.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {events.map((event, index) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      className={cn(
                        "h-[340px]",
                        index === 0 && "sm:col-span-2 sm:h-[400px] xl:col-span-2"
                      )}
                      variant={index === 0 ? "hero" : "default"}
                      priority={index === 0}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No events match that search"
                  description="Try a different sport, venue, athlete name or clear the filters. New events are added throughout the championship."
                  action={
                    <Link
                      href="/events"
                      className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-xs font-extrabold text-white"
                    >
                      Reset search <ArrowRight className="size-3.5" />
                    </Link>
                  }
                />
              )}

              <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-ink/8 bg-white p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-extrabold text-ink">Looking for a specific athlete?</p>
                  <p className="mt-1 text-xs text-muted">
                    Search by full name, student ID or team name to find every event they appear in.
                  </p>
                </div>
                <Link
                  href="/schedule"
                  className="group inline-flex items-center gap-2 text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-purple"
                >
                  Open schedule <ArrowRight className="size-3.5 transition group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function FilterForm({
  params,
  venues,
  sports,
}: {
  params: EventSearchParams;
  venues: string[];
  sports: Array<{ sport: string; category: string }>;
}) {
  const categorySports = sports;
  return (
    <form action="/events" className="space-y-4">
      <div>
        <label htmlFor="event-search" className="mb-1.5 block text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-ink/60">
          Search
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            id="event-search"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Event, athlete, team…"
            className="h-10 w-full rounded-lg border border-ink/12 bg-paper pl-9 pr-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        <FilterSelect label="Category" name="category" defaultValue={params.category}>
          <option value="">All categories</option>
          <option value="SPORT">Sports</option>
          <option value="ESPORTS">Esports</option>
        </FilterSelect>
        <FilterSelect label="Sport" name="sport" defaultValue={params.sport}>
          <option value="">All sports</option>
          {categorySports.map((item) => (
            <option key={item.sport} value={item.sport}>
              {item.sport}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Event status" name="status" defaultValue={params.status}>
          <option value="">Any status</option>
          <option value="upcoming">Upcoming</option>
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
        </FilterSelect>
        <FilterSelect label="Registration" name="registration" defaultValue={params.registration}>
          <option value="">Any registration</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </FilterSelect>
        <FilterSelect label="Format" name="type" defaultValue={params.type}>
          <option value="">All formats</option>
          <option value="TEAM">Team events</option>
          <option value="INDIVIDUAL">Individual events</option>
        </FilterSelect>
        <FilterSelect label="Venue" name="venue" defaultValue={params.venue}>
          <option value="">All venues</option>
          {venues.map((venue) => (
            <option key={venue} value={venue}>
              {venue}
            </option>
          ))}
        </FilterSelect>
      </div>

      <div>
        <label htmlFor="event-date" className="mb-1.5 block text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-ink/60">
          Event date
        </label>
        <input
          id="event-date"
          type="date"
          name="date"
          defaultValue={params.date ?? ""}
          className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
        />
      </div>

      <div className="flex gap-2 border-t border-ink/8 pt-4">
        <Button type="submit" size="sm" className="flex-1">
          Apply filters
        </Button>
        <Link
          href="/events"
          className="inline-flex h-9 items-center justify-center rounded-full border border-ink/12 px-3 text-[0.65rem] font-bold text-muted hover:border-ink/30 hover:text-ink"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}

function FilterSelect({
  label,
  name,
  children,
  defaultValue,
}: {
  label: string;
  name: string;
  children: React.ReactNode;
  defaultValue?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-ink/60">
        {label}
      </span>
      <select
        name={name}
        defaultValue={defaultValue ?? ""}
        className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
      >
        {children}
      </select>
    </label>
  );
}

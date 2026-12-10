import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Filter,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { FORMAT_LABELS, getSportMeta, SPORTS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type EventSearch = {
  q?: string;
  status?: string;
  sport?: string;
  category?: string;
  created?: string;
  archived?: string;
  deleted?: string;
};

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<EventSearch>;
}) {
  await requirePermission("events.read", "/admin/events");
  const params = await searchParams;
  const q = params.q?.trim();

  const [events, counts] = await Promise.all([
    prisma.event.findMany({
      where: {
        ...(params.status ? { status: params.status } : {}),
        ...(params.sport ? { sport: params.sport } : {}),
        ...(params.category ? { category: params.category } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { sport: { contains: q } },
                { venue: { name: { contains: q } } },
              ],
            }
          : {}),
      },
      include: {
        venue: { select: { name: true } },
        matches: { select: { status: true } },
        _count: {
          select: {
            registrations: true,
            teams: true,
            conflicts: { where: { resolved: false, severity: "HARD" } },
            coordinators: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { startDate: "desc" }],
    }),
    prisma.event.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const total = counts.reduce((sum, row) => sum + row._count._all, 0);
  const countFor = (status: string) =>
    counts.find((row) => row.status === status)?._count._all ?? 0;

  const banners = [
    params.created && {
      tone: "green",
      text: "Event created. Review the public page and publish when ready.",
    },
    params.archived && {
      tone: "muted",
      text: `${params.archived} was archived and removed from the public site.`,
    },
    params.deleted && {
      tone: "muted",
      text: "Draft event permanently deleted.",
    },
  ].filter(Boolean) as Array<{ tone: string; text: string }>;

  return (
    <>
      <AdminPageHeader
        eyebrow="Championship catalogue"
        title="Events"
        description="Every sport and esport in the ASTRA CUP. Create, configure, publish and monitor each competition from one place."
        actions={
          <>
            <ButtonLink href="/admin/schedule" size="sm" variant="outline">
              <CalendarDays className="size-3.5" /> Schedule desk
            </ButtonLink>
            <ButtonLink href="/admin/events/new" size="sm">
              <Plus className="size-3.5" /> New event
            </ButtonLink>
          </>
        }
      />

      {banners.map((banner) => (
        <div
          key={banner.text}
          className={cn(
            "mb-4 rounded-xl border px-4 py-3 text-xs font-semibold",
            banner.tone === "green"
              ? "border-green/20 bg-green/5 text-green"
              : "border-ink/10 bg-white text-ink/60"
          )}
        >
          {banner.text}
        </div>
      ))}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "All events", value: total, detail: "Across every status" },
          { label: "Live / ongoing", value: countFor("ONGOING"), detail: "Competition in progress" },
          { label: "Published", value: countFor("PUBLISHED"), detail: "Open on the public site" },
          { label: "Draft", value: countFor("DRAFT"), detail: "Hidden from the public" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[14px] border border-ink/8 bg-white p-4">
            <p className="numeric text-2xl font-bold text-ink">{stat.value}</p>
            <p className="mt-1 text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-muted">
              {stat.label}
            </p>
            <p className="mt-0.5 text-[0.6rem] text-muted/80">{stat.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[14px] border border-ink/8 bg-white p-4">
        <form className="grid gap-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search events</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search events, sports or venues…"
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper pl-9 pr-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select
              name="status"
              defaultValue={params.status ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ONGOING">Ongoing</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Sport</span>
            <select
              name="sport"
              defaultValue={params.sport ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All sports</option>
              {SPORTS.map((sport) => (
                <option key={sport} value={sport}>
                  {sport}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Category</span>
            <select
              name="category"
              defaultValue={params.category ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">Sports & esports</option>
              <option value="SPORT">Sports</option>
              <option value="ESPORTS">Esports</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
            >
              <Filter className="size-3" /> Filter
            </button>
            {(params.q || params.status || params.sport || params.category) && (
              <Link
                href="/admin/events"
                aria-label="Clear filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 text-muted hover:border-ink/30 hover:text-ink"
              >
                <X className="size-3.5" />
              </Link>
            )}
          </div>
        </form>
      </div>

      <div className="mt-4 overflow-hidden rounded-[14px] border border-ink/8 bg-white">
        <div className="hidden grid-cols-[2.2fr_0.8fr_0.8fr_1fr_0.7fr_44px] gap-4 border-b border-ink/8 bg-paper px-4 py-2.5 text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted lg:grid">
          <span>Event</span>
          <span>Status</span>
          <span>Format</span>
          <span>Schedule</span>
          <span className="text-right">Entries</span>
          <span />
        </div>

        {events.length > 0 ? (
          events.map((event) => {
            const meta = getSportMeta(event.sport);
            const entries =
              event.participantType === "TEAM"
                ? event._count.teams
                : event._count.registrations;
            const completed = event.matches.filter(
              (match) => match.status === "COMPLETED"
            ).length;
            const progress = event.matches.length
              ? Math.round((completed / event.matches.length) * 100)
              : 0;
            return (
              <div
                key={event.id}
                className="group grid gap-3 border-b border-ink/6 px-4 py-3.5 last:border-0 hover:bg-paper/70 lg:grid-cols-[2.2fr_0.8fr_0.8fr_1fr_0.7fr_44px] lg:items-center lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ background: meta.accent }}
                  >
                    <Trophy className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/events/${event.id}`}
                        className="truncate text-sm font-extrabold text-ink hover:underline"
                      >
                        {event.name}
                      </Link>
                      {event.featured && (
                        <Sparkles className="size-3 shrink-0 text-orange" />
                      )}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.58rem] text-muted">
                      <span className="font-bold uppercase tracking-[0.08em]">
                        {event.sport}
                      </span>
                      <span>·</span>
                      <span>{event.category === "ESPORTS" ? "Esports" : "Sport"}</span>
                      {event.venue && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-2.5" /> {event.venue.name}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      event.status === "ONGOING"
                        ? "red"
                        : event.status === "PUBLISHED"
                          ? "green"
                          : event.status === "COMPLETED"
                            ? "purple"
                            : event.status === "DRAFT"
                              ? "muted"
                              : "orange"
                    }
                    dot={event.status === "ONGOING"}
                  >
                    {event.status === "ONGOING"
                      ? "Live"
                      : event.status === "PUBLISHED"
                        ? "Published"
                        : event.status === "COMPLETED"
                          ? "Completed"
                          : event.status === "DRAFT"
                            ? "Draft"
                            : event.status.toLowerCase()}
                  </Badge>
                  {event._count.conflicts > 0 && (
                    <Badge tone="red">{event._count.conflicts} conflicts</Badge>
                  )}
                </div>

                <div className="text-[0.62rem] font-bold text-ink/60">
                  {FORMAT_LABELS[event.format] ?? event.format}
                  <p className="mt-0.5 font-medium text-muted">
                    {event.participantType === "TEAM" ? "Team" : "Individual"}
                  </p>
                </div>

                <div className="text-[0.6rem] text-muted">
                  <p className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-3" /> {formatDate(event.startDate)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1 w-20 overflow-hidden rounded-full bg-ink/8">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${progress}%`, background: meta.accent }}
                      />
                    </div>
                    <span className="numeric text-[0.52rem]">{progress}%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 lg:block lg:text-right">
                  <span className="numeric text-sm font-bold text-ink">{entries}</span>
                  <p className="text-[0.52rem] font-bold uppercase tracking-[0.1em] text-muted lg:mt-0.5">
                    {event.participantType === "TEAM" ? "Teams" : "Players"}
                  </p>
                </div>

                <Link
                  href={`/admin/events/${event.id}`}
                  aria-label={`Manage ${event.name}`}
                  className="hidden size-8 items-center justify-center rounded-full border border-ink/10 text-muted transition group-hover:border-purple group-hover:bg-purple group-hover:text-white lg:inline-flex"
                >
                  <ArrowUpRight className="size-3.5" />
                </Link>

                <div className="flex flex-wrap items-center gap-2 lg:hidden">
                  <Link
                    href={`/admin/events/${event.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink/12 px-3 text-[0.6rem] font-extrabold text-ink"
                  >
                    Manage <ArrowUpRight className="size-3" />
                  </Link>
                  <Link
                    href={`/events/${event.slug}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink/12 px-3 text-[0.6rem] font-extrabold text-muted"
                  >
                    Public page
                  </Link>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-4">
            <EmptyState
              title="No events match that filter"
              description="Reset the filters or create a new competition for the championship."
              action={
                <ButtonLink href="/admin/events/new" size="sm">
                  <Plus className="size-3.5" /> Create event
                </ButtonLink>
              }
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/8 bg-paper px-4 py-3 text-[0.58rem] font-semibold text-muted">
          <span>
            {events.length} of {total} events
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3" /> Only published and ongoing events are public
          </span>
        </div>
      </div>
    </>
  );
}

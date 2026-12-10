import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  Globe2,
  MapPin,
  Radio,
  ShieldAlert,
  Sparkles,
  Swords,
  UserRound,
  Wand2,
} from "lucide-react";

import {
  autoResolveConflictAction,
  bulkScheduleAction,
  dismissConflictAction,
  publishScheduleAction,
  scheduleMatchAction,
} from "@/actions/admin/schedule";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { getSportMeta } from "@/lib/constants";
import {
  formatDate,
  formatTime,
  toDateInput,
  toDateTimeInput,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { hasPermission, requirePermission } from "@/lib/permissions";
import { cn, dayKey } from "@/lib/utils";

export const dynamic = "force-dynamic";

type ScheduleSearch = {
  event?: string;
  conflicts?: string;
  assigned?: string;
  bulk?: string;
  published?: string;
  resolved?: string;
  dismissed?: string;
  error?: string;
};

export default async function AdminSchedulePage({
  searchParams,
}: {
  searchParams: Promise<ScheduleSearch>;
}) {
  const user = await requirePermission("schedule.manage", "/admin/schedule");
  const params = await searchParams;

  const events = await prisma.event.findMany({
    where: { status: { notIn: ["ARCHIVED", "CANCELLED"] } },
    select: {
      id: true,
      name: true,
      sport: true,
      status: true,
      startDate: true,
      endDate: true,
      matchDuration: true,
      schedulePublishedAt: true,
      _count: {
        select: {
          matches: true,
          conflicts: { where: { resolved: false, severity: "HARD" } },
        },
      },
    },
    orderBy: [{ startDate: "desc" }],
  });

  const selected =
    events.find((event) => event.id === params.event) ??
    events.find((event) => event.status === "ONGOING" && event._count.matches > 0) ??
    events.find((event) => event._count.matches > 0) ??
    events[0];

  const [matches, conflicts, venues, scorekeepers] = selected
    ? await Promise.all([
        prisma.match.findMany({
          where: { eventId: selected.id },
          include: {
            venue: { select: { id: true, name: true } },
            scorekeeper: { select: { id: true, name: true } },
            participants: {
              include: {
                team: { select: { id: true, name: true } },
                student: { select: { id: true, fullName: true } },
              },
            },
            conflicts: {
              where: { resolved: false },
              select: { id: true, severity: true, message: true },
            },
          },
          orderBy: [{ scheduledAt: "asc" }, { round: "asc" }, { matchNumber: "asc" }],
        }),
        prisma.conflictRecord.findMany({
          where: { eventId: selected.id, resolved: false },
          include: {
            match: { select: { id: true, round: true, matchNumber: true } },
          },
          orderBy: [{ severity: "asc" }, { createdAt: "asc" }],
        }),
        prisma.venue.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.user.findMany({
          where: { role: "SCOREKEEPER", active: true },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
      ])
    : [[], [], [], []];

  const unscheduled = matches.filter(
    (match) => !match.scheduledAt && ["SCHEDULED", "LIVE"].includes(match.status)
  );
  const scheduled = matches.filter((match) => match.scheduledAt);
  const hardConflicts = conflicts.filter((conflict) => conflict.severity === "HARD");
  const canOverride = hasPermission(user, "conflicts.override");

  const groups = new Map<string, typeof scheduled>();
  for (const match of scheduled) {
    const key = dayKey(match.scheduledAt as Date);
    groups.set(key, [...(groups.get(key) ?? []), match]);
  }
  const dayGroups = Array.from(groups.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  const banner =
    params.error ??
    (params.published
      ? "Schedule published. Times and venues are now visible on the public site."
      : params.bulk
        ? `${params.bulk} fixtures scheduled. Review conflicts before publishing.`
        : params.assigned
          ? "Match scheduled and conflict checks re-run."
          : params.resolved
            ? "Conflict auto-resolved with a new conflict-free slot."
            : params.dismissed
              ? "Conflict overridden and recorded in the audit log."
              : null);

  return (
    <>
      <AdminPageHeader
        eyebrow="Operations desk"
        title="Schedule control"
        description="Assign times, venues and scorekeepers, resolve double-bookings, then publish the official match calendar."
        actions={
          <>
            <ButtonLink href="/schedule" size="sm" variant="outline">
              <Eye className="size-3.5" /> Public schedule
            </ButtonLink>
            {selected && (
              <ButtonLink href={`/admin/events/${selected.id}?tab=fixtures`} size="sm">
                <Swords className="size-3.5" /> Fixtures
              </ButtonLink>
            )}
          </>
        }
      />

      {banner && (
        <div
          className={cn(
            "mb-4 rounded-xl border px-4 py-3 text-xs font-semibold",
            params.error
              ? "border-red/20 bg-red/5 text-red"
              : "border-green/20 bg-green/5 text-green"
          )}
        >
          {banner}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[14px] border border-ink/8 bg-white p-3">
        <span className="px-1 text-[0.58rem] font-extrabold uppercase tracking-[0.14em] text-muted">
          Event
        </span>
        <div className="hide-scrollbar flex flex-wrap gap-1.5">
          {events.map((event) => (
            <Link
              key={event.id}
              href={`/admin/schedule?event=${event.id}`}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.65rem] font-extrabold transition",
                selected?.id === event.id
                  ? "border-ink bg-ink text-white"
                  : "border-ink/10 text-ink/60 hover:border-ink/30 hover:text-ink"
              )}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ background: getSportMeta(event.sport).accent }}
              />
              {event.name}
              {event._count.conflicts > 0 && (
                <span className="rounded-full bg-red px-1.5 text-[0.5rem] text-white">
                  {event._count.conflicts}
                </span>
              )}
            </Link>
          ))}
          {events.length === 0 && (
            <span className="text-xs text-muted">No active events.</span>
          )}
        </div>
      </div>

      {!selected ? (
        <EmptyState
          title="No events to schedule"
          description="Create an event and generate fixtures before opening the schedule desk."
          action={
            <ButtonLink href="/admin/events/new" size="sm">
              Create event
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Fixtures",
                value: matches.length,
                detail: `${scheduled.length} timed · ${unscheduled.length} unscheduled`,
                icon: Swords,
                accent: "#8B5CF6",
              },
              {
                label: "Hard conflicts",
                value: hardConflicts.length,
                detail: hardConflicts.length ? "Block publishing" : "Schedule is clear",
                icon: AlertTriangle,
                accent: hardConflicts.length ? "#E52D55" : "#159B60",
              },
              {
                label: "Warnings",
                value: conflicts.length - hardConflicts.length,
                detail: "Tight turnarounds flagged",
                icon: ShieldAlert,
                accent: "#F47727",
              },
              {
                label: "Schedule",
                value: selected.schedulePublishedAt ? "Published" : "Draft",
                detail: selected.schedulePublishedAt
                  ? `Since ${formatDate(selected.schedulePublishedAt)}`
                  : "Not visible to the public",
                icon: Globe2,
                accent: selected.schedulePublishedAt ? "#159B60" : "#92929B",
              },
            ].map((stat) => (
              <div key={stat.label} className="rounded-[14px] border border-ink/8 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span
                    className="flex size-8 items-center justify-center rounded-lg"
                    style={{ background: `${stat.accent}12`, color: stat.accent }}
                  >
                    <stat.icon className="size-4" />
                  </span>
                  <span
                    className={cn(
                      "numeric font-bold text-ink",
                      typeof stat.value === "string" ? "text-sm" : "text-xl"
                    )}
                  >
                    {stat.value}
                  </span>
                </div>
                <p className="mt-3 text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  {stat.label}
                </p>
                <p className="mt-0.5 text-[0.6rem] text-muted/80">{stat.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
            <div className="space-y-4">
              {conflicts.length > 0 && (
                <Panel className="border-red/20">
                  <PanelHeader
                    title={
                      <span className="inline-flex items-center gap-2 text-red">
                        <ShieldAlert className="size-4" /> Scheduling conflicts
                      </span>
                    }
                    description={`${hardConflicts.length} hard · ${
                      conflicts.length - hardConflicts.length
                    } warnings. Hard conflicts block publishing.`}
                  />
                  <div className="divide-y divide-ink/6">
                    {conflicts.map((conflict) => (
                      <div key={conflict.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span
                              className={cn(
                                "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                                conflict.severity === "HARD"
                                  ? "bg-red/10 text-red"
                                  : "bg-orange/10 text-orange"
                              )}
                            >
                              <AlertTriangle className="size-3" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[0.68rem] font-bold leading-relaxed text-ink/80">
                                {conflict.message}
                              </p>
                              <p className="mt-0.5 font-mono text-[0.5rem] uppercase tracking-[0.08em] text-muted">
                                {conflict.type.replaceAll("_", " ")}
                                {conflict.match
                                  ? ` · R${conflict.match.round} M${conflict.match.matchNumber}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {conflict.matchId && (
                              <form action={autoResolveConflictAction}>
                                <input type="hidden" name="conflictId" value={conflict.id} />
                                <SubmitButton
                                  size="sm"
                                  variant="outline"
                                  pendingLabel="Finding slot…"
                                >
                                  <Wand2 className="size-3" /> Auto-place
                                </SubmitButton>
                              </form>
                            )}
                            {canOverride && (
                              <form action={dismissConflictAction}>
                                <input type="hidden" name="conflictId" value={conflict.id} />
                                <SubmitButton
                                  size="sm"
                                  variant="ghost"
                                  pendingLabel="Saving…"
                                  className="text-muted"
                                >
                                  Override
                                </SubmitButton>
                              </form>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              )}

              <Panel>
                <PanelHeader
                  title="Match calendar"
                  description={`${scheduled.length} scheduled · ${unscheduled.length} awaiting a slot.`}
                  action={
                    <Link
                      href={`/admin/matches?event=${selected.id}`}
                      className="inline-flex items-center gap-1 text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                    >
                      Scoring desk <ArrowRight className="size-3" />
                    </Link>
                  }
                />
                {matches.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      title="No fixtures drawn"
                      description="Generate fixtures from the event workspace, then return to schedule them."
                      action={
                        <ButtonLink
                          href={`/admin/events/${selected.id}?tab=fixtures`}
                          size="sm"
                        >
                          Open fixtures
                        </ButtonLink>
                      }
                      compact
                    />
                  </div>
                ) : (
                  <div>
                    {dayGroups.map(([day, dayMatches]) => (
                      <div key={day}>
                        <div className="flex items-center justify-between border-b border-ink/8 bg-paper px-4 py-2">
                          <p className="inline-flex items-center gap-2 text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-ink/60">
                            <CalendarDays className="size-3" />
                            {new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", {
                              weekday: "long",
                              day: "numeric",
                              month: "short",
                            })}
                          </p>
                          <span className="numeric text-[0.52rem] text-muted">
                            {dayMatches.length} matches
                          </span>
                        </div>
                        {dayMatches.map((match) => (
                          <ScheduleRow
                            key={match.id}
                            match={match}
                            venues={venues}
                            scorekeepers={scorekeepers}
                            fallbackStart={selected.startDate}
                          />
                        ))}
                      </div>
                    ))}

                    {unscheduled.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between border-b border-ink/8 bg-orange/5 px-4 py-2">
                          <p className="inline-flex items-center gap-2 text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-[#9a4a10]">
                            <Clock3 className="size-3" /> Awaiting a time
                          </p>
                          <span className="numeric text-[0.52rem] text-[#9a4a10]">
                            {unscheduled.length} fixtures
                          </span>
                        </div>
                        {unscheduled.map((match) => (
                          <ScheduleRow
                            key={match.id}
                            match={match}
                            venues={venues}
                            scorekeepers={scorekeepers}
                            fallbackStart={selected.startDate}
                            unscheduled
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Panel>
            </div>

            <div className="space-y-4">
              <Panel>
                <PanelHeader
                  title="Publishing"
                  description="The public schedule only shows after publishing."
                />
                <div className="space-y-3 p-4 text-[0.65rem] leading-relaxed">
                  <div className="flex items-center justify-between rounded-lg bg-paper px-3 py-2.5">
                    <span className="font-bold text-ink/70">Visibility</span>
                    <Badge tone={selected.schedulePublishedAt ? "green" : "muted"}>
                      {selected.schedulePublishedAt ? "Published" : "Draft"}
                    </Badge>
                  </div>
                  <div className="space-y-1.5 rounded-lg border border-ink/8 px-3 py-2.5">
                    <p className="flex items-center justify-between text-muted">
                      <span>Unscheduled fixtures</span>
                      <span className={cn("numeric font-bold", unscheduled.length ? "text-red" : "text-green")}>
                        {unscheduled.length}
                      </span>
                    </p>
                    <p className="flex items-center justify-between text-muted">
                      <span>Hard conflicts</span>
                      <span className={cn("numeric font-bold", hardConflicts.length ? "text-red" : "text-green")}>
                        {hardConflicts.length}
                      </span>
                    </p>
                    <p className="flex items-center justify-between text-muted">
                      <span>Event status</span>
                      <span className="font-bold text-ink/70">{selected.status.toLowerCase()}</span>
                    </p>
                  </div>
                  <form action={publishScheduleAction}>
                    <input type="hidden" name="eventId" value={selected.id} />
                    <SubmitButton
                      className="w-full"
                      size="sm"
                      pendingLabel="Publishing…"
                      disabled={unscheduled.length > 0 || hardConflicts.length > 0}
                    >
                      <Globe2 className="size-3.5" />{" "}
                      {selected.schedulePublishedAt ? "Republish schedule" : "Publish schedule"}
                    </SubmitButton>
                  </form>
                  {selected.schedulePublishedAt && (
                    <p className="text-center text-[0.58rem] text-muted">
                      Last published {formatDate(selected.schedulePublishedAt)}. Republish after
                      edits.
                    </p>
                  )}
                  {unscheduled.length > 0 && (
                    <p className="rounded-lg bg-orange/5 px-3 py-2 text-[0.6rem] font-semibold text-[#9a4a10]">
                      Every fixture needs a time before the calendar can be published.
                    </p>
                  )}
                </div>
              </Panel>

              {unscheduled.length > 0 && (
                <Panel>
                  <PanelHeader
                    title={
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="size-3.5 text-purple" /> Bulk scheduler
                      </span>
                    }
                    description="Place every unscheduled fixture sequentially."
                  />
                  <form action={bulkScheduleAction} className="space-y-3 p-4">
                    <input type="hidden" name="eventId" value={selected.id} />
                    <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                      Date
                      <input
                        type="date"
                        name="date"
                        required
                        defaultValue={toDateInput(
                          new Date(selected.startDate) > new Date()
                            ? selected.startDate
                            : new Date()
                        )}
                        className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                        Start time
                        <input
                          type="time"
                          name="startTime"
                          defaultValue="09:00"
                          required
                          className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                        />
                      </label>
                      <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                        Slot interval (min)
                        <input
                          type="number"
                          name="interval"
                          min={10}
                          max={600}
                          defaultValue={Math.max(selected.matchDuration, 30)}
                          required
                          className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                        />
                      </label>
                    </div>
                    <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                      Venue
                      <select
                        name="venueId"
                        defaultValue=""
                        className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                      >
                        <option value="">Venue TBD</option>
                        {venues.map((venue) => (
                          <option key={venue.id} value={venue.id}>
                            {venue.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                      Assign scorekeeper
                      <select
                        name="scorekeeperId"
                        defaultValue=""
                        className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                      >
                        <option value="">Leave unassigned</option>
                        {scorekeepers.map((scorekeeper) => (
                          <option key={scorekeeper.id} value={scorekeeper.id}>
                            {scorekeeper.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <SubmitButton className="w-full" size="sm" pendingLabel="Scheduling…">
                      <CalendarClock className="size-3.5" /> Schedule {unscheduled.length} fixtures
                    </SubmitButton>
                    <p className="text-[0.58rem] leading-relaxed text-muted">
                      Fixtures are placed back-to-back from the start time. Use a slot
                      interval at least as long as a match to avoid venue overlaps.
                    </p>
                  </form>
                </Panel>
              )}

              <div className="rounded-[14px] border border-ink/8 bg-white p-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-green/10 text-green">
                    <CheckCircle2 className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-ink">Conflict engine</p>
                    <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                      Every save re-checks venue, team and athlete double-bookings
                      across all events, including 30-minute athlete buffers. Hard
                      conflicts block publishing; warnings stay visible for review.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

type ScheduleMatch = {
  id: string;
  round: number;
  matchNumber: number;
  status: string;
  scheduledAt: Date | null;
  venueId: string | null;
  scorekeeperId: string | null;
  venue: { id: string; name: string } | null;
  scorekeeper: { id: string; name: string } | null;
  participants: Array<{
    side: string;
    team: { id: string; name: string } | null;
    student: { id: string; fullName: string } | null;
  }>;
  conflicts: Array<{ id: string; severity: string; message: string }>;
};

function ScheduleRow({
  match,
  venues,
  scorekeepers,
  fallbackStart,
  unscheduled = false,
}: {
  match: ScheduleMatch;
  venues: Array<{ id: string; name: string }>;
  scorekeepers: Array<{ id: string; name: string }>;
  fallbackStart: Date;
  unscheduled?: boolean;
}) {
  const home = match.participants.find((participant) => participant.side === "HOME");
  const away = match.participants.find((participant) => participant.side === "AWAY");
  const hard = match.conflicts.filter((conflict) => conflict.severity === "HARD").length;

  return (
    <div
      className={cn(
        "border-b border-ink/6 px-4 py-3 last:border-0",
        unscheduled ? "bg-orange/[0.015]" : "hover:bg-paper/50"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="numeric rounded bg-ink/5 px-1.5 py-0.5 text-[0.52rem] font-bold text-muted">
              R{match.round} · M{match.matchNumber}
            </span>
            <Badge
              tone={
                match.status === "LIVE"
                  ? "red"
                  : match.status === "COMPLETED"
                    ? "green"
                    : match.status === "BYE"
                      ? "muted"
                      : "purple"
              }
              dot={match.status === "LIVE"}
            >
              {match.status === "COMPLETED" ? "Final" : match.status.toLowerCase()}
            </Badge>
            {hard > 0 && (
              <Badge tone="red">
                {hard} conflict{hard === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
          <p className="mt-1.5 truncate text-xs font-extrabold text-ink">
            {home?.team?.name ?? home?.student?.fullName ?? "TBD"}{" "}
            <span className="font-medium text-muted">vs</span>{" "}
            {away?.team?.name ?? away?.student?.fullName ?? "TBD"}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.55rem] text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-2.5" />
              {match.scheduledAt ? formatTime(match.scheduledAt) : "No time set"}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-2.5" />
              {match.venue?.name ?? "Venue TBD"}
            </span>
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-2.5" />
              {match.scorekeeper?.name ?? "No scorekeeper"}
            </span>
          </p>
        </div>
        <Link
          href={`/admin/matches/${match.id}`}
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-ink/10 px-2.5 text-[0.55rem] font-extrabold text-muted transition hover:border-purple hover:text-purple"
        >
          {match.status === "LIVE" ? (
            <>
              <Radio className="size-2.5 text-red" /> Score
            </>
          ) : (
            <>
              Open <ArrowRight className="size-2.5" />
            </>
          )}
        </Link>
      </div>

      <form
        action={scheduleMatchAction}
        className="mt-2.5 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]"
      >
        <input type="hidden" name="matchId" value={match.id} />
        <label className="text-[0.5rem] font-extrabold uppercase tracking-[0.1em] text-muted">
          Date & time
          <input
            type="datetime-local"
            name="scheduledAt"
            defaultValue={toDateTimeInput(
              match.scheduledAt ??
                (() => {
                  const start = new Date(fallbackStart);
                  start.setHours(9, 0, 0, 0);
                  return start;
                })()
            )}
            className="mt-1 h-8 w-full rounded-md border border-ink/10 bg-white px-2 text-[0.62rem] font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple"
          />
        </label>
        <label className="text-[0.5rem] font-extrabold uppercase tracking-[0.1em] text-muted">
          Venue
          <select
            name="venueId"
            defaultValue={match.venueId ?? ""}
            className="mt-1 h-8 w-full rounded-md border border-ink/10 bg-white px-1.5 text-[0.62rem] font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple"
          >
            <option value="">TBD</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.5rem] font-extrabold uppercase tracking-[0.1em] text-muted">
          Scorekeeper
          <select
            name="scorekeeperId"
            defaultValue={match.scorekeeperId ?? ""}
            className="mt-1 h-8 w-full rounded-md border border-ink/10 bg-white px-1.5 text-[0.62rem] font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple"
          >
            <option value="">Unassigned</option>
            {scorekeepers.map((scorekeeper) => (
              <option key={scorekeeper.id} value={scorekeeper.id}>
                {scorekeeper.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <SubmitButton
            size="sm"
            variant="outline"
            className="h-8 w-full px-3 text-[0.55rem]"
            pendingLabel="Saving…"
          >
            Save
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}

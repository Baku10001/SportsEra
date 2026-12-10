import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Filter,
  Medal,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
  X,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { MatchStatusChart } from "@/components/admin/charts";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Panel, PanelHeader } from "@/components/ui/surface";
import { getSportMeta, ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { getCompletedEventWinners, getLeaderboard } from "@/lib/stats";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const EXPORTS = [
  {
    type: "registrations",
    label: "Registrations",
    description: "Entries, eligibility status and seeds",
    icon: ClipboardList,
    accent: "#8B5CF6",
  },
  {
    type: "results",
    label: "Results",
    description: "Finals, scores, winners and venue",
    icon: Trophy,
    accent: "#159B60",
  },
  {
    type: "schedule",
    label: "Full schedule",
    description: "Times, venues and scorekeepers",
    icon: CalendarClock,
    accent: "#F47727",
  },
  {
    type: "teams",
    label: "Teams & captains",
    description: "Squads with roster size and status",
    icon: Users,
    accent: "#0EA5A4",
  },
  {
    type: "students",
    label: "Student registry",
    description: "Every student with eligibility flags",
    icon: FileSpreadsheet,
    accent: "#E52D55",
  },
] as const;

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const user = await requirePermission("reports.view", "/admin/reports");
  const params = await searchParams;
  const selectedEventId = params.event || undefined;
  const isCoordinator = user.role === ROLES.COORDINATOR;
  const accessScope = isCoordinator
    ? { coordinators: { some: { userId: user.id } } }
    : {};

  const allEvents = await prisma.event.findMany({
    where: { status: { notIn: ["ARCHIVED"] }, ...accessScope },
    select: { id: true, name: true },
    orderBy: { startDate: "desc" },
  });
  const assignedEventIds = allEvents.map((event) => event.id);

  const [events, leaderboard, winners] = await Promise.all([
    prisma.event.findMany({
      where: {
        status: { notIn: ["ARCHIVED"] },
        ...accessScope,
        ...(selectedEventId ? { id: selectedEventId } : {}),
      },
      include: {
        registrations: { select: { status: true } },
        matches: { select: { status: true, scheduledAt: true } },
        conflicts: {
          where: { resolved: false },
          select: { id: true, severity: true, message: true, type: true },
        },
      },
      orderBy: [{ startDate: "desc" }],
    }),
    getLeaderboard({
      eventId: selectedEventId,
      ...(!selectedEventId && isCoordinator
        ? { eventIds: assignedEventIds }
        : {}),
      limit: 8,
    }),
    getCompletedEventWinners(
      4,
      isCoordinator ? { eventIds: assignedEventIds } : undefined
    ),
  ]);

  const selected = selectedEventId
    ? allEvents.find((event) => event.id === selectedEventId)
    : null;

  const allMatches = events.flatMap((event) => event.matches);
  const completedMatches = allMatches.filter(
    (match) => match.status === "COMPLETED"
  );
  const liveMatches = allMatches.filter((match) => match.status === "LIVE");
  const unscheduled = allMatches.filter(
    (match) => match.status === "SCHEDULED" && !match.scheduledAt
  );
  const registrations = events.flatMap((event) => event.registrations);
  const confirmedRegistrations = registrations.filter(
    (registration) => registration.status === "CONFIRMED"
  );
  const conflicts = events.flatMap((event) => event.conflicts);
  const hardConflicts = conflicts.filter(
    (conflict) => conflict.severity === "HARD"
  );
  const completionRate =
    allMatches.length > 0
      ? Math.round((completedMatches.length / allMatches.length) * 100)
      : 0;

  const statusData = [
    {
      name: "Completed",
      value: completedMatches.length,
      color: "#159B60",
    },
    { name: "Live", value: liveMatches.length, color: "#E52D55" },
    {
      name: "Scheduled",
      value: allMatches.filter((match) => match.status === "SCHEDULED").length,
      color: "#8B5CF6",
    },
    {
      name: "Other",
      value: allMatches.filter((match) =>
        ["BYE", "CANCELLED", "DISPUTED"].includes(match.status)
      ).length,
      color: "#92929B",
    },
  ];

  const exportQuery = selectedEventId
    ? `?eventId=${selectedEventId}`
    : "";

  return (
    <>
      <AdminPageHeader
        eyebrow="Tournament intelligence"
        title="Reports & exports"
        description="Participation, completion and integrity metrics across the championship, with board-ready CSV exports for every desk."
        actions={
          <>
            <ButtonLink href="/admin/schedule" size="sm" variant="outline">
              <CalendarClock className="size-3.5" /> Schedule desk
            </ButtonLink>
            <ButtonLink href="/admin/audit" size="sm" variant="outline">
              <ShieldAlert className="size-3.5" /> Audit log
            </ButtonLink>
          </>
        }
      />

      <div className="mb-4 rounded-[14px] border border-ink/8 bg-white p-3">
        <form className="flex flex-wrap items-center gap-2">
          <span className="px-1 text-[0.58rem] font-extrabold uppercase tracking-[0.14em] text-muted">
            Scope
          </span>
          <select
            name="event"
            defaultValue={selectedEventId ?? ""}
            className="h-9 min-w-[200px] rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-semibold text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
          >
            <option value="">Whole championship</option>
            {allEvents.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[0.62rem] font-extrabold text-white transition hover:bg-charcoal"
          >
            <Filter className="size-3" /> Apply
          </button>
          {selectedEventId && (
            <Link
              href="/admin/reports"
              aria-label="Clear event scope"
              className="inline-flex size-9 items-center justify-center rounded-full border border-ink/12 text-muted hover:text-ink"
            >
              <X className="size-3.5" />
            </Link>
          )}
          <span className="ml-auto text-[0.6rem] font-semibold text-muted">
            {selected ? selected.name : `${events.length} active events`}
          </span>
        </form>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Confirmed entries",
            value: confirmedRegistrations.length,
            detail: `${registrations.length} total registrations`,
            icon: ClipboardList,
            accent: "#8B5CF6",
          },
          {
            label: "Matches completed",
            value: completedMatches.length,
            detail: `${allMatches.length} fixtures · ${completionRate}% complete`,
            icon: CheckCircle2,
            accent: "#159B60",
          },
          {
            label: "Awaiting a slot",
            value: unscheduled.length,
            detail: "Unscheduled scheduled-status fixtures",
            icon: CalendarClock,
            accent: "#F47727",
          },
          {
            label: "Open conflicts",
            value: conflicts.length,
            detail: `${hardConflicts.length} hard · ${
              conflicts.length - hardConflicts.length
            } warnings`,
            icon: AlertTriangle,
            accent: hardConflicts.length ? "#E52D55" : "#0EA5A4",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-[14px] border border-ink/8 bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span
                className="flex size-8 items-center justify-center rounded-lg"
                style={{ background: `${stat.accent}12`, color: stat.accent }}
              >
                <stat.icon className="size-4" />
              </span>
              <span className="numeric text-xl font-bold text-ink">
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
          <Panel>
            <PanelHeader
              title="Event performance"
              description="Completion progress, participation and integrity signals."
              action={
                <Link
                  href="/admin/events"
                  className="inline-flex items-center gap-1 text-[0.58rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                >
                  Events <ArrowUpRight className="size-2.5" />
                </Link>
              }
            />
            {events.length > 0 ? (
              <div className="divide-y divide-ink/6">
                {events.map((event) => {
                  const eventCompleted = event.matches.filter(
                    (match) => match.status === "COMPLETED"
                  ).length;
                  const eventLive = event.matches.filter(
                    (match) => match.status === "LIVE"
                  ).length;
                  const eventRate =
                    event.matches.length > 0
                      ? Math.round(
                          (eventCompleted / event.matches.length) * 100
                        )
                      : 0;
                  const confirmed = event.registrations.filter(
                    (registration) => registration.status === "CONFIRMED"
                  ).length;
                  const reason = event.conflicts.filter(
                    (conflict) => conflict.severity === "HARD"
                  ).length;
                  return (
                    <div key={event.id} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                              background: getSportMeta(event.sport).accent,
                            }}
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/admin/events/${event.id}`}
                              className="block truncate text-xs font-extrabold text-ink hover:underline"
                            >
                              {event.name}
                            </Link>
                            <p className="text-[0.55rem] text-muted">
                              {event.sport} · ends {formatDate(event.endDate)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {eventLive > 0 && (
                            <Badge tone="red" dot>
                              {eventLive} live
                            </Badge>
                          )}
                          {reason > 0 && (
                            <Badge tone="red">{reason} conflicts</Badge>
                          )}
                          <Badge
                            tone={
                              event.status === "ONGOING"
                                ? "green"
                                : event.status === "COMPLETED"
                                  ? "purple"
                                  : "muted"
                            }
                          >
                            {event.status.toLowerCase()}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-3 text-[0.58rem]">
                        <div>
                          <p className="text-muted">Entries</p>
                          <p className="numeric font-bold text-ink">
                            {confirmed}
                            <span className="text-muted">
                              /{event.registrations.length}
                            </span>
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">Matches</p>
                          <p className="numeric font-bold text-ink">
                            {eventCompleted}
                            <span className="text-muted">
                              /{event.matches.length}
                            </span>
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">Complete</p>
                          <p className="numeric font-bold text-ink">{eventRate}%</p>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/6">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-purple to-purple-hi"
                          style={{ width: `${eventRate}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4">
                <EmptyState
                  title="No events in this scope"
                  description="Create or publish an event to start collecting participation data."
                  compact
                />
              </div>
            )}
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Top performers"
                description={
                  selected ? selected.name : "Championship-wide win table"
                }
              />
              <div className="divide-y divide-ink/6">
                {leaderboard.map((row, index) => (
                  <div
                    key={row.key}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <span
                      className={cn(
                        "numeric flex size-6 shrink-0 items-center justify-center rounded-md text-[0.58rem] font-bold",
                        index === 0
                          ? "bg-orange/15 text-[#b3510f]"
                          : index === 1
                            ? "bg-ink/8 text-ink/60"
                            : index === 2
                              ? "bg-orange/10 text-orange"
                              : "bg-ink/5 text-muted"
                      )}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.66rem] font-extrabold text-ink">
                        {row.name}
                      </p>
                      <p className="truncate text-[0.52rem] text-muted">
                        {row.eventNames.slice(0, 2).join(" · ") || "—"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="numeric text-[0.66rem] font-bold text-ink">
                        {row.points} pts
                      </p>
                      <p className="text-[0.5rem] text-muted">
                        {row.wins}W · {row.losses}L
                      </p>
                    </div>
                  </div>
                ))}
                {leaderboard.length === 0 && (
                  <div className="px-4 py-8 text-center text-[0.6rem] text-muted">
                    No completed matches in this scope yet.
                  </div>
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHeader
                title="Match status"
                description="Distribution across the selected scope."
              />
              <div className="p-4">
                <MatchStatusChart data={statusData} />
              </div>
            </Panel>
          </div>

          <Panel>
            <PanelHeader
              title="Championship winners"
              description="Latest completed events and their finals."
            />
            <div className="divide-y divide-ink/6">
              {winners.map((winner) => (
                <div
                  key={`${winner.eventSlug}-${winner.winner}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-orange/10 text-orange">
                      <Medal className="size-4" />
                    </span>
                    <div>
                      <p className="text-[0.66rem] font-extrabold text-ink">
                        {winner.winner}
                      </p>
                      <p className="text-[0.55rem] text-muted">
                        {winner.eventName} · runner-up {winner.runnerUp}
                      </p>
                    </div>
                  </div>
                  <span className="numeric rounded-full bg-paper px-2.5 py-1 text-[0.58rem] font-bold text-ink/70">
                    {winner.score}
                  </span>
                </div>
              ))}
              {winners.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.6rem] text-muted">
                  Winners appear once a final result is confirmed.
                </p>
              )}
            </div>
          </Panel>

          {conflicts.length > 0 && (
            <Panel className="border-red/15">
              <PanelHeader
                title={
                  <span className="inline-flex items-center gap-2 text-red">
                    <AlertTriangle className="size-4" /> Open integrity issues
                  </span>
                }
                description="Unresolved scheduling findings in this scope."
              />
              <div className="divide-y divide-ink/6">
                {conflicts.slice(0, 10).map((conflict) => (
                  <div
                    key={conflict.id}
                    className="flex items-start justify-between gap-3 px-4 py-2.5"
                  >
                    <p className="text-[0.62rem] leading-relaxed text-ink/75">
                      {conflict.message}
                    </p>
                    <Badge
                      tone={conflict.severity === "HARD" ? "red" : "orange"}
                    >
                      {conflict.severity}
                    </Badge>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Exports"
              description={
                selected
                  ? `Scoped to ${selected.name}`
                  : "Whole championship dataset"
              }
            />
            <div className="divide-y divide-ink/6">
              {EXPORTS.map((entry) => (
                <a
                  key={entry.type}
                  href={`/admin/reports/export/${entry.type}${exportQuery}`}
                  className="group flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-paper/60"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex size-8 items-center justify-center rounded-lg"
                      style={{
                        background: `${entry.accent}12`,
                        color: entry.accent,
                      }}
                    >
                      <entry.icon className="size-4" />
                    </span>
                    <div>
                      <p className="text-[0.66rem] font-extrabold text-ink">
                        {entry.label}
                      </p>
                      <p className="text-[0.55rem] text-muted">
                        {entry.description}
                      </p>
                    </div>
                  </div>
                  <Download className="size-3.5 text-muted transition group-hover:text-purple" />
                </a>
              ))}
            </div>
            <p className="border-t border-ink/6 px-4 py-2.5 text-[0.55rem] leading-relaxed text-muted">
              CSV files open in Excel, Sheets or any spreadsheet tool. The event
              scope applies to event-based exports.
            </p>
          </Panel>

          <Panel>
            <PanelHeader
              title="Data quality"
              description="What to fix before the next round."
            />
            <div className="space-y-2.5 p-4">
              {[
                {
                  label: "Unscheduled fixtures",
                  value: unscheduled.length,
                  good: unscheduled.length === 0,
                },
                {
                  label: "Hard conflicts",
                  value: hardConflicts.length,
                  good: hardConflicts.length === 0,
                },
                {
                  label: "Pending entries",
                  value: registrations.filter(
                    (registration) => registration.status === "PENDING"
                  ).length,
                  good:
                    registrations.filter(
                      (registration) => registration.status === "PENDING"
                    ).length === 0,
                },
                {
                  label: "Completion",
                  value: `${completionRate}%`,
                  good: completionRate === 100,
                },
              ].map((check) => (
                <div
                  key={check.label}
                  className="flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-[0.62rem]"
                >
                  <span className="font-semibold text-ink/70">{check.label}</span>
                  <span
                    className={cn(
                      "numeric font-bold",
                      check.good ? "text-green" : "text-orange"
                    )}
                  >
                    {check.value}
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          <div className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-purple/10 text-purple">
                <BarChart3 className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">Report cadence</p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                  Numbers come directly from the live database — no manual
                  spreadsheets. Export before each awards ceremony for the
                  official record.
                </p>
              </div>
            </div>
          </div>

          {selected && (
            <div className="rounded-[14px] border border-ink/8 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="flex size-8 items-center justify-center rounded-lg bg-green/10 text-green">
                  <Swords className="size-4" />
                </span>
                <Badge tone="green">Event scoped</Badge>
              </div>
              <p className="mt-3 text-xs font-extrabold text-ink">
                {selected.name}
              </p>
              <p className="mt-0.5 text-[0.6rem] text-muted">
                {allMatches.length} fixtures · {confirmedRegistrations.length}{" "}
                confirmed entries
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

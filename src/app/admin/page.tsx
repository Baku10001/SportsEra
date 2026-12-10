import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  Plus,
  Radio,
  ShieldAlert,
  Swords,
  Trophy,
  Upload,
  Users,
} from "lucide-react";

import { ActivityChart, MatchStatusChart, ParticipationChart } from "@/components/admin/charts";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Panel, PanelHeader } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/permissions";
import { getSportMeta } from "@/lib/constants";
import { formatDate, formatTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { cn, dayKey } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireAdmin("/admin");
  const now = new Date();

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const weekStart = new Date(startOfToday);
  weekStart.setDate(weekStart.getDate() - 6);

  const [
    eventCounts,
    studentCount,
    pendingStudents,
    teamCount,
    registrationCount,
    pendingRegistrations,
    matchCounts,
    unresolvedConflicts,
    liveMatches,
    upcomingMatches,
    recentLogs,
    events,
    weekMatches,
    placeholderCount,
  ] = await Promise.all([
    prisma.event.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.student.count({ where: { active: true } }),
    prisma.student.count({ where: { eligibility: "PENDING" } }),
    prisma.team.count({ where: { status: { in: ["CONFIRMED", "REGISTERED"] } } }),
    prisma.registration.count({ where: { status: "CONFIRMED" } }),
    prisma.registration.count({ where: { status: "PENDING" } }),
    prisma.match.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.conflictRecord.count({ where: { resolved: false, severity: "HARD" } }),
    prisma.match.findMany({
      where: { status: "LIVE" },
      include: {
        event: { select: { name: true, slug: true, sport: true } },
        venue: { select: { name: true } },
        participants: {
          include: {
            team: { select: { name: true } },
            student: { select: { fullName: true } },
          },
        },
      },
      orderBy: { scheduledAt: "asc" },
      take: 4,
    }),
    prisma.match.findMany({
      where: { status: "SCHEDULED", scheduledAt: { gte: now } },
      include: {
        event: { select: { name: true, slug: true, sport: true } },
        venue: { select: { name: true } },
        participants: {
          include: {
            team: { select: { name: true } },
            student: { select: { fullName: true } },
          },
        },
      },
      orderBy: { scheduledAt: "asc" },
      take: 6,
    }),
    prisma.auditLog.findMany({
      include: { user: { select: { name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.event.findMany({
      where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
      include: {
        venue: { select: { name: true } },
        matches: { select: { status: true } },
        _count: {
          select: {
            registrations: true,
            teams: true,
            conflicts: { where: { resolved: false, severity: "HARD" } },
          },
        },
      },
      orderBy: [{ status: "asc" }, { startDate: "asc" }],
    }),
    prisma.match.findMany({
      where: {
        scheduledAt: { gte: weekStart, lt: new Date(startOfToday.getTime() + 86_400_000) },
      },
      select: { scheduledAt: true, completedAt: true, status: true },
    }),
    prisma.event.count(),
  ]);

  const statusCount = (status: string) =>
    matchCounts.find((row) => row.status === status)?._count._all ?? 0;
  const eventStatus = (status: string) =>
    eventCounts.find((row) => row.status === status)?._count._all ?? 0;

  const live = statusCount("LIVE");
  const scheduled = statusCount("SCHEDULED");
  const completed = statusCount("COMPLETED");
  const totalMatches = live + scheduled + completed + statusCount("BYE") + statusCount("CANCELLED");
  const completionRate = totalMatches
    ? Math.round((completed / totalMatches) * 100)
    : 0;

  const participation = [...events]
    .sort((a, b) => {
      const aEntries = a.participantType === "TEAM" ? a._count.teams : a._count.registrations;
      const bEntries = b.participantType === "TEAM" ? b._count.teams : b._count.registrations;
      return bEntries - aEntries;
    })
    .slice(0, 8)
    .map((event) => ({
      name: event.name.replace(/ (Championship|League|Cup|Open|Classic|Clash|Battle)$/i, ""),
      entries: event.participantType === "TEAM" ? event._count.teams : event._count.registrations,
      accent: getSportMeta(event.sport).accent,
    }));

  const activityData = Array.from({ length: 7 }).map((_, index) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + index);
    const key = dayKey(date);
    const dayMatches = weekMatches.filter(
      (match) =>
        (match.scheduledAt && dayKey(match.scheduledAt) === key) ||
        (match.completedAt && dayKey(match.completedAt) === key)
    );
    return {
      day: date.toLocaleDateString("en-IN", { weekday: "short" }),
      completed: dayMatches.filter((match) => match.status === "COMPLETED").length,
      scheduled: dayMatches.filter((match) => match.status === "SCHEDULED").length,
    };
  });

  const matchChart = [
    { name: "Live", value: live, color: "#E52D55" },
    { name: "Scheduled", value: scheduled, color: "#8B5CF6" },
    { name: "Completed", value: completed, color: "#159B60" },
    { name: "Other", value: totalMatches - live - scheduled - completed, color: "#D5D5DC" },
  ].filter((item) => item.value > 0);

  const dayNumber = (() => {
    const active = events.find((event) => event.status === "ONGOING") ?? events[0];
    if (!active) return null;
    const start = new Date(active.startDate);
    start.setHours(0, 0, 0, 0);
    const diff = Math.floor((now.getTime() - start.getTime()) / 86_400_000) + 1;
    return Math.max(1, diff);
  })();

  const conflictEvents = events
    .filter((event) => event._count.conflicts > 0)
    .sort((a, b) => b._count.conflicts - a._count.conflicts);

  return (
    <>
      <AdminPageHeader
        eyebrow={`ASTRA CUP 2026 · Day ${dayNumber ?? "—"}`}
        title={
          <>
            Good {now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening"},{" "}
            {user.name.split(" ")[0]}.
          </>
        }
        description={
          <>
            {live > 0 ? (
              <>
                <span className="font-bold text-red">{live} matches live right now.</span>{" "}
              </>
            ) : (
              "No matches are live at this moment. "
            )}
            {unresolvedConflicts > 0
              ? `${unresolvedConflicts} hard scheduling ${
                  unresolvedConflicts === 1 ? "conflict needs" : "conflicts need"
                } your attention.`
              : "The schedule is conflict-free."}
          </>
        }
        actions={
          <>
            <ButtonLink href="/admin/events/new" size="sm">
              <Plus className="size-3.5" /> New event
            </ButtonLink>
            <ButtonLink href="/admin/schedule" size="sm" variant="outline">
              <CalendarClock className="size-3.5" /> Schedule desk
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Championship events"
          value={events.length}
          detail={`${eventStatus("ONGOING")} ongoing · ${eventStatus("PUBLISHED")} published · ${placeholderCount - events.length > 0 ? placeholderCount - events.length : 0} in draft`}
          icon={Trophy}
          accent="#8B5CF6"
          href="/admin/events"
        />
        <StatCard
          label="Confirmed entries"
          value={registrationCount}
          detail={`${pendingRegistrations} awaiting review · ${teamCount} teams active`}
          icon={ClipboardList}
          accent="#159B60"
          href="/admin/registrations"
        />
        <StatCard
          label="Student athletes"
          value={studentCount}
          detail={`${pendingStudents} eligibility checks pending`}
          icon={GraduationCap}
          accent="#F47727"
          href="/admin/students"
        />
        <StatCard
          label="Matches completed"
          value={completed}
          detail={`${completionRate}% of ${totalMatches} fixtures scored`}
          icon={Swords}
          accent="#E52D55"
          href="/admin/matches"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel>
          <PanelHeader
            title="Match activity"
            description="Scheduled and completed fixtures over the last seven days."
            action={
              <div className="flex items-center gap-3 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-purple-hi" /> Completed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-orange" /> Scheduled
                </span>
              </div>
            }
          />
          <div className="p-4">
            <ActivityChart data={activityData} />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Match status" description="Live operational snapshot." />
          <div className="p-5">
            {matchChart.length > 0 ? (
              <MatchStatusChart data={matchChart} />
            ) : (
              <EmptyState
                title="No matches yet"
                description="Generate fixtures from an event to populate the competition."
                compact
              />
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Panel>
          <PanelHeader
            title={
              <span className="inline-flex items-center gap-2">
                <Radio className={cn("size-3.5", live ? "text-red" : "text-muted")} /> Live now
              </span>
            }
            description={live ? "Scores update as scorekeepers submit them." : "No matches in progress."}
            action={
              <Link
                href="/admin/matches"
                className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
              >
                Score desk
              </Link>
            }
          />
          {liveMatches.length > 0 ? (
            <div className="divide-y divide-ink/6">
              {liveMatches.map((match) => {
                const meta = getSportMeta(match.event.sport);
                const home = match.participants.find((p) => p.side === "HOME");
                const away = match.participants.find((p) => p.side === "AWAY");
                return (
                  <Link
                    key={match.id}
                    href={`/admin/matches/${match.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[0.55rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                        <span className="size-1.5 rounded-full" style={{ background: meta.accent }} />
                        {match.event.name}
                      </p>
                      <p className="mt-1 truncate text-sm font-extrabold text-ink">
                        {home?.team?.name ?? home?.student?.fullName ?? "TBD"}{" "}
                        <span className="text-muted">vs</span>{" "}
                        {away?.team?.name ?? away?.student?.fullName ?? "TBD"}
                      </p>
                      <p className="mt-0.5 text-[0.58rem] text-muted">
                        {match.venue?.name ?? "Venue TBD"} ·{" "}
                        {match.scheduledAt ? formatTime(match.scheduledAt) : "Time TBD"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="numeric text-xl font-bold text-ink">
                        {match.homeScore ?? 0} : {match.awayScore ?? 0}
                      </span>
                      <Badge tone="red" dot>
                        Live
                      </Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="px-5 pb-5">
              <EmptyState
                title="No live matches"
                description="The next fixtures are queued below. Starting a match from the scoring desk will update this panel instantly."
                compact
              />
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title={
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="size-3.5 text-red" /> Conflicts needing action
              </span>
            }
            action={
              <Link
                href="/admin/schedule?conflicts=1"
                className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
              >
                Resolve
              </Link>
            }
          />
          {conflictEvents.length > 0 ? (
            <div className="divide-y divide-ink/6">
              {conflictEvents.slice(0, 5).map((event) => (
                <Link
                  key={event.id}
                  href={`/admin/schedule?event=${event.id}&conflicts=1`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-paper"
                >
                  <div>
                    <p className="text-xs font-extrabold text-ink">{event.name}</p>
                    <p className="mt-0.5 text-[0.58rem] text-muted">
                      {event.venue?.name ?? "Venue TBD"} · {formatDate(event.startDate)}
                    </p>
                  </div>
                  <Badge tone="red">
                    {event._count.conflicts} hard
                  </Badge>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-5 pb-5">
              <EmptyState
                title="No unresolved conflicts"
                description="Every scheduled match is clear of venue, team and athlete double-bookings."
                compact
              />
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Panel>
          <PanelHeader
            title="Event progress"
            description="Completion and participation across the championship."
            action={
              <Link
                href="/admin/events"
                className="inline-flex items-center gap-1 text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
              >
                All events <ArrowRight className="size-3" />
              </Link>
            }
          />
          <div className="divide-y divide-ink/6">
            {events.map((event) => {
              const entries =
                event.participantType === "TEAM"
                  ? event._count.teams
                  : event._count.registrations;
              const finished = event.matches.filter(
                (match) => match.status === "COMPLETED"
              ).length;
              const progress = event.matches.length
                ? Math.round((finished / event.matches.length) * 100)
                : 0;
              const meta = getSportMeta(event.sport);
              return (
                <Link
                  key={event.id}
                  href={`/admin/events/${event.id}`}
                  className="group px-5 py-3.5 transition hover:bg-paper"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: meta.accent }}
                      />
                      <span className="truncate text-xs font-extrabold text-ink">
                        {event.name}
                      </span>
                      <Badge
                        tone={
                          event.status === "ONGOING"
                            ? "red"
                            : event.status === "COMPLETED"
                              ? "green"
                              : "muted"
                        }
                      >
                        {event.status === "ONGOING"
                          ? "Live"
                          : event.status === "COMPLETED"
                            ? "Completed"
                            : "Published"}
                      </Badge>
                    </div>
                    <span className="numeric shrink-0 text-[0.6rem] text-muted">
                      {entries} entries · {progress}% played
                    </span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink/6">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${progress}%`, background: meta.accent }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Recent activity"
            description="Latest staff actions in the audit trail."
            action={
              <Link
                href="/admin/audit"
                className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
              >
                Full log
              </Link>
            }
          />
          <div className="divide-y divide-ink/6">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-purple/8 text-purple">
                  <Activity className="size-3" />
                </span>
                <div className="min-w-0">
                  <p className="text-[0.7rem] font-bold text-ink">
                    {log.action.replaceAll(".", " · ")}
                  </p>
                  <p className="mt-0.5 truncate text-[0.58rem] text-muted">
                    {log.user?.name ?? "System"} · {log.entity}
                    {log.entityId ? ` · ${log.entityId.slice(0, 8)}` : ""}
                  </p>
                </div>
                <span className="ml-auto shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.08em] text-muted/60">
                  {formatTime(log.createdAt)}
                </span>
              </div>
            ))}
            {recentLogs.length === 0 && (
              <p className="px-5 py-8 text-center text-xs text-muted">
                Staff actions will appear here as the tournament runs.
              </p>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Panel>
          <PanelHeader
            title="Participation"
            description="Confirmed entries per event."
            action={
              <Link
                href="/admin/reports"
                className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
              >
                Reports
              </Link>
            }
          />
          <div className="p-4">
            {participation.length > 0 ? (
              <ParticipationChart data={participation} />
            ) : (
              <EmptyState title="No entries yet" compact />
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Next up"
            description="The next scheduled fixtures across all venues."
            action={
              <Link
                href="/admin/schedule"
                className="inline-flex items-center gap-1 text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
              >
                Schedule <ArrowRight className="size-3" />
              </Link>
            }
          />
          <div className="divide-y divide-ink/6">
            {upcomingMatches.map((match) => {
              const meta = getSportMeta(match.event.sport);
              const home = match.participants.find((p) => p.side === "HOME");
              const away = match.participants.find((p) => p.side === "AWAY");
              return (
                <Link
                  key={match.id}
                  href={`/admin/schedule?match=${match.id}`}
                  className="flex items-center gap-3 px-5 py-3 transition hover:bg-paper"
                >
                  <span className="numeric w-12 shrink-0 text-[0.58rem] font-bold text-muted">
                    {match.scheduledAt ? formatTime(match.scheduledAt) : "TBD"}
                  </span>
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: meta.accent }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.7rem] font-extrabold text-ink">
                      {home?.team?.name ?? home?.student?.fullName ?? "TBD"}{" "}
                      <span className="text-muted">vs</span>{" "}
                      {away?.team?.name ?? away?.student?.fullName ?? "TBD"}
                    </p>
                    <p className="truncate text-[0.55rem] text-muted">
                      {match.event.name} · Round {match.round} · {match.venue?.name ?? "Venue TBD"}
                    </p>
                  </div>
                  <ArrowRight className="size-3 shrink-0 text-muted" />
                </Link>
              );
            })}
            {upcomingMatches.length === 0 && (
              <div className="px-5 pb-5">
                <EmptyState
                  title="No upcoming fixtures"
                  description="Schedule matches from the schedule desk to fill this list."
                  compact
                />
              </div>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Link
          href="/admin/imports"
          className="group flex items-center gap-3 rounded-xl border border-ink/8 bg-white p-4 transition hover:border-ink/20"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-green/10 text-green">
            <Upload className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink">Import students & teams</p>
            <p className="truncate text-[0.58rem] text-muted">CSV or XLSX with validation preview</p>
          </div>
        </Link>
        <Link
          href="/admin/registrations"
          className="group flex items-center gap-3 rounded-xl border border-ink/8 bg-white p-4 transition hover:border-ink/20"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-orange/10 text-orange">
            <AlertTriangle className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink">
              {pendingRegistrations} registrations pending
            </p>
            <p className="truncate text-[0.58rem] text-muted">Review eligibility and approve entries</p>
          </div>
        </Link>
        <Link
          href="/admin/reports"
          className="group flex items-center gap-3 rounded-xl border border-ink/8 bg-white p-4 transition hover:border-ink/20"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-purple/10 text-purple">
            <Users className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink">Participation report</p>
            <p className="truncate text-[0.58rem] text-muted">Students, teams and department breakdown</p>
          </div>
        </Link>
      </div>
    </>
  );
}

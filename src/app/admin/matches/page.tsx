import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Filter,
  MapPin,
  Radio,
  Search,
  ShieldAlert,
  Swords,
  UserRound,
  X,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { getSportMeta, ROLES } from "@/lib/constants";
import { formatDate, formatTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type MatchSearch = {
  event?: string;
  status?: string;
  q?: string;
  error?: string;
};

export default async function AdminMatchesPage({
  searchParams,
}: {
  searchParams: Promise<MatchSearch>;
}) {
  const user = await requireUser("/admin/matches");
  const params = await searchParams;
  const q = params.q?.trim();

  const isScorekeeper = user.role === ROLES.SCOREKEEPER;
  const isCoordinator = user.role === ROLES.COORDINATOR;

  const scopeWhere: Prisma.MatchWhereInput = isScorekeeper
    ? { OR: [{ scorekeeperId: user.id }, { scorekeeperId: null }] }
    : isCoordinator
      ? { event: { coordinators: { some: { userId: user.id } } } }
      : {};

  const [matches, events, statusGroups] = await Promise.all([
    prisma.match.findMany({
      where: {
        AND: [
          scopeWhere,
          ...(params.event ? [{ eventId: params.event }] : []),
          ...(params.status ? [{ status: params.status }] : []),
          ...(q
            ? [
                {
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
                } satisfies Prisma.MatchWhereInput,
              ]
            : []),
        ],
      },
      include: {
        event: {
          select: {
            id: true,
            name: true,
            slug: true,
            sport: true,
            format: true,
            participantType: true,
          },
        },
        venue: { select: { name: true } },
        scorekeeper: { select: { id: true, name: true } },
        participants: {
          include: {
            team: { select: { id: true, name: true } },
            student: { select: { id: true, fullName: true } },
          },
        },
        _count: { select: { conflicts: { where: { resolved: false } } } },
      },
      orderBy: [{ scheduledAt: "asc" }, { round: "asc" }, { matchNumber: "asc" }],
      take: 400,
    }),
    prisma.event.findMany({
      where: isCoordinator
        ? { coordinators: { some: { userId: user.id } } }
        : { status: { notIn: ["ARCHIVED"] } },
      select: { id: true, name: true },
      orderBy: { startDate: "desc" },
    }),
    prisma.match.groupBy({
      by: ["status"],
      where: scopeWhere,
      _count: { _all: true },
    }),
  ]);

  const countFor = (status: string) =>
    statusGroups.find((row) => row.status === status)?._count._all ?? 0;

  const live = matches.filter((match) => match.status === "LIVE");
  const upcoming = matches
    .filter((match) => match.status === "SCHEDULED")
    .sort((a, b) => {
      if (!a.scheduledAt) return 1;
      if (!b.scheduledAt) return -1;
      return a.scheduledAt.getTime() - b.scheduledAt.getTime();
    });
  const completed = matches
    .filter((match) => match.status === "COMPLETED")
    .sort((a, b) => {
      if (!a.completedAt) return 1;
      if (!b.completedAt) return -1;
      return b.completedAt.getTime() - a.completedAt.getTime();
    })
    .slice(0, 20);
  const other = matches.filter((match) =>
    ["CANCELLED", "DISPUTED", "BYE"].includes(match.status)
  );

  return (
    <>
      <AdminPageHeader
        eyebrow={isScorekeeper ? "Scoring desk" : "Match operations"}
        title={isScorekeeper ? "My matches" : "Matches & scoring"}
        description={
          isScorekeeper
            ? "Matches assigned to you, plus unclaimed fixtures. Start a match to claim it, keep the score live, then confirm the final result."
            : "Run live scoring, confirm winners, advance brackets and correct results with a full audit trail."
        }
        actions={
          isScorekeeper ? (
            <ButtonLink href="/admin/schedule" size="sm" variant="outline">
              <CalendarClock className="size-3.5" /> Schedule
            </ButtonLink>
          ) : (
            <>
              <ButtonLink href="/admin/schedule" size="sm" variant="outline">
                <CalendarClock className="size-3.5" /> Schedule desk
              </ButtonLink>
              <ButtonLink href="/admin/reports" size="sm">
                <CheckCircle2 className="size-3.5" /> Results report
              </ButtonLink>
            </>
          )
        }
      />

      {params.error && (
        <div className="mb-4 rounded-xl border border-red/20 bg-red/5 px-4 py-3 text-xs font-semibold text-red">
          {params.error}
        </div>
      )}

      {isScorekeeper && (
        <div className="mb-4 rounded-xl border border-purple/15 bg-purple/[0.04] px-4 py-3 text-[0.68rem] font-semibold leading-relaxed text-ink/70">
          You can score any unassigned fixture and it will be claimed under your
          account. Only admins can change a confirmed result or reschedule a match.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Live now",
            value: countFor("LIVE"),
            detail: "Scores updating in real time",
            icon: Radio,
            accent: "#E52D55",
          },
          {
            label: "Scheduled",
            value: countFor("SCHEDULED"),
            detail: "Awaiting a scorekeeper",
            icon: Clock3,
            accent: "#8B5CF6",
          },
          {
            label: "Completed",
            value: countFor("COMPLETED"),
            detail: "Confirmed results",
            icon: CheckCircle2,
            accent: "#159B60",
          },
          {
            label: "Conflicts",
            value: matches.reduce((sum, match) => sum + match._count.conflicts, 0),
            detail: "Unresolved on these matches",
            icon: ShieldAlert,
            accent: "#F47727",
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
              <span className="numeric text-xl font-bold text-ink">{stat.value}</span>
            </div>
            <p className="mt-3 text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
              {stat.label}
            </p>
            <p className="mt-0.5 text-[0.6rem] text-muted/80">{stat.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[14px] border border-ink/8 bg-white p-4">
        <form className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search matches</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search event, venue, team or player…"
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper pl-9 pr-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            />
          </label>
          <label>
            <span className="sr-only">Event</span>
            <select
              name="event"
              defaultValue={params.event ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All events</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select
              name="status"
              defaultValue={params.status ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All statuses</option>
              <option value="LIVE">Live</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="DISPUTED">Disputed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="BYE">Byes</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
            >
              <Filter className="size-3" /> Filter
            </button>
            {(params.q || params.event || params.status) && (
              <Link
                href="/admin/matches"
                aria-label="Clear filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 text-muted hover:border-ink/30 hover:text-ink"
              >
                <X className="size-3.5" />
              </Link>
            )}
          </div>
        </form>
      </div>

      <div className="mt-4 space-y-4">
        <Section
          title="Live now"
          description="Scores update as they are submitted."
          icon={Radio}
          tone="red"
          count={live.length}
        >
          {live.map((match) => (
            <MatchRow key={match.id} match={match} />
          ))}
          {live.length === 0 && (
            <p className="px-4 py-6 text-center text-xs text-muted">
              No matches are live right now.
            </p>
          )}
        </Section>

        <Section
          title="Upcoming fixtures"
          description="Scheduled matches awaiting a result."
          icon={Clock3}
          tone="purple"
          count={upcoming.length}
        >
          {upcoming.slice(0, 40).map((match) => (
            <MatchRow key={match.id} match={match} />
          ))}
          {upcoming.length === 0 && (
            <p className="px-4 py-6 text-center text-xs text-muted">
              No scheduled fixtures match this view.
            </p>
          )}
          {upcoming.length > 40 && (
            <p className="border-t border-ink/6 px-4 py-3 text-center text-[0.6rem] text-muted">
              Showing the next 40 fixtures. Filter by event for the full list.
            </p>
          )}
        </Section>

        {completed.length > 0 && (
          <Section
            title="Recent results"
            description="Confirmed finals, newest first."
            icon={CheckCircle2}
            tone="green"
            count={completed.length}
          >
            {completed.map((match) => (
              <MatchRow key={match.id} match={match} />
            ))}
          </Section>
        )}

        {other.length > 0 && (
          <Section
            title="Cancelled, disputed & byes"
            description="Matches outside the active draw."
            icon={ShieldAlert}
            tone="muted"
            count={other.length}
          >
            {other.slice(0, 20).map((match) => (
              <MatchRow key={match.id} match={match} />
            ))}
          </Section>
        )}

        {matches.length === 0 && (
          <EmptyState
            title="No matches found"
            description={
              isScorekeeper
                ? "No fixtures are assigned to you yet. Check back when the schedule is published."
                : "Generate fixtures from an event workspace to populate the scoring desk."
            }
            action={
              !isScorekeeper ? (
                <ButtonLink href="/admin/events" size="sm">
                  <Swords className="size-3.5" /> Open events
                </ButtonLink>
              ) : undefined
            }
          />
        )}
      </div>
    </>
  );
}

type MatchRowData = {
  id: string;
  round: number;
  matchNumber: number;
  status: string;
  scheduledAt: Date | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerSide: string | null;
  event: { id: string; name: string; sport: string };
  venue: { name: string } | null;
  scorekeeper: { id: string; name: string } | null;
  participants: Array<{
    side: string;
    team: { id: string; name: string } | null;
    student: { id: string; fullName: string } | null;
  }>;
  _count: { conflicts: number };
};

function MatchRow({ match }: { match: MatchRowData }) {
  const home = match.participants.find((participant) => participant.side === "HOME");
  const away = match.participants.find((participant) => participant.side === "AWAY");
  const homeName = home?.team?.name ?? home?.student?.fullName ?? "TBD";
  const awayName = away?.team?.name ?? away?.student?.fullName ?? "TBD";
  const meta = getSportMeta(match.event.sport);
  const isLive = match.status === "LIVE";

  return (
    <Link
      href={`/admin/matches/${match.id}`}
      className="group flex flex-wrap items-center gap-3 border-b border-ink/6 px-4 py-3 last:border-0 hover:bg-paper/70"
    >
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white"
        style={{ background: meta.accent }}
      >
        <Swords className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-[0.55rem] font-extrabold uppercase tracking-[0.1em] text-muted">
            {match.event.name}
          </span>
          <span className="font-mono text-[0.5rem] text-muted/70">
            R{match.round} M{match.matchNumber}
          </span>
          {match._count.conflicts > 0 && (
            <Badge tone="red">{match._count.conflicts} conflicts</Badge>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs font-extrabold text-ink">
          {homeName} <span className="font-medium text-muted">vs</span> {awayName}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.55rem] text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-2.5" />
            {match.scheduledAt
              ? `${formatDate(match.scheduledAt)} · ${formatTime(match.scheduledAt)}`
              : "No time set"}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-2.5" />
            {match.venue?.name ?? "Venue TBD"}
          </span>
          <span className="inline-flex items-center gap-1">
            <UserRound className="size-2.5" />
            {match.scorekeeper?.name ?? "Unassigned"}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-3">
        {["LIVE", "COMPLETED"].includes(match.status) ? (
          <span
            className={cn(
              "numeric text-lg font-bold",
              isLive ? "text-ink" : "text-ink/70"
            )}
          >
            {match.homeScore ?? 0} : {match.awayScore ?? 0}
          </span>
        ) : (
          <span className="font-mono text-[0.55rem] font-bold uppercase tracking-[0.1em] text-muted">
            {match.status === "BYE" ? "Bye" : "—"}
          </span>
        )}
        <Badge
          tone={
            match.status === "LIVE"
              ? "red"
              : match.status === "COMPLETED"
                ? "green"
                : match.status === "SCHEDULED"
                  ? "purple"
                  : "muted"
          }
          dot={isLive}
        >
          {match.status === "COMPLETED" ? "Final" : match.status.toLowerCase()}
        </Badge>
        <ArrowUpRight className="size-3.5 text-muted transition group-hover:text-purple" />
      </div>
    </Link>
  );
}

function Section({
  title,
  description,
  icon: Icon,
  tone,
  count,
  children,
}: {
  title: string;
  description: string;
  icon: typeof Radio;
  tone: "red" | "purple" | "green" | "muted";
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-ink/8 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/8 bg-paper px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-lg",
              tone === "red"
                ? "bg-red/10 text-red"
                : tone === "purple"
                  ? "bg-purple/10 text-purple"
                  : tone === "green"
                    ? "bg-green/10 text-green"
                    : "bg-ink/5 text-muted"
            )}
          >
            <Icon className="size-3.5" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-ink">{title}</p>
            <p className="text-[0.55rem] text-muted">{description}</p>
          </div>
        </div>
        <span className="numeric rounded-full bg-white px-2.5 py-1 text-[0.55rem] font-bold text-muted">
          {count}
        </span>
      </div>
      {children}
    </div>
  );
}

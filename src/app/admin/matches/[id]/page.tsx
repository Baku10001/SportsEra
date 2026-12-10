import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  History,
  MapPin,
  RefreshCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Swords,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";

import {
  assignMatchScorekeeperAction,
  cancelMatchAction,
  correctScoreAction,
  resetMatchAction,
  saveMatchNotesAction,
} from "@/actions/admin/matches";
import { ConfirmSubmit } from "@/components/admin/confirm-button";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ScoreConsole } from "@/components/admin/score-console";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { getSportMeta } from "@/lib/constants";
import { formatDateTime, formatTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireMatchAccess } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const BANNERS: Record<string, string> = {
  started: "Match started. Live scoring is now open.",
  saved: "Live score saved and broadcast to the public scoreboard.",
  completed: "Result confirmed. The winner has advanced to the next round.",
  corrected: "Result corrected and recorded in the score history.",
  reset: "Match reset to scheduled. Scores and advancement were cleared.",
  cancelled: "Match cancelled.",
  assigned: "Scorekeeper assignment updated.",
  notes: "Match notes saved.",
};

export default async function AdminMatchDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string } & Record<string, string>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { user } = await requireMatchAccess(id);

  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          slug: true,
          sport: true,
          format: true,
          participantType: true,
          status: true,
        },
      },
      venue: { select: { id: true, name: true } },
      scorekeeper: { select: { id: true, name: true } },
      participants: {
        include: {
          team: {
            select: {
              id: true,
              name: true,
              _count: { select: { members: true } },
            },
          },
          student: { select: { id: true, fullName: true, studentId: true } },
        },
      },
      scoreHistory: {
        include: { changedBy: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
      conflicts: {
        where: { resolved: false },
        select: { id: true, severity: true, message: true },
      },
    },
  });

  if (!match) notFound();

  const canScore = hasPermission(user, "scores.manage");
  const canCorrect = hasPermission(user, "scores.correct");
  const canSchedule = hasPermission(user, "schedule.manage");

  const scorekeepers = canSchedule
    ? await prisma.user.findMany({
        where: { role: "SCOREKEEPER", active: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  const nextMatch = match.nextMatchId
    ? await prisma.match.findUnique({
        where: { id: match.nextMatchId },
        select: { id: true, round: true, matchNumber: true, status: true },
      })
    : null;

  const home = match.participants.find((participant) => participant.side === "HOME");
  const away = match.participants.find((participant) => participant.side === "AWAY");
  const homeName = home?.team?.name ?? home?.student?.fullName ?? "TBD";
  const awayName = away?.team?.name ?? away?.student?.fullName ?? "TBD";
  const meta = getSportMeta(match.event.sport);
  const hardConflicts = match.conflicts.filter(
    (conflict) => conflict.severity === "HARD"
  ).length;

  const bannerKey = Object.keys(BANNERS).find((key) => query[key]);
  const banner = query.error ?? (bannerKey ? BANNERS[bannerKey] : null);

  return (
    <>
      <AdminPageHeader
        backHref="/admin/matches"
        backLabel="Scoring desk"
        eyebrow={`${match.event.name} · Round ${match.round} · Match ${match.matchNumber}`}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {homeName} <span className="text-muted">vs</span> {awayName}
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
              dot={match.status === "LIVE"}
            >
              {match.status === "COMPLETED" ? "Final" : match.status.toLowerCase()}
            </Badge>
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3" />
              {match.scheduledAt ? formatDateTime(match.scheduledAt) : "No time set"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3" /> {match.venue?.name ?? "Venue TBD"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="size-3" />{" "}
              {match.scorekeeper?.name ?? "No scorekeeper"}
            </span>
          </span>
        }
        actions={
          <>
            <ButtonLink
              href={`/admin/events/${match.event.id}`}
              size="sm"
              variant="outline"
            >
              Event workspace
            </ButtonLink>
            <ButtonLink href={`/events/${match.event.slug}?tab=fixtures`} size="sm" variant="outline">
              Public page <ArrowUpRight className="size-3" />
            </ButtonLink>
          </>
        }
      />

      {banner && (
        <div
          className={cn(
            "mb-4 rounded-xl border px-4 py-3 text-xs font-semibold",
            query.error
              ? "border-red/20 bg-red/5 text-red"
              : "border-green/20 bg-green/5 text-green"
          )}
        >
          {banner}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <ScoreConsole
            key={`${match.id}-${match.status}-${match.homeScore ?? "n"}-${match.awayScore ?? "n"}`}
            matchId={match.id}
            homeName={homeName}
            awayName={awayName}
            initialHome={match.homeScore}
            initialAway={match.awayScore}
            status={match.status}
            winnerSide={match.winnerSide}
            canScore={canScore}
            eventFormat={match.event.format}
          />

          {hardConflicts > 0 && (
            <div className="rounded-[14px] border border-red/20 bg-red/5 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-red" />
                <div>
                  <p className="text-xs font-extrabold text-red">
                    This match has {hardConflicts} unresolved scheduling conflict
                    {hardConflicts === 1 ? "" : "s"}.
                  </p>
                  <p className="mt-1 text-[0.64rem] leading-relaxed text-red/70">
                    It may collide with another fixture at the same venue or with the
                    same athletes. Resolve it from the schedule desk before the match
                    starts.
                  </p>
                  <ButtonLink
                    href={`/admin/schedule?event=${match.event.id}&conflicts=1`}
                    size="sm"
                    variant="outline"
                    className="mt-2"
                  >
                    Resolve conflicts <ArrowRight className="size-3" />
                  </ButtonLink>
                </div>
              </div>
            </div>
          )}

          {match.status === "COMPLETED" && canCorrect && (
            <Panel className="border-orange/20">
              <PanelHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    <RefreshCcw className="size-4 text-orange" /> Correct result
                  </span>
                }
                description="Every correction is versioned in the score history and audit log."
              />
              <form action={correctScoreAction} className="space-y-3 p-5">
                <input type="hidden" name="matchId" value={match.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                    {homeName} score
                    <input
                      type="number"
                      name="homeScore"
                      min={0}
                      max={999}
                      required
                      defaultValue={match.homeScore ?? 0}
                      className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-sm font-bold text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                    />
                  </label>
                  <label className="text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                    {awayName} score
                    <input
                      type="number"
                      name="awayScore"
                      min={0}
                      max={999}
                      required
                      defaultValue={match.awayScore ?? 0}
                      className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-sm font-bold text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                    />
                  </label>
                </div>
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Reason for correction
                  <textarea
                    name="reason"
                    required
                    minLength={3}
                    rows={2}
                    placeholder="e.g. Score entry error in the final minute, verified with the referee."
                    className="mt-1.5 w-full rounded-lg border border-ink/12 bg-white px-3 py-2 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  />
                </label>
                <p className="rounded-lg bg-orange/5 px-3 py-2 text-[0.6rem] leading-relaxed text-[#9a4a10]">
                  If the winner changes, the next bracket slot is updated automatically.
                  Corrections are blocked once the next round is live or final.
                </p>
                <SubmitButton className="w-full" size="sm" pendingLabel="Correcting…">
                  <Save className="size-3.5" /> Save corrected result
                </SubmitButton>
              </form>
            </Panel>
          )}

          <Panel>
            <PanelHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <History className="size-3.5 text-purple" /> Score history
                </span>
              }
              description={`${match.scoreHistory.length} recorded score changes, newest first.`}
            />
            <div className="divide-y divide-ink/6">
              {match.scoreHistory.map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/5 text-muted">
                      <History className="size-3" />
                    </span>
                    <div>
                      <p className="numeric text-[0.68rem] font-bold text-ink">
                        {entry.previousHome ?? "–"} : {entry.previousAway ?? "–"}{" "}
                        <span className="text-muted">→</span>{" "}
                        {entry.homeScore ?? "–"} : {entry.awayScore ?? "–"}
                      </p>
                      <p className="text-[0.56rem] text-muted">
                        {entry.reason ?? "Score updated"} ·{" "}
                        {entry.changedBy?.name ?? "System"} ·{" "}
                        {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              {match.scoreHistory.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.62rem] leading-relaxed text-muted">
                  No score changes yet. Every live update and result confirmation is
                  recorded here with the staff account that made it.
                </p>
              )}
            </div>
          </Panel>

          {canScore && (
            <Panel>
              <PanelHeader
                title="Match notes"
                description="Officiating notes, incidents or context for the record."
              />
              <form action={saveMatchNotesAction} className="space-y-3 p-4">
                <input type="hidden" name="matchId" value={match.id} />
                <textarea
                  name="notes"
                  rows={3}
                  defaultValue={match.notes ?? ""}
                  placeholder="e.g. Match delayed 10 minutes for court drying. No cards issued."
                  className="w-full rounded-lg border border-ink/12 bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                />
                <SubmitButton size="sm" variant="outline" pendingLabel="Saving…">
                  <Save className="size-3.5" /> Save notes
                </SubmitButton>
              </form>
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Match control"
              description="Administrative actions are audit-logged."
            />
            <div className="space-y-3 p-4">
              <div className="grid grid-cols-2 gap-2 text-[0.6rem]">
                <div className="rounded-lg bg-paper px-3 py-2.5">
                  <p className="font-extrabold uppercase tracking-[0.1em] text-muted">
                    Event
                  </p>
                  <Link
                    href={`/admin/events/${match.event.id}`}
                    className="mt-0.5 block truncate font-bold text-ink hover:underline"
                  >
                    {match.event.name}
                  </Link>
                </div>
                <div className="rounded-lg bg-paper px-3 py-2.5">
                  <p className="font-extrabold uppercase tracking-[0.1em] text-muted">
                    Format
                  </p>
                  <p className="mt-0.5 font-bold text-ink">
                    {match.event.format === "ROUND_ROBIN" ? "Round robin" : "Knockout"}
                  </p>
                </div>
              </div>

              {nextMatch && (
                <Link
                  href={`/admin/matches/${nextMatch.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-purple/15 bg-purple/[0.04] px-3 py-2.5 text-[0.65rem] font-bold text-purple transition hover:bg-purple/10"
                >
                  <span>
                    Next: Round {nextMatch.round} · M{nextMatch.matchNumber}
                  </span>
                  <ArrowUpRight className="size-3.5" />
                </Link>
              )}

              {canSchedule && (
                <form action={assignMatchScorekeeperAction} className="space-y-2">
                  <input type="hidden" name="matchId" value={match.id} />
                  <label className="text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                    Assigned scorekeeper
                    <select
                      name="scorekeeperId"
                      defaultValue={match.scorekeeperId ?? ""}
                      className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                    >
                      <option value="">Unassigned — any scorekeeper can claim</option>
                      {scorekeepers.map((scorekeeper) => (
                        <option key={scorekeeper.id} value={scorekeeper.id}>
                          {scorekeeper.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton size="sm" variant="outline" className="w-full" pendingLabel="Assigning…">
                    Update assignment
                  </SubmitButton>
                </form>
              )}

              {canCorrect && !["BYE"].includes(match.status) && (
                <div className="grid gap-2 border-t border-ink/7 pt-3">
                  {["COMPLETED", "LIVE", "CANCELLED"].includes(match.status) && (
                    <form action={resetMatchAction}>
                      <input type="hidden" name="matchId" value={match.id} />
                      <ConfirmSubmit
                        size="sm"
                        variant="outline"
                        className="w-full"
                        pendingLabel="Resetting…"
                        message="Reset this match to scheduled? Scores, winner and any bracket advancement from this match will be cleared."
                      >
                        <RefreshCcw className="size-3.5" /> Reset match
                      </ConfirmSubmit>
                    </form>
                  )}
                  {["SCHEDULED", "LIVE"].includes(match.status) && (
                    <form action={cancelMatchAction}>
                      <input type="hidden" name="matchId" value={match.id} />
                      <ConfirmSubmit
                        size="sm"
                        variant="outline"
                        className="w-full text-red"
                        pendingLabel="Cancelling…"
                        message="Cancel this match? It will remain in the record as cancelled."
                      >
                        <XCircle className="size-3.5" /> Cancel match
                      </ConfirmSubmit>
                    </form>
                  )}
                </div>
              )}

              {!canCorrect && (
                <p className="rounded-lg bg-paper px-3 py-2 text-[0.58rem] leading-relaxed text-muted">
                  Result corrections, resets and cancellations require an organizer or
                  super admin. Contact the tournament office if a result is wrong.
                </p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Participants"
              description={
                match.event.participantType === "TEAM"
                  ? "Squads competing in this fixture."
                  : "Athletes competing in this fixture."
              }
            />
            <div className="divide-y divide-ink/6">
              {match.participants.map((participant) => {
                const team = participant.team;
                const student = participant.student;
                return (
                  <div key={participant.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={participant.side === "HOME" ? "purple" : "orange"}>
                        {participant.side}
                      </Badge>
                      {match.status === "COMPLETED" &&
                        match.winnerSide === participant.side && (
                          <Badge tone="green">
                            <CheckCircle2 className="size-3" /> Winner
                          </Badge>
                        )}
                    </div>
                    <p className="mt-1.5 text-xs font-extrabold text-ink">
                      {team?.name ?? student?.fullName ?? "TBD"}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[0.56rem] text-muted">
                      {team ? (
                        <>
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-2.5" /> {team._count.members} players
                          </span>
                          <Link
                            href={`/admin/teams/${team.id}`}
                            className="inline-flex items-center gap-1 font-bold text-purple hover:underline"
                          >
                            Team profile <ArrowUpRight className="size-2.5" />
                          </Link>
                        </>
                      ) : student ? (
                        <>
                          <span className="inline-flex items-center gap-1 font-mono">
                            {student.studentId}
                          </span>
                          <Link
                            href={`/admin/students/${student.id}`}
                            className="inline-flex items-center gap-1 font-bold text-purple hover:underline"
                          >
                            Student profile <ArrowUpRight className="size-2.5" />
                          </Link>
                        </>
                      ) : (
                        "Participant not yet decided"
                      )}
                    </p>
                  </div>
                );
              })}
              {match.participants.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.62rem] text-muted">
                  Participants will appear when the previous round is decided.
                </p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Conflicts on this match" description="Unresolved findings." />
            <div className="divide-y divide-ink/6">
              {match.conflicts.map((conflict) => (
                <div key={conflict.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <AlertTriangle
                    className={cn(
                      "mt-0.5 size-3.5 shrink-0",
                      conflict.severity === "HARD" ? "text-red" : "text-orange"
                    )}
                  />
                  <div>
                    <p className="text-[0.62rem] font-semibold leading-relaxed text-ink/75">
                      {conflict.message}
                    </p>
                    <p className="font-mono text-[0.5rem] uppercase tracking-[0.1em] text-muted">
                      {conflict.severity}
                    </p>
                  </div>
                </div>
              ))}
              {match.conflicts.length === 0 && (
                <div className="flex items-center gap-2 px-4 py-4 text-[0.62rem] text-muted">
                  <ShieldCheck className="size-3.5 text-green" /> No unresolved conflicts.
                </div>
              )}
            </div>
          </Panel>

          <div className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-start gap-3">
              <span
                className="flex size-8 items-center justify-center rounded-lg text-white"
                style={{ background: meta.accent }}
              >
                <Swords className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">
                  {formatTime(match.scheduledAt)} · {match.event.sport}
                </p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                  Confirmed results update the public live page, event results,
                  standings and leaderboard immediately.
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-[0.56rem]">
                  <Link
                    href={`/admin/schedule?event=${match.event.id}`}
                    className="inline-flex items-center gap-1 font-bold text-purple hover:underline"
                  >
                    <Clock3 className="size-3" /> Reschedule
                  </Link>
                  <Link
                    href={`/admin/events/${match.event.id}?tab=fixtures`}
                    className="inline-flex items-center gap-1 font-bold text-purple hover:underline"
                  >
                    <ClipboardList className="size-3" /> Bracket
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

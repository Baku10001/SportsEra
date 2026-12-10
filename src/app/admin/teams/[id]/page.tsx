import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Crown,
  Medal,
  Plus,
  ShieldCheck,
  Swords,
  Trophy,
  UserMinus,
  Users,
  XCircle,
} from "lucide-react";

import {
  addTeamMemberAction,
  deleteTeamAction,
  removeTeamMemberAction,
  setTeamStatusAction,
} from "@/actions/admin/teams";
import { ConfirmSubmit } from "@/components/admin/confirm-button";
import { AdminPageHeader } from "@/components/admin/page-header";
import { TeamForm } from "@/components/admin/team-form";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDate, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { cn, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminTeamDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    created?: string;
    added?: string;
    removed?: string;
    status?: string;
    error?: string;
  }>;
}) {
  await requirePermission("teams.manage", "/admin/teams");
  const { id } = await params;
  const query = await searchParams;

  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          slug: true,
          sport: true,
          format: true,
          status: true,
          startDate: true,
          teamMinSize: true,
          teamMaxSize: true,
        },
      },
      captain: { select: { id: true, fullName: true, studentId: true } },
      members: {
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              studentId: true,
              department: true,
              eligibility: true,
              active: true,
            },
          },
        },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      },
      registrations: {
        select: { id: true, status: true, registeredAt: true, seed: true },
        take: 1,
      },
      matchSides: {
        include: {
          match: {
            include: {
              venue: { select: { name: true } },
              participants: {
                include: {
                  team: { select: { name: true } },
                  student: { select: { fullName: true } },
                },
              },
            },
          },
        },
        orderBy: { match: { scheduledAt: "asc" } },
      },
    },
  });

  if (!team) notFound();

  const registration = team.registrations[0] ?? null;

  const teamMemberIds = new Set(team.members.map((member) => member.studentId));
  const otherMemberships = await prisma.teamMember.findMany({
    where: { team: { eventId: team.eventId } },
    select: { studentId: true },
  });
  const taken = new Set(otherMemberships.map((row) => row.studentId));
  const candidates = await prisma.student.findMany({
    where: {
      active: true,
      eligibility: "ELIGIBLE",
      id: { notIn: Array.from(taken) },
    },
    select: { id: true, fullName: true, studentId: true, department: true, eligibility: true },
    orderBy: { fullName: "asc" },
  });

  // The editor must keep current members selectable even though they are already
  // attached to this team; unassigned eligible students fill the rest.
  const formStudents = [
    ...team.members.map((member) => ({
      id: member.student.id,
      fullName: member.student.fullName,
      studentId: member.student.studentId,
      department: member.student.department,
      eligibility: member.student.eligibility,
    })),
    ...candidates.filter((student) => !teamMemberIds.has(student.id)),
  ];

  const [events, logs] = await Promise.all([
    prisma.event.findMany({
      where: { participantType: "TEAM" },
      select: { id: true, name: true },
      orderBy: { startDate: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { entity: "Team", entityId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const wins = team.matchSides.filter(
    (side) =>
      side.match.status === "COMPLETED" && side.match.winnerSide === side.side
  ).length;
  const played = team.matchSides.filter(
    (side) => side.match.status === "COMPLETED"
  ).length;

  const banner =
    query.error ??
    (query.created
      ? "Team created. Review the roster and confirm the entry."
      : query.added
        ? "Player added to the roster."
        : query.removed
          ? "Player removed from the roster."
          : query.status
            ? `Team status updated to ${query.status.toLowerCase()}.`
            : null);

  return (
    <>
      <AdminPageHeader
        backHref="/admin/teams"
        backLabel="All teams"
        eyebrow={`${team.event.sport} · ${team.event.name}`}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {team.name}
            <Badge
              tone={
                team.status === "CONFIRMED"
                  ? "green"
                  : team.status === "REGISTERED"
                    ? "purple"
                    : team.status === "DISQUALIFIED"
                      ? "red"
                      : "muted"
              }
            >
              {team.status.toLowerCase()}
            </Badge>
            {registration?.status && registration.status !== team.status && (
              <Badge tone="muted">Entry {registration.status.toLowerCase()}</Badge>
            )}
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Crown className="size-3 text-orange" />
              {team.captain?.fullName ?? "No captain"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3" /> {team.members.length} players
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3" /> {formatDate(team.event.startDate)}
            </span>
          </span>
        }
        actions={
          <>
            <ButtonLink
              href={`/admin/events/${team.event.id}?tab=fixtures`}
              size="sm"
              variant="outline"
            >
              <Swords className="size-3.5" /> Fixtures
            </ButtonLink>
            <ButtonLink href={`/events/${team.event.slug}`} size="sm" variant="outline">
              Public event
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Roster size",
            value: team.members.length,
            detail: `Min ${team.event.teamMinSize ?? 1} · max ${team.event.teamMaxSize ?? "∞"}`,
            icon: Users,
            accent: "#8B5CF6",
          },
          {
            label: "Matches played",
            value: played,
            detail: `${team.matchSides.length} fixtures drawn`,
            icon: Swords,
            accent: "#F47727",
          },
          {
            label: "Wins",
            value: wins,
            detail: `${Math.max(0, played - wins)} losses`,
            icon: Medal,
            accent: "#159B60",
          },
          {
            label: "Registration",
            value: registration?.status.toLowerCase() ?? "None",
            detail: registration
              ? `Since ${formatDate(registration.registeredAt)}`
              : "Create an entry from registration desk",
            icon: ShieldCheck,
            accent: registration ? "#159B60" : "#92929B",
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
              <span className="numeric text-xl font-bold capitalize text-ink">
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

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <TeamForm
          mode="update"
          team={{
            id: team.id,
            name: team.name,
            eventId: team.eventId,
            status: team.status,
            captainId: team.captainId,
            memberIds: team.members.map((member) => member.studentId),
          }}
          events={events}
          students={formStudents}
        />

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Entry status"
              description="Confirmation controls eligibility for the draw."
            />
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between rounded-lg bg-paper px-3 py-2.5">
                <span className="text-[0.65rem] font-bold text-ink/70">Team status</span>
                <Badge
                  tone={
                    team.status === "CONFIRMED"
                      ? "green"
                      : team.status === "DISQUALIFIED"
                        ? "red"
                        : "muted"
                  }
                >
                  {team.status.toLowerCase()}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <form action={setTeamStatusAction}>
                  <input type="hidden" name="teamId" value={team.id} />
                  <input type="hidden" name="status" value="CONFIRMED" />
                  <SubmitButton
                    size="sm"
                    variant="outline"
                    className="w-full"
                    pendingLabel="Confirming…"
                    disabled={team.status === "CONFIRMED"}
                  >
                    <CheckCircle2 className="size-3.5" /> Confirm
                  </SubmitButton>
                </form>
                <form action={setTeamStatusAction}>
                  <input type="hidden" name="teamId" value={team.id} />
                  <input type="hidden" name="status" value="WITHDRAWN" />
                  <SubmitButton
                    size="sm"
                    variant="outline"
                    className="w-full"
                    pendingLabel="Withdrawing…"
                    disabled={team.status === "WITHDRAWN"}
                  >
                    Withdraw
                  </SubmitButton>
                </form>
              </div>
              <form action={setTeamStatusAction}>
                <input type="hidden" name="teamId" value={team.id} />
                <input type="hidden" name="status" value="DISQUALIFIED" />
                <ConfirmSubmit
                  size="sm"
                  variant="outline"
                  className="w-full text-red"
                  pendingLabel="Disqualifying…"
                  message={`Disqualify ${team.name}? They will be removed from results and cannot be drawn.`}
                  disabled={team.status === "DISQUALIFIED"}
                >
                  <XCircle className="size-3.5" /> Disqualify team
                </ConfirmSubmit>
              </form>
              {team.matchSides.length === 0 && (
                <form action={deleteTeamAction}>
                  <input type="hidden" name="teamId" value={team.id} />
                  <ConfirmSubmit
                    size="sm"
                    variant="outline"
                    className="w-full"
                    pendingLabel="Deleting…"
                    message={`Permanently delete ${team.name}? This cannot be undone.`}
                  >
                    Delete team
                  </ConfirmSubmit>
                </form>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Roster"
              description={`${team.members.length} players registered for this event.`}
            />
            <div className="divide-y divide-ink/6">
              {team.members.map((member) => (
                <div key={member.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-purple/8 text-[0.55rem] font-extrabold text-purple">
                    {initials(member.student.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-ink">
                      {member.student.fullName}
                      {member.role === "CAPTAIN" && (
                        <Crown className="size-3 shrink-0 text-orange" />
                      )}
                    </p>
                    <p className="truncate font-mono text-[0.55rem] text-muted">
                      {member.student.studentId}
                      {member.student.department ? ` · ${member.student.department}` : ""}
                    </p>
                  </div>
                  {member.role !== "CAPTAIN" && (
                    <form action={removeTeamMemberAction}>
                      <input type="hidden" name="teamId" value={team.id} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <SubmitButton
                        size="sm"
                        variant="ghost"
                        className="size-8 px-0 text-muted hover:text-red"
                        pendingLabel=""
                        aria-label={`Remove ${member.student.fullName}`}
                        disabled={team.members.length <= (team.event.teamMinSize ?? 1)}
                      >
                        <UserMinus className="size-3.5" />
                      </SubmitButton>
                    </form>
                  )}
                </div>
              ))}
            </div>
            <form action={addTeamMemberAction} className="space-y-2 border-t border-ink/7 p-4">
              <input type="hidden" name="teamId" value={team.id} />
              <label className="text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                Add eligible player
                <select
                  name="studentId"
                  required
                  disabled={candidates.length === 0}
                  className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                >
                  <option value="">
                    {candidates.length === 0
                      ? "No unassigned eligible students"
                      : "Choose a student…"}
                  </option>
                  {candidates.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.fullName} · {student.studentId}
                    </option>
                  ))}
                </select>
              </label>
              <SubmitButton
                size="sm"
                variant="outline"
                className="w-full"
                pendingLabel="Adding…"
                disabled={candidates.length === 0}
              >
                <Plus className="size-3.5" /> Add to roster
              </SubmitButton>
            </form>
          </Panel>

          <Panel>
            <PanelHeader
              title="Fixtures"
              description="Matches drawn for this team."
              action={
                <Link
                  href={`/admin/events/${team.event.id}?tab=fixtures`}
                  className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                >
                  Bracket
                </Link>
              }
            />
            <div className="divide-y divide-ink/6">
              {team.matchSides.map((side) => {
                const match = side.match;
                const home = match.participants.find((row) => row.side === "HOME");
                const away = match.participants.find((row) => row.side === "AWAY");
                return (
                  <Link
                    key={side.id}
                    href={`/admin/matches/${match.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[0.65rem] font-bold text-ink">
                        {home?.team?.name ?? home?.student?.fullName ?? "TBD"}{" "}
                        <span className="text-muted">vs</span>{" "}
                        {away?.team?.name ?? away?.student?.fullName ?? "TBD"}
                      </p>
                      <p className="text-[0.55rem] text-muted">
                        Round {match.round} · M{match.matchNumber} ·{" "}
                        {match.scheduledAt ? formatDateTime(match.scheduledAt) : "Unscheduled"}
                      </p>
                    </div>
                    <span className="numeric shrink-0 text-sm font-bold text-ink">
                      {match.homeScore ?? "–"} : {match.awayScore ?? "–"}
                    </span>
                  </Link>
                );
              })}
              {team.matchSides.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.62rem] leading-relaxed text-muted">
                  No fixtures drawn yet. Confirm the entry, then generate fixtures
                  from the event workspace.
                </p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Record activity" description="Latest changes to this team." />
            <div className="divide-y divide-ink/6">
              {logs.map((log) => (
                <div key={log.id} className="px-4 py-2.5">
                  <p className="text-[0.62rem] font-bold text-ink">
                    {log.action.replaceAll(".", " · ")}
                  </p>
                  <p className="text-[0.55rem] text-muted">
                    {log.user?.name ?? "System"} · {formatDateTime(log.createdAt)}
                  </p>
                </div>
              ))}
              {logs.length === 0 && (
                <p className="px-4 py-6 text-center text-[0.62rem] text-muted">
                  No changes recorded yet.
                </p>
              )}
            </div>
          </Panel>

          <div className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-orange/10 text-orange">
                <Trophy className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">Draw integrity</p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                  Teams with recorded results can never be deleted — the bracket and
                  result history stay intact. Withdraw or disqualify to remove a team
                  from future fixtures.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  Crown,
  Mail,
  Phone,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";

import {
  setStudentEligibilityAction,
  toggleStudentActiveAction,
} from "@/actions/admin/students";
import { StudentForm } from "@/components/admin/student-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDate, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function AdminStudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; eligibility?: string; error?: string }>;
}) {
  await requirePermission("students.manage", "/admin/students");
  const { id } = await params;
  const query = await searchParams;

  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      registrations: {
        include: {
          event: { select: { id: true, name: true, slug: true, sport: true, status: true } },
          team: { select: { id: true, name: true } },
        },
        orderBy: { registeredAt: "desc" },
      },
      memberships: {
        include: {
          team: {
            select: {
              id: true,
              name: true,
              status: true,
              event: { select: { id: true, name: true, slug: true, sport: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      captaincies: {
        include: {
          event: { select: { name: true, slug: true } },
          _count: { select: { members: true } },
        },
      },
      matchSides: {
        include: {
          match: {
            select: {
              id: true,
              status: true,
              homeScore: true,
              awayScore: true,
              winnerSide: true,
              round: true,
              matchNumber: true,
              event: { select: { name: true, slug: true } },
            },
          },
        },
        orderBy: { id: "desc" },
        take: 6,
      },
    },
  });

  if (!student) notFound();

  const logs = await prisma.auditLog.findMany({
    where: { entity: "Student", entityId: id },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const eventKeys = new Set<string>();
  for (const registration of student.registrations) eventKeys.add(registration.event.id);
  for (const membership of student.memberships) eventKeys.add(membership.team.event.id);

  const totalMatches = student.matchSides.length;
  const wins = student.matchSides.filter((side) => {
    const match = side.match;
    return (
      (side.side === "HOME" && match.winnerSide === "HOME") ||
      (side.side === "AWAY" && match.winnerSide === "AWAY")
    );
  }).length;

  const banner =
    query.error ??
    (query.created
      ? "Student created and added to the athlete registry."
      : query.eligibility
        ? `Eligibility updated to ${query.eligibility.toLowerCase()}.`
        : null);

  return (
    <>
      <AdminPageHeader
        backHref="/admin/students"
        backLabel="All students"
        eyebrow="Student profile"
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {student.fullName}
            <Badge
              tone={
                student.eligibility === "ELIGIBLE"
                  ? "green"
                  : student.eligibility === "PENDING"
                    ? "orange"
                    : "red"
              }
            >
              {student.eligibility.toLowerCase()}
            </Badge>
            {!student.active && <Badge tone="muted">Inactive</Badge>}
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono">{student.studentId}</span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="size-3" /> {student.email}
            </span>
            {student.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3" /> {student.phone}
              </span>
            )}
          </span>
        }
        actions={
          <>
            <form action={toggleStudentActiveAction}>
              <input type="hidden" name="id" value={student.id} />
              <SubmitButton size="sm" variant="outline" pendingLabel="Updating…">
                {student.active ? "Deactivate" : "Reactivate"}
              </SubmitButton>
            </form>
            <ButtonLink href="/admin/registrations" size="sm" variant="outline">
              Registrations
            </ButtonLink>
          </>
        }
      />

      {banner && (
        <div
          className={
            query.error
              ? "mb-4 rounded-xl border border-red/20 bg-red/5 px-4 py-3 text-xs font-semibold text-red"
              : "mb-4 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-xs font-semibold text-green"
          }
        >
          {banner}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Events entered", value: eventKeys.size, icon: Trophy, accent: "#8B5CF6" },
          { label: "Team memberships", value: student.memberships.length, icon: Users, accent: "#F47727" },
          { label: "Captaincies", value: student.captaincies.length, icon: Crown, accent: "#E52D55" },
          { label: "Recorded matches", value: `${wins}W / ${Math.max(0, totalMatches - wins)}L`, icon: BadgeCheck, accent: "#159B60" },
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
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <StudentForm
            mode="update"
            student={{
              id: student.id,
              studentId: student.studentId,
              fullName: student.fullName,
              email: student.email,
              phone: student.phone,
              course: student.course,
              semester: student.semester,
              department: student.department,
              eligibility: student.eligibility,
              active: student.active,
            }}
          />
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Eligibility action"
              description="One-click verification control for the registration desk."
            />
            <form action={setStudentEligibilityAction} className="space-y-3 p-4">
              <input type="hidden" name="id" value={student.id} />
              <div className="flex items-center gap-2 rounded-lg bg-paper px-3 py-2.5">
                <ShieldCheck
                  className={
                    student.eligibility === "ELIGIBLE"
                      ? "size-4 text-green"
                      : "size-4 text-orange"
                  }
                />
                <p className="text-[0.65rem] font-bold text-ink/70">
                  Current status: {student.eligibility.toLowerCase()}
                </p>
              </div>
              <select
                name="eligibility"
                defaultValue={student.eligibility}
                className="h-10 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
              >
                <option value="ELIGIBLE">Eligible</option>
                <option value="PENDING">Pending verification</option>
                <option value="INELIGIBLE">Ineligible</option>
              </select>
              <SubmitButton className="w-full" size="sm" pendingLabel="Updating…">
                Update eligibility
              </SubmitButton>
            </form>
          </Panel>

          <Panel>
            <PanelHeader
              title="Participation history"
              description="Every event this student is attached to."
            />
            <div className="divide-y divide-ink/6">
              {student.registrations.map((registration) => (
                <div key={registration.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/events/${registration.event.id}`}
                      className="truncate text-xs font-extrabold text-ink hover:underline"
                    >
                      {registration.event.name}
                    </Link>
                    <Badge tone={registration.status === "CONFIRMED" ? "green" : "muted"}>
                      {registration.status.toLowerCase()}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[0.56rem] text-muted">
                    {registration.team ? `Team · ${registration.team.name}` : "Individual entry"} ·{" "}
                    {formatDate(registration.registeredAt)}
                  </p>
                </div>
              ))}
              {student.memberships.map((membership) => (
                <div key={membership.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/teams/${membership.team.id}`}
                      className="truncate text-xs font-extrabold text-ink hover:underline"
                    >
                      {membership.team.name}
                    </Link>
                    <Badge tone="purple">{membership.role.toLowerCase()}</Badge>
                  </div>
                  <p className="mt-0.5 text-[0.56rem] text-muted">
                    {membership.team.event.name} · {membership.team.status.toLowerCase()}
                  </p>
                </div>
              ))}
              {student.registrations.length === 0 && student.memberships.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.62rem] text-muted">
                  No competition entries yet.
                </p>
              )}
            </div>
          </Panel>

          {student.matchSides.length > 0 && (
            <Panel>
              <PanelHeader title="Recent matches" description="Latest fixtures involving this athlete." />
              <div className="divide-y divide-ink/6">
                {student.matchSides.map((side) => (
                  <Link
                    key={side.id}
                    href={`/admin/matches/${side.match.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[0.65rem] font-bold text-ink">
                        {side.match.event.name} · R{side.match.round} M{side.match.matchNumber}
                      </p>
                      <p className="text-[0.55rem] text-muted">
                        {side.side} · {side.match.status.toLowerCase()}
                      </p>
                    </div>
                    <span className="numeric text-sm font-bold text-ink">
                      {side.match.homeScore ?? "–"} : {side.match.awayScore ?? "–"}
                    </span>
                  </Link>
                ))}
              </div>
            </Panel>
          )}

          <Panel>
            <PanelHeader title="Record activity" description="Audit history for this student." />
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
              <span className="flex size-8 items-center justify-center rounded-lg bg-green/10 text-green">
                <CheckCircle2 className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">Data integrity</p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                  Student records are never hard-deleted once they have competition
                  history. Deactivate instead to preserve brackets, results and audit
                  records.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

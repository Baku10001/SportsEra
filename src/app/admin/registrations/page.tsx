import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Filter,
  Layers,
  Search,
  Trash2,
  UserRound,
  Users,
  X,
  XCircle,
} from "lucide-react";

import {
  bulkConfirmPendingAction,
  deleteRegistrationAction,
  setRegistrationSeedAction,
  setRegistrationStatusAction,
} from "@/actions/admin/registrations";
import { ConfirmSubmit } from "@/components/admin/confirm-button";
import { ManualRegistrationForm } from "@/components/admin/manual-registration";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type RegistrationSearch = {
  q?: string;
  event?: string;
  status?: string;
  type?: string;
  error?: string;
  updated?: string;
  confirmed?: string;
  skipped?: string;
  seeded?: string;
  deleted?: string;
  created?: string;
};

export default async function AdminRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<RegistrationSearch>;
}) {
  await requirePermission("registrations.manage", "/admin/registrations");
  const params = await searchParams;
  const q = params.q?.trim();

  const [registrations, events, counts, manualEvents, students, teams] =
    await Promise.all([
      prisma.registration.findMany({
        where: {
          ...(params.event ? { eventId: params.event } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.type ? { event: { participantType: params.type } } : {}),
          ...(q
            ? {
                OR: [
                  { student: { fullName: { contains: q } } },
                  { student: { studentId: { contains: q } } },
                  { team: { name: { contains: q } } },
                  { event: { name: { contains: q } } },
                ],
              }
            : {}),
        },
        include: {
          event: {
            select: {
              id: true,
              name: true,
              sport: true,
              participantType: true,
              status: true,
            },
          },
          student: {
            select: {
              id: true,
              fullName: true,
              studentId: true,
              department: true,
              eligibility: true,
            },
          },
          team: {
            select: {
              id: true,
              name: true,
              status: true,
              _count: { select: { members: true } },
            },
          },
        },
        orderBy: [{ status: "asc" }, { registeredAt: "desc" }],
        take: 300,
      }),
      prisma.event.findMany({
        where: { status: { notIn: ["ARCHIVED"] } },
        select: { id: true, name: true, participantType: true, status: true },
        orderBy: { startDate: "desc" },
      }),
      prisma.registration.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.event.findMany({
        where: { status: { in: ["DRAFT", "PUBLISHED", "ONGOING"] } },
        select: { id: true, name: true, participantType: true, status: true },
        orderBy: { startDate: "desc" },
      }),
      prisma.student.findMany({
        where: { active: true, eligibility: "ELIGIBLE" },
        select: { id: true, fullName: true, studentId: true },
        orderBy: { fullName: "asc" },
      }),
      prisma.team.findMany({
        where: { status: { in: ["REGISTERED", "CONFIRMED"] } },
        select: {
          id: true,
          name: true,
          eventId: true,
          registrations: { select: { id: true }, take: 1 },
        },
        orderBy: { name: "asc" },
      }),
    ]);

  const countFor = (status: string) =>
    counts.find((row) => row.status === status)?._count._all ?? 0;
  const total = counts.reduce((sum, row) => sum + row._count._all, 0);

  const eventPending = params.event
    ? registrations.filter(
        (registration) =>
          registration.eventId === params.event && registration.status === "PENDING"
      ).length
    : 0;

  const banner =
    params.error ??
    (params.confirmed
      ? `${params.confirmed} registration${params.confirmed === "1" ? "" : "s"} confirmed${
          params.skipped ? ` · ${params.skipped} skipped` : ""
        }.`
      : params.updated
        ? "Registration status updated."
        : params.seeded
          ? "Draw seed updated."
          : params.deleted
            ? "Registration deleted."
            : params.created
              ? "Registration added."
              : null);

  return (
    <>
      <AdminPageHeader
        eyebrow="Entry desk"
        title="Registrations"
        description="Review every entry, verify eligibility and control who makes the draw. Confirmation is enforced against roster rules, capacity and student status."
        actions={
          <>
            <ButtonLink href="/admin/teams" size="sm" variant="outline">
              <Users className="size-3.5" /> Teams
            </ButtonLink>
            <ManualRegistrationForm
              events={manualEvents}
              students={students}
              teams={teams
                .filter((team) => team.registrations.length === 0)
                .map((team) => ({
                  id: team.id,
                  name: team.name,
                  eventId: team.eventId,
                }))}
            />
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "All entries",
            value: total,
            detail: "Every event registration",
            icon: ClipboardList,
            accent: "#8B5CF6",
          },
          {
            label: "Confirmed",
            value: countFor("CONFIRMED"),
            detail: "Eligible for the draw",
            icon: BadgeCheck,
            accent: "#159B60",
          },
          {
            label: "Pending review",
            value: countFor("PENDING"),
            detail: "Awaiting a decision",
            icon: Layers,
            accent: "#F47727",
          },
          {
            label: "Rejected / withdrawn",
            value: countFor("REJECTED") + countFor("WITHDRAWN"),
            detail: "Not competing",
            icon: XCircle,
            accent: "#E52D55",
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
        <form className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search registrations</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search student, team or event…"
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
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="REJECTED">Rejected</option>
              <option value="WITHDRAWN">Withdrawn</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Entry type</span>
            <select
              name="type"
              defaultValue={params.type ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">Teams & individuals</option>
              <option value="TEAM">Team entries</option>
              <option value="INDIVIDUAL">Individual entries</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
            >
              <Filter className="size-3" /> Filter
            </button>
            {(params.q || params.event || params.status || params.type) && (
              <Link
                href="/admin/registrations"
                aria-label="Clear filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 text-muted hover:border-ink/30 hover:text-ink"
              >
                <X className="size-3.5" />
              </Link>
            )}
          </div>
        </form>

        {params.event && eventPending > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange/20 bg-orange/5 px-3.5 py-2.5">
            <p className="text-[0.65rem] font-bold text-[#9a4a10]">
              {eventPending} pending {eventPending === 1 ? "entry" : "entries"} for this event.
              Confirming runs eligibility and capacity checks per entry.
            </p>
            <form action={bulkConfirmPendingAction}>
              <input type="hidden" name="eventId" value={params.event} />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[0.6rem] font-extrabold text-white transition hover:bg-charcoal"
              >
                <CheckCircle2 className="size-3" /> Confirm all eligible
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-[14px] border border-ink/8 bg-white">
        <div className="hidden grid-cols-[2fr_1.2fr_0.7fr_0.8fr_0.6fr_1.2fr] gap-4 border-b border-ink/8 bg-paper px-4 py-2.5 text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted lg:grid">
          <span>Entry</span>
          <span>Event</span>
          <span>Type</span>
          <span>Registered</span>
          <span>Seed</span>
          <span className="text-right">Decision</span>
        </div>

        {registrations.length > 0 ? (
          registrations.map((registration) => {
            const isTeam = Boolean(registration.team);
            return (
              <div
                key={registration.id}
                className="grid gap-2 border-b border-ink/6 px-4 py-3 last:border-0 hover:bg-paper/60 lg:grid-cols-[2fr_1.2fr_0.7fr_0.8fr_0.6fr_1.2fr] lg:items-center lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      isTeam ? "bg-purple/8 text-purple" : "bg-orange/10 text-orange"
                    )}
                  >
                    {isTeam ? <Users className="size-4" /> : <UserRound className="size-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {registration.team?.name ??
                        registration.student?.fullName ??
                        "Unknown entry"}
                    </p>
                    <p className="truncate font-mono text-[0.56rem] text-muted">
                      {registration.team
                        ? `${registration.team._count.members} players · ${registration.team.status.toLowerCase()}`
                        : `${registration.student?.studentId ?? "—"} · ${
                            registration.student?.department ?? "Student"
                          }`}
                    </p>
                  </div>
                </div>

                <div className="min-w-0 text-[0.62rem]">
                  <Link
                    href={`/admin/events/${registration.event.id}`}
                    className="block truncate font-bold text-ink/70 hover:underline"
                  >
                    {registration.event.name}
                  </Link>
                  <p className="text-muted">{registration.event.sport}</p>
                </div>

                <div>
                  <Badge tone={isTeam ? "purple" : "orange"}>
                    {isTeam ? "Team" : "Individual"}
                  </Badge>
                </div>

                <p className="text-[0.6rem] text-muted">
                  {formatDate(registration.registeredAt)}
                </p>

                <form action={setRegistrationSeedAction} className="flex items-center gap-1">
                  <input type="hidden" name="registrationId" value={registration.id} />
                  <input
                    type="number"
                    name="seed"
                    min={1}
                    max={512}
                    defaultValue={registration.seed ?? ""}
                    aria-label="Draw seed"
                    className="h-8 w-14 rounded-md border border-ink/10 bg-white px-2 text-center font-mono text-[0.62rem] outline-none focus:border-purple"
                  />
                  <button
                    type="submit"
                    aria-label="Save seed"
                    className="flex size-7 items-center justify-center rounded-md text-muted transition hover:bg-paper hover:text-ink"
                  >
                    <CheckCircle2 className="size-3" />
                  </button>
                </form>

                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <Badge
                    tone={
                      registration.status === "CONFIRMED"
                        ? "green"
                        : registration.status === "PENDING"
                          ? "orange"
                          : registration.status === "REJECTED"
                            ? "red"
                            : "muted"
                    }
                  >
                    {registration.status.toLowerCase()}
                  </Badge>

                  {registration.status !== "CONFIRMED" && (
                    <form action={setRegistrationStatusAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <input type="hidden" name="eventId" value={registration.eventId} />
                      <input type="hidden" name="status" value="CONFIRMED" />
                      <button
                        type="submit"
                        title="Confirm entry"
                        aria-label={`Confirm ${registration.team?.name ?? registration.student?.fullName}`}
                        className="flex size-7 items-center justify-center rounded-full border border-green/25 text-green transition hover:bg-green hover:text-white"
                      >
                        <CheckCircle2 className="size-3" />
                      </button>
                    </form>
                  )}
                  {registration.status !== "REJECTED" && (
                    <form action={setRegistrationStatusAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <input type="hidden" name="eventId" value={registration.eventId} />
                      <input type="hidden" name="status" value="REJECTED" />
                      <ConfirmSubmit
                        variant="outline"
                        size="sm"
                        className="size-7 px-0 text-red"
                        pendingLabel=""
                        message={`Reject the entry for ${
                          registration.team?.name ?? registration.student?.fullName
                        }?`}
                        aria-label="Reject entry"
                        title="Reject entry"
                      >
                        <XCircle className="size-3" />
                      </ConfirmSubmit>
                    </form>
                  )}
                  {!isTeam && ["PENDING", "REJECTED", "WITHDRAWN"].includes(registration.status) && (
                    <form action={deleteRegistrationAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <ConfirmSubmit
                        variant="outline"
                        size="sm"
                        className="size-7 px-0 text-muted"
                        pendingLabel=""
                        message="Permanently delete this registration?"
                        aria-label="Delete registration"
                        title="Delete registration"
                      >
                        <Trash2 className="size-3" />
                      </ConfirmSubmit>
                    </form>
                  )}
                  <Link
                    href={
                      registration.team
                        ? `/admin/teams/${registration.team.id}`
                        : `/admin/students/${registration.student?.id ?? ""}`
                    }
                    aria-label="Open entry profile"
                    className="flex size-7 items-center justify-center rounded-full border border-ink/10 text-muted transition hover:border-purple hover:text-purple"
                  >
                    <ArrowUpRight className="size-3" />
                  </Link>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-4">
            <EmptyState
              title="No registrations match that filter"
              description="Reset the filters or add a manual entry. Public registrations arrive here for review."
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/8 bg-paper px-4 py-3 text-[0.58rem] font-semibold text-muted">
          <span>
            Showing {registrations.length} of {total} entries
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BadgeCheck className="size-3" /> Confirmation enforces eligibility and capacity
          </span>
        </div>
      </div>
    </>
  );
}

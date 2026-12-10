import Link from "next/link";
import {
  ArrowUpRight,
  Crown,
  Filter,
  Plus,
  Search,
  ShieldCheck,
  Swords,
  Users,
  X,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { cn, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_TONES: Record<string, "green" | "purple" | "muted" | "red" | "orange"> = {
  CONFIRMED: "green",
  REGISTERED: "purple",
  WITHDRAWN: "muted",
  DISQUALIFIED: "red",
};

type TeamSearch = {
  q?: string;
  event?: string;
  status?: string;
  created?: string;
  deleted?: string;
};

export default async function AdminTeamsPage({
  searchParams,
}: {
  searchParams: Promise<TeamSearch>;
}) {
  await requirePermission("teams.manage", "/admin/teams");
  const params = await searchParams;
  const q = params.q?.trim();

  const [teams, events, counts] = await Promise.all([
    prisma.team.findMany({
      where: {
        ...(params.event ? { eventId: params.event } : {}),
        ...(params.status ? { status: params.status } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { event: { name: { contains: q } } },
                { captain: { fullName: { contains: q } } },
              ],
            }
          : {}),
      },
      include: {
        event: { select: { id: true, name: true, sport: true, participantType: true } },
        captain: { select: { fullName: true } },
        registrations: { select: { status: true }, take: 1 },
        _count: { select: { members: true, matchSides: true } },
      },
      orderBy: [{ event: { startDate: "asc" } }, { name: "asc" }],
      take: 250,
    }),
    prisma.event.findMany({
      where: { participantType: "TEAM", status: { notIn: ["ARCHIVED"] } },
      select: { id: true, name: true },
      orderBy: { startDate: "desc" },
    }),
    prisma.team.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const countFor = (status: string) =>
    counts.find((row) => row.status === status)?._count._all ?? 0;
  const total = counts.reduce((sum, row) => sum + row._count._all, 0);

  return (
    <>
      <AdminPageHeader
        eyebrow="Squad registry"
        title="Teams"
        description="Every squad entered into a team event. Manage rosters, captains and confirmation state before the draw is generated."
        actions={
          <>
            <ButtonLink href="/admin/registrations" size="sm" variant="outline">
              Registrations
            </ButtonLink>
            <ButtonLink href="/admin/teams/new" size="sm">
              <Plus className="size-3.5" /> New team
            </ButtonLink>
          </>
        }
      />

      {(params.created || params.deleted) && (
        <div className="mb-4 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-xs font-semibold text-green">
          {params.deleted
            ? "Team deleted from the registry."
            : "Team created. Review the roster and confirm the entry."}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "All squads", value: total, detail: "Across every event", accent: "#8B5CF6" },
          { label: "Confirmed", value: countFor("CONFIRMED"), detail: "Cleared for the draw", accent: "#159B60" },
          { label: "Registered", value: countFor("REGISTERED"), detail: "Awaiting confirmation", accent: "#F47727" },
          {
            label: "Withdrawn / DQ",
            value: countFor("WITHDRAWN") + countFor("DISQUALIFIED"),
            detail: "Not competing",
            accent: "#E52D55",
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-center justify-between">
              <span
                className="flex size-8 items-center justify-center rounded-lg"
                style={{ background: `${stat.accent}12`, color: stat.accent }}
              >
                <Users className="size-4" />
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
            <span className="sr-only">Search teams</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search team, event or captain…"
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
              <option value="">All team events</option>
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
              <option value="CONFIRMED">Confirmed</option>
              <option value="REGISTERED">Registered</option>
              <option value="WITHDRAWN">Withdrawn</option>
              <option value="DISQUALIFIED">Disqualified</option>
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
                href="/admin/teams"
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
        <div className="hidden grid-cols-[2fr_1.2fr_0.9fr_0.8fr_44px] gap-4 border-b border-ink/8 bg-paper px-4 py-2.5 text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted lg:grid">
          <span>Team</span>
          <span>Event</span>
          <span>Roster</span>
          <span>Status</span>
          <span />
        </div>

        {teams.length > 0 ? (
          teams.map((team) => (
            <div
              key={team.id}
              className="group grid gap-2 border-b border-ink/6 px-4 py-3 last:border-0 hover:bg-paper/70 lg:grid-cols-[2fr_1.2fr_0.9fr_0.8fr_44px] lg:items-center lg:gap-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-purple/8 text-[0.58rem] font-extrabold text-purple">
                  {initials(team.name)}
                </span>
                <div className="min-w-0">
                  <Link
                    href={`/admin/teams/${team.id}`}
                    className="block truncate text-sm font-extrabold text-ink hover:underline"
                  >
                    {team.name}
                  </Link>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[0.56rem] text-muted">
                    <Crown className="size-2.5 text-orange" />
                    {team.captain?.fullName ?? "No captain assigned"}
                  </p>
                </div>
              </div>

              <div className="min-w-0 text-[0.62rem]">
                <Link
                  href={`/admin/events/${team.event.id}`}
                  className="block truncate font-bold text-ink/70 hover:underline"
                >
                  {team.event.name}
                </Link>
                <p className="text-muted">{team.event.sport}</p>
              </div>

              <div className="flex items-center gap-2 text-[0.62rem] text-muted">
                <span className="inline-flex items-center gap-1 font-bold text-ink/70">
                  <Users className="size-3" /> {team._count.members}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Swords className="size-3" /> {team._count.matchSides}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={STATUS_TONES[team.status] ?? "muted"}>
                  {team.status.toLowerCase()}
                </Badge>
                {team.registrations[0] && team.registrations[0].status !== team.status && (
                  <Badge tone="muted">{team.registrations[0].status.toLowerCase()}</Badge>
                )}
              </div>

              <Link
                href={`/admin/teams/${team.id}`}
                aria-label={`Manage ${team.name}`}
                className="hidden size-8 items-center justify-center rounded-full border border-ink/10 text-muted transition group-hover:border-purple group-hover:bg-purple group-hover:text-white lg:inline-flex"
              >
                <ArrowUpRight className="size-3.5" />
              </Link>

              <Link
                href={`/admin/teams/${team.id}`}
                className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full border border-ink/12 px-3 text-[0.6rem] font-extrabold text-ink lg:hidden"
              >
                Manage <ArrowUpRight className="size-3" />
              </Link>
            </div>
          ))
        ) : (
          <div className="p-4">
            <EmptyState
              title="No teams match that filter"
              description="Reset the filters or create a squad for a team event. Teams can also be imported from CSV or XLSX."
              action={
                <ButtonLink href="/admin/teams/new" size="sm">
                  <Plus className="size-3.5" /> New team
                </ButtonLink>
              }
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/8 bg-paper px-4 py-3 text-[0.58rem] font-semibold text-muted">
          <span>
            Showing {teams.length} of {total} squads
          </span>
          <span className={cn("inline-flex items-center gap-1.5")}>
            <ShieldCheck className="size-3" /> Rosters validated against student eligibility
          </span>
        </div>
      </div>
    </>
  );
}

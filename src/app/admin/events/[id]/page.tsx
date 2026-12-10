import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  Layers,
  MapPin,
  Play,
  Plus,
  RefreshCcw,
  Settings2,
  Sparkles,
  Swords,
  UserCog,
  Users,
  XCircle,
} from "lucide-react";

import { generateFixturesAction, setEventStatusAction, toggleFeaturedAction, archiveEventAction, deleteDraftEventAction, assignCoordinatorAction } from "@/actions/admin/events";
import { ConfirmSubmit } from "@/components/admin/confirm-button";
import { EventForm } from "@/components/admin/event-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  CATEGORY_LABELS,
  FORMAT_LABELS,
  getSportMeta,
  ROLE_LABELS,
} from "@/lib/constants";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireEventAccess } from "@/lib/permissions";
import { cn, registrationState, roundName } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "fixtures", label: "Fixtures" },
  { id: "settings", label: "Settings" },
  { id: "coordinators", label: "Coordinators" },
];

export default async function AdminEventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    tab?: string;
    created?: string;
    fixtures?: string;
    status?: string;
    error?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { user } = await requireEventAccess(id);

  const [event, coordinators, logs] = await Promise.all([
    prisma.event.findUnique({
      where: { id },
      include: {
        venue: true,
        teams: {
          include: {
            captain: { select: { fullName: true } },
            _count: { select: { members: true } },
          },
          orderBy: { name: "asc" },
        },
        registrations: {
          where: { status: "CONFIRMED" },
          include: { student: true },
          orderBy: { registeredAt: "asc" },
        },
        coordinators: {
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true, active: true },
            },
          },
        },
        matches: {
          include: {
            venue: { select: { name: true } },
            participants: {
              include: {
                team: { select: { id: true, name: true } },
                student: { select: { id: true, fullName: true } },
              },
            },
          },
          orderBy: [{ round: "asc" }, { matchNumber: "asc" }],
        },
        _count: {
          select: {
            conflicts: { where: { resolved: false, severity: "HARD" } },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: "COORDINATOR", active: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { entity: "Event", entityId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  if (!event) notFound();

  const meta = getSportMeta(event.sport);
  const reg = registrationState(event);
  const completed = event.matches.filter((match) => match.status === "COMPLETED").length;
  const live = event.matches.filter((match) => match.status === "LIVE").length;
  const progress = event.matches.length
    ? Math.round((completed / event.matches.length) * 100)
    : 0;
  const confirmedEntries =
    event.participantType === "TEAM" ? event.teams.length : event.registrations.length;
  const maxRound = event.matches.length
    ? Math.max(...event.matches.map((match) => match.round))
    : 1;
  const isAdmin = user.role === "SUPER_ADMIN" || user.role === "ORGANIZER";
  const canGenerateFixtures = ["SUPER_ADMIN", "ORGANIZER"].includes(user.role);
  const tabs = TABS.filter(
    (tab) => tab.id !== "coordinators" || isAdmin || event.coordinators.length > 0
  );

  const banner =
    query.error ??
    (query.created
      ? "Event created. Configure fixtures once entries are confirmed."
      : query.fixtures
        ? `${query.fixtures} fixtures generated. Open the schedule desk to assign times and venues.`
        : query.status
          ? `Event status updated to ${query.status.toLowerCase()}.`
          : null);

  return (
    <>
      <AdminPageHeader
        backHref="/admin/events"
        backLabel="All events"
        eyebrow={`${FORMAT_LABELS[event.format] ?? event.format} · ${
          event.participantType === "TEAM" ? "Team event" : "Individual event"
        }`}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {event.name}
            <Badge
              tone={
                event.status === "ONGOING"
                  ? "red"
                  : event.status === "PUBLISHED"
                    ? "green"
                    : event.status === "COMPLETED"
                      ? "purple"
                      : "muted"
              }
              dot={event.status === "ONGOING"}
            >
              {event.status === "ONGOING"
                ? "Live"
                : event.status === "PUBLISHED"
                  ? "Published"
                  : event.status.toLowerCase()}
            </Badge>
            {event.featured && <Badge tone="orange"><Sparkles className="size-3" /> Featured</Badge>}
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3" /> {formatDate(event.startDate)} –{" "}
              {formatDate(event.endDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3" /> {event.venue?.name ?? "Venue TBD"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3" /> {confirmedEntries}{" "}
              {event.participantType === "TEAM" ? "teams" : "players"}
            </span>
          </span>
        }
        actions={
          <>
            <ButtonLink href={`/events/${event.slug}`} size="sm" variant="outline">
              <Eye className="size-3.5" /> Public page
            </ButtonLink>
            <ButtonLink href={`/admin/schedule?event=${event.id}`} size="sm" variant="outline">
              <Clock3 className="size-3.5" /> Schedule
            </ButtonLink>
            <ButtonLink href={`/admin/events/${event.id}?tab=fixtures`} size="sm">
              <Swords className="size-3.5" /> Fixtures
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

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Confirmed entries",
            value: confirmedEntries,
            detail: event.maxCapacity
              ? `${event.maxCapacity - confirmedEntries} spots remaining`
              : "No capacity cap",
            icon: Users,
            accent: meta.accent,
          },
          {
            label: "Fixtures",
            value: event.matches.length,
            detail: `${completed} completed · ${live} live`,
            icon: Swords,
            accent: "#8B5CF6",
          },
          {
            label: "Completion",
            value: `${progress}%`,
            detail: `Round ${maxRound} of ${maxRound}`,
            icon: Layers,
            accent: "#159B60",
          },
          {
            label: "Hard conflicts",
            value: event._count.conflicts,
            detail: event._count.conflicts
              ? "Resolve before publishing"
              : "Schedule is clear",
            icon: AlertTriangle,
            accent: event._count.conflicts ? "#E52D55" : "#92929B",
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

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="hide-scrollbar flex overflow-x-auto rounded-xl border border-ink/8 bg-white p-1">
          {tabs.map((tab) => {
            const active = (query.tab ?? "overview") === tab.id;
            return (
              <Link
                key={tab.id}
                href={`/admin/events/${event.id}?tab=${tab.id}`}
                className={cn(
                  "shrink-0 rounded-lg px-3.5 py-2 text-[0.66rem] font-extrabold uppercase tracking-[0.1em] transition",
                  active
                    ? "bg-ink text-white"
                    : "text-muted hover:bg-paper hover:text-ink"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form action={toggleFeaturedAction}>
            <input type="hidden" name="eventId" value={event.id} />
            <SubmitButton
              size="sm"
              variant="outline"
              pendingLabel="Updating…"
            >
              <Sparkles className={cn("size-3.5", event.featured && "text-orange")} />
              {event.featured ? "Unfeature" : "Feature"}
            </SubmitButton>
          </form>

          {event.status === "DRAFT" && (
            <>
              <form action={setEventStatusAction}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="status" value="PUBLISHED" />
                <SubmitButton size="sm" pendingLabel="Publishing…">
                  <Play className="size-3.5" /> Publish event
                </SubmitButton>
              </form>
              <form action={deleteDraftEventAction}>
                <input type="hidden" name="eventId" value={event.id} />
                <ConfirmSubmit
                  size="sm"
                  variant="outline"
                  pendingLabel="Deleting…"
                  message={`Permanently delete the draft event “${event.name}”? This cannot be undone.`}
                >
                  <XCircle className="size-3.5" /> Delete draft
                </ConfirmSubmit>
              </form>
            </>
          )}
          {event.status === "PUBLISHED" && (
            <form action={setEventStatusAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <input type="hidden" name="status" value="ONGOING" />
              <SubmitButton size="sm" pendingLabel="Starting…">
                <Play className="size-3.5" /> Start competition
              </SubmitButton>
            </form>
          )}
          {event.status === "ONGOING" && (
            <form action={setEventStatusAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <input type="hidden" name="status" value="COMPLETED" />
              <ConfirmSubmit
                size="sm"
                pendingLabel="Completing…"
                message="Mark this event completed? Make sure every final result is confirmed first."
              >
                <CheckCircle2 className="size-3.5" /> Complete event
              </ConfirmSubmit>
            </form>
          )}
          {!["ARCHIVED", "CANCELLED"].includes(event.status) && (
            <form action={archiveEventAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <ConfirmSubmit
                size="sm"
                variant="outline"
                pendingLabel="Archiving…"
                message="Archive this event? It will be removed from the public site but all records are kept."
              >
                Archive
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>

      {(query.tab ?? "overview") === "overview" && (
        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <Panel>
              <PanelHeader
                title="Competition setup"
                description="The operational blueprint for this event."
                action={
                  <Link
                    href={`/admin/events/${event.id}?tab=settings`}
                    className="inline-flex items-center gap-1 text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                  >
                    <Settings2 className="size-3" /> Edit
                  </Link>
                }
              />
              <div className="grid gap-px bg-ink/5 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: "Sport", value: `${event.sport} · ${CATEGORY_LABELS[event.category] ?? event.category}` },
                  { label: "Format", value: FORMAT_LABELS[event.format] ?? event.format },
                  {
                    label: "Participant format",
                    value: event.participantType === "TEAM"
                      ? `Team · ${event.teamMinSize ?? 1}–${event.teamMaxSize ?? "∞"} players`
                      : "Individual entry",
                  },
                  { label: "Match duration", value: `${event.matchDuration} minutes` },
                  { label: "Registration", value: reg.label },
                  {
                    label: "Registration window",
                    value: `${formatDate(event.registrationOpen)} – ${formatDate(event.registrationClose)}`,
                  },
                ].map((item) => (
                  <div key={item.label} className="bg-white p-4">
                    <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.13em] text-muted">
                      {item.label}
                    </p>
                    <p className="mt-1.5 text-xs font-extrabold text-ink">{item.value}</p>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel>
              <PanelHeader
                title="Match progress"
                description={`${completed} of ${event.matches.length} fixtures completed.`}
                action={
                  <Link
                    href={`/admin/events/${event.id}?tab=fixtures`}
                    className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                  >
                    Fixtures
                  </Link>
                }
              />
              <div className="p-5">
                <div className="flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/6">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${progress}%`, background: meta.accent }}
                    />
                  </div>
                  <span className="numeric text-sm font-bold text-ink">{progress}%</span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
                  {[
                    { label: "Scheduled", value: event.matches.filter((m) => m.status === "SCHEDULED").length, tone: "text-purple" },
                    { label: "Live", value: live, tone: "text-red" },
                    { label: "Completed", value: completed, tone: "text-green" },
                    { label: "Bye", value: event.matches.filter((m) => m.status === "BYE").length, tone: "text-muted" },
                    { label: "Other", value: event.matches.filter((m) => ["CANCELLED", "DISPUTED"].includes(m.status)).length, tone: "text-orange" },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg bg-paper py-2.5">
                      <p className={cn("numeric text-lg font-bold", item.tone)}>{item.value}</p>
                      <p className="text-[0.5rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>
                {progress === 100 && event.matches.length > 0 && event.status !== "COMPLETED" && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-green/20 bg-green/5 px-3.5 py-2.5">
                    <p className="text-[0.62rem] font-bold text-green">
                      Every fixture is complete. Mark the event completed to publish the champion.
                    </p>
                  </div>
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHeader
                title={
                  event.participantType === "TEAM" ? "Confirmed teams" : "Confirmed players"
                }
                description={`${confirmedEntries} confirmed entries.`}
                action={
                  <Link
                    href={`/admin/registrations?event=${event.id}`}
                    className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                  >
                    Manage entries
                  </Link>
                }
              />
              {confirmedEntries > 0 ? (
                <div className="grid gap-px bg-ink/5 sm:grid-cols-2">
                  {event.participantType === "TEAM"
                    ? event.teams.map((team) => (
                        <Link
                          key={team.id}
                          href={`/admin/teams/${team.id}`}
                          className="flex items-center justify-between gap-2 bg-white px-4 py-3 transition hover:bg-paper"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-ink">{team.name}</p>
                            <p className="text-[0.58rem] text-muted">
                              Captain {team.captain?.fullName ?? "TBD"} · {team._count.members} players
                            </p>
                          </div>
                          <ArrowUpRight className="size-3 shrink-0 text-muted" />
                        </Link>
                      ))
                    : event.registrations.map((registration) => (
                        <div
                          key={registration.id}
                          className="flex items-center justify-between gap-2 bg-white px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-ink">
                              {registration.student?.fullName ?? "Unknown student"}
                            </p>
                            <p className="text-[0.58rem] text-muted">
                              {registration.student?.studentId} ·{" "}
                              {registration.student?.department ?? "Student"}
                            </p>
                          </div>
                          <CheckCircle2 className="size-3 shrink-0 text-green" />
                        </div>
                      ))}
                </div>
              ) : (
                <div className="p-4">
                  <EmptyState
                    title="No confirmed entries yet"
                    description={
                      reg.open
                        ? "Share the public event page to open the registration desk."
                        : "Registration is closed. Manually confirm entries from the registrations desk."
                    }
                    action={
                      <ButtonLink href={`/admin/registrations?event=${event.id}`} size="sm">
                        <Plus className="size-3.5" /> Add entries
                      </ButtonLink>
                    }
                    compact
                  />
                </div>
              )}
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel>
              <PanelHeader title="Event desk" description="All the places this event lives." />
              <div className="divide-y divide-ink/6">
                {[
                  {
                    href: `/admin/events/${event.id}?tab=fixtures`,
                    icon: Swords,
                    label: "Fixtures & bracket",
                    detail: "Generate and inspect the draw",
                  },
                  {
                    href: `/admin/schedule?event=${event.id}`,
                    icon: CalendarDays,
                    label: "Schedule desk",
                    detail: "Assign times, venues & scorekeepers",
                  },
                  {
                    href: `/admin/matches?event=${event.id}`,
                    icon: Play,
                    label: "Scoring console",
                    detail: "Run live matches and confirm results",
                  },
                  {
                    href: `/admin/registrations?event=${event.id}`,
                    icon: Users,
                    label: "Entry management",
                    detail: "Confirm, reject and audit registrations",
                  },
                  {
                    href: `/admin/reports?event=${event.id}`,
                    icon: Layers,
                    label: "Event report",
                    detail: "Participation and completion stats",
                  },
                ].map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="group flex items-center gap-3 px-4 py-3 transition hover:bg-paper"
                  >
                    <span className="flex size-8 items-center justify-center rounded-lg bg-ink/[0.04] text-ink/60 transition group-hover:bg-purple/10 group-hover:text-purple">
                      <item.icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-ink">{item.label}</p>
                      <p className="text-[0.58rem] text-muted">{item.detail}</p>
                    </div>
                    <ArrowRight className="size-3 text-muted transition group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </Panel>

            {event._count.conflicts > 0 && (
              <Panel className="border-red/20">
                <PanelHeader
                  title={
                    <span className="inline-flex items-center gap-2 text-red">
                      <AlertTriangle className="size-4" /> Scheduling conflicts
                    </span>
                  }
                  description={`${event._count.conflicts} hard conflicts block a clean schedule.`}
                />
                <div className="p-4">
                  <ButtonLink
                    href={`/admin/schedule?event=${event.id}&conflicts=1`}
                    size="sm"
                    className="w-full"
                  >
                    Resolve conflicts <ArrowRight className="size-3.5" />
                  </ButtonLink>
                </div>
              </Panel>
            )}

            <Panel>
              <PanelHeader title="Recent activity" description="Latest changes to this event." />
              <div className="divide-y divide-ink/6">
                {logs.map((log) => (
                  <div key={log.id} className="px-4 py-2.5">
                    <p className="text-[0.65rem] font-bold text-ink">
                      {log.action.replaceAll(".", " · ")}
                    </p>
                    <p className="text-[0.55rem] text-muted">
                      {log.user?.name ?? "System"} · {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                ))}
                {logs.length === 0 && (
                  <p className="px-4 py-6 text-center text-[0.62rem] text-muted">
                    No activity recorded yet.
                  </p>
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {query.tab === "fixtures" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_2fr]">
          <div className="space-y-4">
            <Panel>
              <PanelHeader
                title="Fixture generator"
                description="Build the draw from confirmed entries."
              />
              <div className="p-5">
                <div className="rounded-lg bg-paper p-3.5">
                  <p className="text-[0.55rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                    Eligible participants
                  </p>
                  <p className="numeric mt-1 text-2xl font-bold text-ink">
                    {confirmedEntries}
                  </p>
                  <p className="mt-1 text-[0.6rem] text-muted">
                    {event.format === "SINGLE_ELIMINATION"
                      ? "Single-elimination bracket with automatic byes."
                      : "Round-robin league where every participant meets every other."}
                  </p>
                </div>

                {event.matches.length > 0 && (
                  <div className="mt-4 rounded-lg border border-orange/20 bg-orange/5 px-3.5 py-3 text-[0.62rem] leading-relaxed text-[#9a4a10]">
                    <p className="font-extrabold">Fixtures already exist.</p>
                    <p className="mt-1">
                      Regenerating deletes the current draw and creates a fresh one.
                      {completed > 0
                        ? " This event has confirmed results, so regeneration is blocked."
                        : " No results are confirmed yet, so it is safe to rebuild."}
                    </p>
                  </div>
                )}

                {canGenerateFixtures ? (
                  <form action={generateFixturesAction} className="mt-4 space-y-3">
                    <input type="hidden" name="eventId" value={event.id} />
                    {event.matches.length > 0 && completed === 0 && (
                      <label className="flex items-start gap-2.5 text-[0.65rem] font-semibold text-ink/70">
                        <input
                          type="checkbox"
                          name="replace"
                          className="mt-0.5 size-4 rounded border-ink/20 accent-purple"
                          required
                        />
                        Yes, replace the existing {event.matches.length} fixtures.
                      </label>
                    )}
                    <SubmitButton
                      className="w-full"
                      size="md"
                      pendingLabel="Generating fixtures…"
                      disabled={completed > 0}
                    >
                      <RefreshCcw className="size-4" />{" "}
                      {event.matches.length > 0 ? "Regenerate fixtures" : "Generate fixtures"}
                    </SubmitButton>
                    <p className="text-center text-[0.58rem] leading-relaxed text-muted">
                      Participants are seeded in entry order. Times and venues are
                      assigned from the schedule desk.
                    </p>
                  </form>
                ) : (
                  <div className="mt-4 rounded-lg border border-ink/10 bg-paper px-3.5 py-3 text-[0.62rem] leading-relaxed text-muted">
                    Fixture generation is handled by the tournament organizer. You can
                    still schedule and publish every match from the schedule desk.
                  </div>
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHeader title="Bracket health" description="Advancement wiring." />
              <div className="space-y-3 p-4 text-[0.65rem]">
                <HealthRow
                  ok={event.matches.some((match) => match.nextMatchId !== null)}
                  label="Next-match links"
                  detail={
                    event.matches.some((match) => match.nextMatchId)
                      ? "Winners advance automatically"
                      : "Final round has no successor"
                  }
                />
                <HealthRow
                  ok={event.matches.filter((match) => match.status === "BYE").length === 0 || event.format === "SINGLE_ELIMINATION"}
                  label="Byes"
                  detail={`${event.matches.filter((match) => match.status === "BYE").length} bye fixtures`}
                />
                <HealthRow
                  ok={event._count.conflicts === 0}
                  label="Schedule conflicts"
                  detail={
                    event._count.conflicts
                      ? `${event._count.conflicts} unresolved hard conflicts`
                      : "No conflicts detected"
                  }
                />
              </div>
            </Panel>
          </div>

          <Panel>
            <PanelHeader
              title="Match card"
              description={`${event.matches.length} fixtures · ${maxRound} rounds`}
              action={
                <ButtonLink href={`/admin/schedule?event=${event.id}`} size="sm" variant="outline">
                  Schedule desk
                </ButtonLink>
              }
            />
            {event.matches.length > 0 ? (
              <div>
                {Array.from(new Set(event.matches.map((match) => match.round))).map(
                  (round) => (
                    <div key={round}>
                      <div className="flex items-center justify-between border-b border-ink/8 bg-paper px-4 py-2">
                        <p className="text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-ink/60">
                          {roundName(maxRound, round)}
                        </p>
                        <span className="numeric text-[0.52rem] text-muted">
                          {event.matches.filter((match) => match.round === round).length} matches
                        </span>
                      </div>
                      {event.matches
                        .filter((match) => match.round === round)
                        .map((match) => {
                          const home = match.participants.find((p) => p.side === "HOME");
                          const away = match.participants.find((p) => p.side === "AWAY");
                          return (
                            <div
                              key={match.id}
                              className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/6 px-4 py-3 last:border-0 hover:bg-paper/60"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="numeric w-10 shrink-0 text-[0.55rem] font-bold text-muted">
                                  M{match.matchNumber}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-extrabold text-ink">
                                    {home?.team?.name ?? home?.student?.fullName ?? "TBD"}{" "}
                                    <span className="font-medium text-muted">vs</span>{" "}
                                    {away?.team?.name ?? away?.student?.fullName ?? "TBD"}
                                  </p>
                                  <p className="mt-0.5 text-[0.55rem] text-muted">
                                    {match.scheduledAt
                                      ? `${formatDate(match.scheduledAt)} · ${formatTime(match.scheduledAt)}`
                                      : "Unscheduled"}{" "}
                                    · {match.venue?.name ?? "Venue TBD"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="numeric text-sm font-bold text-ink">
                                  {match.homeScore ?? "–"} : {match.awayScore ?? "–"}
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
                                  {match.status === "COMPLETED"
                                    ? "Final"
                                    : match.status === "SCHEDULED"
                                      ? "Scheduled"
                                      : match.status.toLowerCase()}
                                </Badge>
                                <Link
                                  href={`/admin/matches/${match.id}`}
                                  aria-label={`Open scoring for match ${match.matchNumber}`}
                                  className="flex size-7 items-center justify-center rounded-full border border-ink/10 text-muted transition hover:border-purple hover:text-purple"
                                >
                                  <ArrowUpRight className="size-3" />
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="p-4">
                <EmptyState
                  title="No fixtures generated"
                  description="Confirm at least two entries, then generate the bracket or league schedule."
                />
              </div>
            )}
          </Panel>
        </div>
      )}

      {query.tab === "settings" && (
        <EventForm
          mode="update"
          event={{
            id: event.id,
            name: event.name,
            slug: event.slug,
            description: event.description,
            category: event.category,
            sport: event.sport,
            format: event.format,
            participantType: event.participantType,
            teamMinSize: event.teamMinSize,
            teamMaxSize: event.teamMaxSize,
            maxCapacity: event.maxCapacity,
            imageUrl: event.imageUrl,
            venueId: event.venueId,
            registrationOpen: event.registrationOpen,
            registrationClose: event.registrationClose,
            startDate: event.startDate,
            endDate: event.endDate,
            matchDuration: event.matchDuration,
            status: event.status,
            featured: event.featured,
            rules: event.rules,
            eligibility: event.eligibility,
            tieBreakRules: event.tieBreakRules,
          }}
          venues={await prisma.venue.findMany({
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          })}
        />
      )}

      {query.tab === "coordinators" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel>
            <PanelHeader
              title="Assigned coordinators"
              description="Coordinators can manage only the events they are assigned to."
            />
            <div className="divide-y divide-ink/6">
              {event.coordinators.map((assignment) => (
                <div key={assignment.userId} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-xs font-extrabold text-ink">{assignment.user.name}</p>
                    <p className="text-[0.58rem] text-muted">
                      {assignment.user.email} · {ROLE_LABELS[assignment.user.role] ?? assignment.user.role}
                    </p>
                  </div>
                  {isAdmin && (
                    <form action={assignCoordinatorAction}>
                      <input type="hidden" name="eventId" value={event.id} />
                      <input type="hidden" name="userId" value={assignment.userId} />
                      <SubmitButton size="sm" variant="outline" pendingLabel="Removing…">
                        Remove
                      </SubmitButton>
                    </form>
                  )}
                </div>
              ))}
              {event.coordinators.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.65rem] text-muted">
                  No coordinators assigned. Organizers and super admins can still manage this event.
                </p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Available coordinators"
              description="Add a coordinator to delegate event operations."
            />
            <div className="divide-y divide-ink/6">
              {coordinators
                .filter(
                  (coordinator) =>
                    !event.coordinators.some(
                      (assignment) => assignment.userId === coordinator.id
                    )
                )
                .map((coordinator) => (
                  <div key={coordinator.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-xs font-extrabold text-ink">{coordinator.name}</p>
                      <p className="text-[0.58rem] text-muted">{coordinator.email}</p>
                    </div>
                    <form action={assignCoordinatorAction}>
                      <input type="hidden" name="eventId" value={event.id} />
                      <input type="hidden" name="userId" value={coordinator.id} />
                      <SubmitButton size="sm" pendingLabel="Adding…" disabled={!isAdmin}>
                        <Plus className="size-3.5" /> Assign
                      </SubmitButton>
                    </form>
                  </div>
                ))}
              {coordinators.filter(
                (coordinator) =>
                  !event.coordinators.some(
                    (assignment) => assignment.userId === coordinator.id
                  )
              ).length === 0 && (
                <p className="px-4 py-8 text-center text-[0.65rem] text-muted">
                  Every active coordinator is already assigned to this event.
                </p>
              )}
            </div>
          </Panel>

          <div className="xl:col-span-2 rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-purple/8 text-purple">
                <UserCog className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">How event access works</p>
                <p className="mt-1 max-w-3xl text-[0.65rem] leading-relaxed text-muted">
                  Super admins and organizers can manage every event. Coordinators
                  only see the events assigned to them. Scorekeepers only access the
                  matches assigned to them from the scoring desk. All checks run on
                  the server — hiding a link is never the only protection.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function HealthRow({
  ok,
  label,
  detail,
}: {
  ok: boolean;
  label: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
          ok ? "bg-green/10 text-green" : "bg-orange/10 text-orange"
        )}
      >
        {ok ? <CheckCircle2 className="size-3" /> : <AlertTriangle className="size-3" />}
      </span>
      <div>
        <p className="font-extrabold text-ink">{label}</p>
        <p className="text-[0.6rem] text-muted">{detail}</p>
      </div>
    </div>
  );
}

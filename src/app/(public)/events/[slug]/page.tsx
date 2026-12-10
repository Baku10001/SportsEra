import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Crown,
  Info,
  MapPin,
  ShieldCheck,
  Swords,
  Timer,
  Trophy,
  Users,
} from "lucide-react";

import { BracketView } from "@/components/public/bracket";
import { RegistrationForm } from "@/components/public/registration-form";
import { ScheduleRow } from "@/components/public/schedule-row";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import {
  CATEGORY_LABELS,
  FORMAT_LABELS,
  getSportMeta,
} from "@/lib/constants";
import {
  formatDate,
  formatDateTime,
  initials,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getEventStandings } from "@/lib/stats";
import {
  cn,
  registrationState,
  roundName,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await prisma.event.findUnique({
    where: { slug },
    select: { name: true, description: true, imageUrl: true, sport: true },
  });
  if (!event) return { title: "Event not found" };
  return {
    title: event.name,
    description: event.description ?? `${event.sport} at the ASTRA CUP.`,
    openGraph: {
      title: `${event.name} · ASTRA ARENA`,
      description: event.description ?? undefined,
      images: event.imageUrl ? [event.imageUrl] : undefined,
    },
  };
}

const matchInclude = {
  event: { select: { name: true, slug: true, sport: true, category: true } },
  venue: { select: { name: true } },
  participants: {
    include: {
      team: { select: { id: true, name: true, logoUrl: true } },
      student: { select: { id: true, fullName: true } },
    },
  },
} as const;

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab } = await searchParams;

  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      venue: true,
      registrations: {
        where: { status: "CONFIRMED" },
        include: { student: true },
        orderBy: { registeredAt: "asc" },
      },
      teams: {
        where: { status: { in: ["CONFIRMED", "REGISTERED"] } },
        include: {
          captain: { select: { fullName: true, studentId: true } },
          members: {
            include: {
              student: {
                select: {
                  id: true,
                  fullName: true,
                  studentId: true,
                  course: true,
                  department: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { name: "asc" },
      },
      matches: {
        include: matchInclude,
        orderBy: [{ round: "asc" }, { matchNumber: "asc" }],
      },
    },
  });

  if (!event || event.status === "DRAFT" || event.status === "ARCHIVED") {
    notFound();
  }

  const sport = getSportMeta(event.sport);
  const reg = registrationState(event);
  const confirmedEntries =
    event.participantType === "TEAM" ? event.teams.length : event.registrations.length;
  const spotsLeft =
    event.maxCapacity === null ? null : Math.max(0, event.maxCapacity - confirmedEntries);
  const completedMatches = event.matches.filter((match) => match.status === "COMPLETED");
  const publishedMatches = event.matches.filter((match) => match.status !== "CANCELLED");

  const baseTab = {
    id: "overview",
    label: "Overview",
    count: null as number | null,
  };

  const tabs = [
    baseTab,
    event.participantType === "INDIVIDUAL"
      ? { id: "participants", label: "Participants", count: event.registrations.length }
      : { id: "teams", label: "Teams", count: event.teams.length },
    ...(publishedMatches.length
      ? [{ id: "fixtures", label: "Fixtures", count: publishedMatches.length }]
      : []),
    ...(event.format === "SINGLE_ELIMINATION" && publishedMatches.length
      ? [{ id: "bracket", label: "Bracket", count: null }]
      : []),
    ...(event.format === "ROUND_ROBIN"
      ? [{ id: "standings", label: "Standings", count: null }]
      : []),
    ...(completedMatches.length
      ? [{ id: "results", label: "Results", count: completedMatches.length }]
      : []),
  ];

  const activeTab = tabs.some((item) => item.id === tab)
    ? (tab as string)
    : "overview";
  const standings =
    event.format === "ROUND_ROBIN" ? await getEventStandings(event.id) : [];

  const maxRound = event.matches.length
    ? Math.max(...event.matches.map((match) => match.round))
    : 1;

  const mainImage = event.imageUrl || sport.image;
  const upcomingMatches = event.matches
    .filter((match) => match.status === "SCHEDULED" || match.status === "LIVE")
    .slice(0, 3);

  return (
    <>
      {/* ------------------------------------------------------------- hero */}
      <section className="relative isolate min-h-[78svh] overflow-hidden bg-ink pt-[76px] text-white">
        <Image
          src={mainImage}
          alt={`${event.sport} at ASTRA ARENA`}
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/85 via-transparent to-transparent" />
        <div className="absolute inset-0 line-grid opacity-25" />
        <div
          className="pointer-events-none absolute -right-32 top-1/4 size-[36rem] rounded-full opacity-25 blur-[120px]"
          style={{ background: sport.accent }}
        />
        <div
          className="absolute left-0 top-[76px] h-1 w-full"
          style={{ background: `linear-gradient(90deg, ${sport.accent}, transparent)` }}
        />

        <div className="container-wide relative z-10 flex min-h-[calc(78svh-76px)] flex-col justify-between gap-10 py-8 md:py-12">
          <div className="flex flex-wrap items-center gap-3 text-[0.6rem] font-extrabold uppercase tracking-[0.18em] text-white/40">
            <Link href="/events" className="inline-flex items-center gap-1.5 transition hover:text-white">
              <ArrowLeft className="size-3" /> All events
            </Link>
            <span>/</span>
            <span>{CATEGORY_LABELS[event.category] ?? event.category}</span>
            <span>/</span>
            <span style={{ color: sport.accent }}>{event.sport}</span>
          </div>

          <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <div className="mb-5 flex flex-wrap gap-2">
                <Badge tone={reg.open ? "green" : "light"} dot={reg.open}>
                  {reg.label}
                </Badge>
                <Badge tone="light">{FORMAT_LABELS[event.format] ?? event.format}</Badge>
                <Badge tone="light">
                  {event.participantType === "TEAM" ? "Team event" : "Individual event"}
                </Badge>
                {event.featured && <Badge tone="orange">Featured</Badge>}
              </div>
              <h1 className="display max-w-5xl text-[clamp(3.5rem,10vw,8.5rem)] leading-[0.84]">
                {event.name}
              </h1>
              <p className="mt-6 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
                {event.description}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                {reg.open ? (
                  <ButtonLink href="#register" size="lg">
                    Register now <ArrowRight className="size-4" />
                  </ButtonLink>
                ) : (
                  <ButtonLink href="#event-content" size="lg" variant="light">
                    View fixtures & results <ArrowRight className="size-4" />
                  </ButtonLink>
                )}
                <ButtonLink
                  href={`/events/${event.slug}?tab=fixtures`}
                  size="lg"
                  className="border border-white/20 bg-white/[0.04] text-white backdrop-blur hover:border-white/40 hover:bg-white/10"
                >
                  Full schedule
                </ButtonLink>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/10 backdrop-blur-md lg:w-[290px] lg:grid-cols-1">
              {[
                {
                  icon: CalendarDays,
                  label: "Event dates",
                  value: `${formatDate(event.startDate)} – ${formatDate(event.endDate)}`,
                },
                {
                  icon: MapPin,
                  label: "Venue",
                  value: event.venue?.name ?? "Campus arena",
                },
                {
                  icon: Users,
                  label: "Confirmed entries",
                  value: `${confirmedEntries}${
                    event.maxCapacity ? ` / ${event.maxCapacity}` : ""
                  }`,
                },
                {
                  icon: Clock3,
                  label: "Registration closes",
                  value: formatDateTime(event.registrationClose),
                },
              ].map((item) => (
                <div key={item.label} className="bg-ink/45 p-4">
                  <item.icon className="size-3.5" style={{ color: sport.accent }} />
                  <p className="mt-2.5 text-[0.5rem] font-extrabold uppercase tracking-[0.16em] text-white/30">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xs font-bold leading-snug text-white/75">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- tab strip */}
      <div
        id="event-content"
        className="sticky top-[76px] z-30 border-b border-ink/10 bg-white/95 backdrop-blur-xl"
      >
        <div className="container-wide flex items-center justify-between gap-4">
          <div className="hide-scrollbar flex overflow-x-auto">
            {tabs.map((item) => (
              <Link
                key={item.id}
                href={`/events/${event.slug}?tab=${item.id}`}
                className={cn(
                  "relative shrink-0 px-4 py-4 text-[0.66rem] font-extrabold uppercase tracking-[0.13em] transition first:pl-0",
                  activeTab === item.id
                    ? "text-ink"
                    : "text-muted hover:text-ink"
                )}
                aria-current={activeTab === item.id ? "page" : undefined}
              >
                {item.label}
                {item.count !== null && (
                  <span className="numeric ml-1.5 text-[0.55rem] text-muted">{item.count}</span>
                )}
                {activeTab === item.id && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-0.5"
                    style={{ background: sport.accent }}
                  />
                )}
              </Link>
            ))}
          </div>
          <div className="hidden shrink-0 items-center gap-2 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-muted sm:flex">
            <span className="size-1.5 rounded-full" style={{ background: sport.accent }} />
            Official ASTRA CUP event
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------ tab content */}
      <section className="bg-paper">
        <div className="container-wide py-10 md:py-14">
          {activeTab === "overview" && (
            <div className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
              <div className="space-y-8">
                <div className="rounded-[18px] border border-ink/8 bg-white p-6 sm:p-8">
                  <p className="eyebrow text-[0.56rem] text-muted">
                    <span className="h-px w-6" style={{ background: sport.accent }} />
                    About the event
                  </p>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {event.participantType === "TEAM"
                      ? "Bring the roster. Earn every point."
                      : "One player. One bracket. No excuses."}
                  </h2>
                  <p className="prose-arena mt-5">{event.description}</p>

                  <div className="mt-8 grid gap-4 sm:grid-cols-2">
                    {[
                      { label: "Format", value: FORMAT_LABELS[event.format] ?? event.format, icon: Swords },
                      {
                        label: "Competition type",
                        value:
                          event.participantType === "TEAM"
                            ? `Team · ${event.teamMinSize ?? 1}–${event.teamMaxSize ?? "∞"} players`
                            : "Individual entry",
                        icon: Users,
                      },
                      { label: "Match duration", value: `${event.matchDuration} minutes`, icon: Timer },
                      {
                        label: "Venue",
                        value: event.venue?.name ?? "To be confirmed",
                        icon: MapPin,
                      },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-ink/8 bg-paper p-4">
                        <item.icon className="size-4" style={{ color: sport.accent }} />
                        <p className="mt-3 text-[0.52rem] font-extrabold uppercase tracking-[0.15em] text-muted">
                          {item.label}
                        </p>
                        <p className="mt-1 text-sm font-extrabold text-ink">{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <ContentBlock title="Rules & regulations" icon={Swords} accent={sport.accent}>
                  {event.rules ?? "The official event rules will be published by the tournament organizer before the first fixture."}
                </ContentBlock>
                <ContentBlock title="Eligibility criteria" icon={ShieldCheck} accent={sport.accent}>
                  {event.eligibility ?? "Open to all currently enrolled students with an eligible college record."}
                </ContentBlock>
                <ContentBlock title="Tie-break rules" icon={Info} accent={sport.accent}>
                  {event.tieBreakRules ?? "Tie-breaks follow the official federation rules for this sport and are applied by the tournament desk."}
                </ContentBlock>

                <div className="rounded-[18px] border border-ink/8 bg-white p-6">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-sm font-extrabold text-ink">Competition path</h3>
                    <Badge tone="purple">{FORMAT_LABELS[event.format]}</Badge>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      "Registration",
                      event.format === "SINGLE_ELIMINATION" ? "Knockout rounds" : "League fixtures",
                      event.format === "SINGLE_ELIMINATION" ? "Semi-finals" : "Final standings",
                      "Champion",
                    ].map((step, index) => (
                      <div key={step} className="relative rounded-xl border border-ink/8 bg-paper p-3.5">
                        <span className="numeric text-[0.56rem] font-bold text-muted">
                          0{index + 1}
                        </span>
                        <p className="mt-3 text-xs font-extrabold text-ink">{step}</p>
                        {index < 3 && (
                          <ArrowRight className="absolute -right-2.5 top-1/2 size-3 -translate-y-1/2 text-muted/40" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <aside className="space-y-4">
                <div className="overflow-hidden rounded-[18px] border border-ink/8 bg-white">
                  <div className="p-5" style={{ background: sport.gradient }}>
                    <Trophy className="size-6 text-white/80" />
                    <p className="mt-5 text-[0.56rem] font-extrabold uppercase tracking-[0.16em] text-white/50">
                      The prize
                    </p>
                    <p className="display mt-1 text-4xl text-white">Champion</p>
                    <p className="mt-2 text-xs leading-relaxed text-white/60">
                      The {event.name} trophy and a place in the ASTRA CUP record book.
                    </p>
                  </div>
                  <div className="space-y-4 p-5">
                    <div>
                      <div className="flex justify-between text-[0.58rem] font-extrabold uppercase tracking-[0.12em]">
                        <span className="text-muted">Entry capacity</span>
                        <span className="text-ink">
                          {confirmedEntries}/{event.maxCapacity ?? "∞"}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/8">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${
                              event.maxCapacity
                                ? Math.min(100, (confirmedEntries / event.maxCapacity) * 100)
                                : 12
                            }%`,
                            background: sport.accent,
                          }}
                        />
                      </div>
                    </div>
                    <div className="space-y-2.5 border-t border-ink/8 pt-4 text-xs">
                      {[
                        ["Registration opened", formatDate(event.registrationOpen)],
                        ["Registration closes", formatDate(event.registrationClose)],
                        ["Scheduled matches", String(publishedMatches.length)],
                        ["Confirmed results", String(completedMatches.length)],
                      ].map(([label, value]) => (
                        <div key={label} className="flex items-center justify-between gap-3">
                          <span className="text-muted">{label}</span>
                          <span className="font-bold text-ink">{value}</span>
                        </div>
                      ))}
                    </div>
                    {reg.open ? (
                      <ButtonLink href="#register" className="w-full">
                        Register for this event
                      </ButtonLink>
                    ) : (
                      <div className="rounded-lg bg-paper px-3.5 py-3 text-center text-[0.65rem] font-bold text-muted">
                        Registration {reg.label.toLowerCase()}
                      </div>
                    )}
                  </div>
                </div>

                {upcomingMatches.length > 0 && (
                  <div className="rounded-[18px] border border-ink/8 bg-white">
                    <div className="flex items-center justify-between border-b border-ink/8 px-5 py-4">
                      <p className="text-xs font-extrabold text-ink">Next fixtures</p>
                      <Link
                        href={`/events/${event.slug}?tab=fixtures`}
                        className="text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-purple"
                      >
                        All
                      </Link>
                    </div>
                    <div className="divide-y divide-ink/6 px-5">
                      {upcomingMatches.map((match) => {
                        const home = match.participants.find((p) => p.side === "HOME");
                        const away = match.participants.find((p) => p.side === "AWAY");
                        return (
                          <div key={match.id} className="py-3.5">
                            <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                              {match.scheduledAt ? formatDateTime(match.scheduledAt) : "Time TBD"}
                            </p>
                            <p className="mt-1 text-xs font-bold text-ink">
                              {home?.team?.name ?? home?.student?.fullName ?? "TBD"}{" "}
                              <span className="font-medium text-muted">vs</span>{" "}
                              {away?.team?.name ?? away?.student?.fullName ?? "TBD"}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-[18px] border border-ink/8 bg-white p-5">
                  <CheckCircle2 className="size-5" style={{ color: sport.accent }} />
                  <p className="mt-3 text-sm font-extrabold text-ink">Officially scored</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Every fixture is managed by the ASTRA ARENA control room. Live
                    scores update automatically; corrections are logged and
                    reviewed.
                  </p>
                </div>
              </aside>
            </div>
          )}

          {activeTab === "participants" && (
            <div>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow text-[0.56rem] text-muted">Confirmed field</p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                    {event.registrations.length} registered players
                  </h2>
                </div>
                {reg.open && <ButtonLink href="#register" size="sm">Register a player</ButtonLink>}
              </div>
              {event.registrations.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {event.registrations.map((registration, index) =>
                    registration.student ? (
                      <div
                        key={registration.id}
                        className="flex items-center gap-4 rounded-xl border border-ink/8 bg-white p-4"
                      >
                        <span
                          className="flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold"
                          style={{ background: `${sport.accent}14`, color: sport.accent }}
                        >
                          {initials(registration.student.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-ink">
                            {registration.student.fullName}
                          </p>
                          <p className="mt-0.5 font-mono text-[0.6rem] text-muted">
                            {registration.student.studentId}
                          </p>
                          <p className="truncate text-[0.62rem] text-muted">
                            {registration.student.department ?? registration.student.course ?? "Student"}
                          </p>
                        </div>
                        <span className="numeric ml-auto text-[0.55rem] text-muted/50">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                    ) : null
                  )}
                </div>
              ) : (
                <EmptyState
                  title="No confirmed players yet"
                  description="The participant list updates as soon as verified entries are confirmed."
                  action={reg.open ? <ButtonLink href="#register" size="sm">Be the first to register</ButtonLink> : undefined}
                />
              )}
            </div>
          )}

          {activeTab === "teams" && (
            <div>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow text-[0.56rem] text-muted">The draw</p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                    {event.teams.length} confirmed teams
                  </h2>
                </div>
                {reg.open && <ButtonLink href="#register" size="sm">Enter your team</ButtonLink>}
              </div>
              {event.teams.length > 0 ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  {event.teams.map((team) => (
                    <div key={team.id} className="overflow-hidden rounded-[18px] border border-ink/8 bg-white">
                      <div className="flex items-center justify-between gap-4 border-b border-ink/8 p-5">
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span
                            className="flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
                            style={{
                              background: `${sport.accent}14`,
                              color: sport.accent,
                              border: `1px solid ${sport.accent}30`,
                            }}
                          >
                            {initials(team.name)}
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate text-base font-extrabold text-ink">{team.name}</h3>
                            <p className="mt-0.5 text-[0.62rem] text-muted">
                              Captain · {team.captain?.fullName ?? "TBD"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge tone={team.status === "CONFIRMED" ? "green" : "muted"}>
                            {team.status === "CONFIRMED" ? "Confirmed" : "Registered"}
                          </Badge>
                          <p className="numeric mt-1.5 text-[0.58rem] text-muted">
                            {team.members.length} players
                          </p>
                        </div>
                      </div>
                      <div className="grid gap-x-5 gap-y-2 p-5 sm:grid-cols-2">
                        {team.members.map((member) => (
                          <div key={member.id} className="flex items-center justify-between gap-2 border-b border-ink/5 py-1.5 last:border-0">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-ink/75">
                                {member.student.fullName}
                              </p>
                              <p className="font-mono text-[0.55rem] text-muted">
                                {member.student.studentId}
                              </p>
                            </div>
                            {member.role === "CAPTAIN" && (
                              <Crown className="size-3 shrink-0 text-orange" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="The draw is still open"
                  description="Team rosters appear here once entries are confirmed. Every player is eligibility-checked and locked to one squad per event."
                  action={reg.open ? <ButtonLink href="#register" size="sm">Bring your squad</ButtonLink> : undefined}
                />
              )}
            </div>
          )}

          {activeTab === "fixtures" && (
            <div>
              <div className="mb-6">
                <p className="eyebrow text-[0.56rem] text-muted">Match schedule</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  Fixtures & live scores
                </h2>
                <p className="mt-1 text-xs text-muted">
                  All times shown in campus local time. Only published fixtures are visible.
                </p>
              </div>
              {publishedMatches.length > 0 ? (
                <div className="space-y-8">
                  {Array.from(new Set(publishedMatches.map((match) => match.round))).map((round) => {
                    const roundMatches = publishedMatches.filter((match) => match.round === round);
                    return (
                      <div key={round} className="overflow-hidden rounded-[16px] border border-ink/8 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/8 bg-paper px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ background: sport.accent }}
                            />
                            <h3 className="text-[0.66rem] font-extrabold uppercase tracking-[0.14em] text-ink">
                              {roundName(maxRound, round)}
                            </h3>
                          </div>
                          <span className="numeric text-[0.55rem] text-muted">
                            {roundMatches.length} {roundMatches.length === 1 ? "match" : "matches"}
                          </span>
                        </div>
                        {roundMatches.map((match) => (
                          <ScheduleRow key={match.id} match={match} />
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  title="No fixtures published yet"
                  description="The organizer is drawing the bracket. Follow the live center for schedule announcements."
                  action={<ButtonLink href="/live" size="sm" variant="outline">Open live center</ButtonLink>}
                />
              )}
            </div>
          )}

          {activeTab === "bracket" && (
            <div>
              <div className="mb-6">
                <p className="eyebrow text-[0.56rem] text-muted">Knockout tree</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  Road to the final
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Winners advance automatically when a result is confirmed. A
                  drawn knockout match cannot advance without a tie-break winner.
                </p>
              </div>
              <BracketView matches={event.matches} sport={event.sport} />
            </div>
          )}

          {activeTab === "standings" && (
            <div>
              <div className="mb-6">
                <p className="eyebrow text-[0.56rem] text-muted">League table</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  Championship standings
                </h2>
              </div>
              <div className="overflow-hidden rounded-[16px] border border-ink/8 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left">
                    <thead>
                      <tr className="border-b border-ink/8 bg-paper text-[0.55rem] font-extrabold uppercase tracking-[0.15em] text-muted">
                        <th className="w-16 px-5 py-3.5">Rank</th>
                        <th className="px-4 py-3.5">Team / player</th>
                        <th className="px-4 py-3.5 text-right">P</th>
                        <th className="px-4 py-3.5 text-right">W</th>
                        <th className="px-4 py-3.5 text-right">L</th>
                        <th className="px-5 py-3.5 text-right">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((row) => (
                        <tr key={row.key} className="border-b border-ink/6 last:border-0 hover:bg-paper">
                          <td className="px-5 py-3.5">
                            <span
                              className="numeric inline-flex size-8 items-center justify-center rounded-lg text-xs font-bold"
                              style={{
                                background: row.rank === 1 ? sport.accent : "#10111608",
                                color: row.rank === 1 ? "#fff" : "#92929B",
                              }}
                            >
                              {String(row.rank).padStart(2, "0")}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-sm font-extrabold text-ink">{row.name}</td>
                          <td className="numeric px-4 py-3.5 text-right text-sm text-ink/55">{row.played}</td>
                          <td className="numeric px-4 py-3.5 text-right text-sm text-green">{row.wins}</td>
                          <td className="numeric px-4 py-3.5 text-right text-sm text-muted">{row.losses}</td>
                          <td className="numeric px-5 py-3.5 text-right text-base font-bold text-ink">{row.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {standings.length === 0 && (
                  <EmptyState
                    title="The table is not open yet"
                    description="Standings appear after the first confirmed league result."
                    compact
                  />
                )}
              </div>
            </div>
          )}

          {activeTab === "results" && (
            <div>
              <div className="mb-6">
                <p className="eyebrow text-[0.56rem] text-muted">Official scorebook</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  Confirmed results
                </h2>
              </div>
              {completedMatches.length > 0 ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  {[...completedMatches]
                    .sort((a, b) => b.round - a.round || b.matchNumber - a.matchNumber)
                    .map((match) => {
                      const home = match.participants.find((p) => p.side === "HOME");
                      const away = match.participants.find((p) => p.side === "AWAY");
                      const homeName = home?.team?.name ?? home?.student?.fullName ?? "TBD";
                      const awayName = away?.team?.name ?? away?.student?.fullName ?? "TBD";
                      const homeWon = match.winnerSide === "HOME";
                      return (
                        <div key={match.id} className="overflow-hidden rounded-[16px] border border-ink/8 bg-white">
                          <div className="flex items-center justify-between border-b border-ink/8 bg-paper px-4 py-2.5">
                            <span className="text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted">
                              {roundName(maxRound, match.round)} · M{match.matchNumber}
                            </span>
                            <Badge tone="green">Final</Badge>
                          </div>
                          <div className="p-4">
                            <div className="flex items-center justify-between gap-4">
                              <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                  {homeWon && <Crown className="size-3.5 text-orange" />}
                                  <span className={`text-sm font-extrabold ${homeWon ? "text-ink" : "text-ink/55"}`}>
                                    {homeName}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {!homeWon && match.winnerSide === "AWAY" && (
                                    <Crown className="size-3.5 text-orange" />
                                  )}
                                  <span className={`text-sm font-extrabold ${!homeWon ? "text-ink" : "text-ink/55"}`}>
                                    {awayName}
                                  </span>
                                </div>
                              </div>
                              <div className="numeric text-right">
                                <p className={`text-2xl font-bold ${homeWon ? "text-ink" : "text-ink/40"}`}>
                                  {match.homeScore ?? "–"}
                                </p>
                                <p className={`text-2xl font-bold ${!homeWon ? "text-ink" : "text-ink/40"}`}>
                                  {match.awayScore ?? "–"}
                                </p>
                              </div>
                            </div>
                            <div className="mt-4 flex items-center justify-between border-t border-ink/6 pt-3 text-[0.6rem] text-muted">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3" /> {match.venue?.name ?? "Campus"}
                              </span>
                              <span>{match.scheduledAt ? formatDateTime(match.scheduledAt) : formatDate(event.endDate)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <EmptyState
                  title="No results confirmed yet"
                  description="Final scores appear here once the scorekeeper submits and confirms the match result."
                />
              )}
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------- registration */}
      <section id="register" className="border-y border-ink/8 bg-white">
        <div className="container-wide grid gap-8 py-12 md:py-16 lg:grid-cols-[0.65fr_1.35fr] lg:items-start">
          <div>
            <p className="eyebrow text-[0.56rem] text-muted">
              <span className="h-px w-6 bg-purple" /> Registration desk
            </p>
            <h2 className="display mt-4 text-[clamp(2.8rem,5vw,5rem)]">
              Put your name
              <br />
              <span className="text-purple">on the sheet.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              Entries are checked against the official student record in real
              time. Duplicate registrations, ineligible players and over-capacity
              squads are stopped before they reach the draw.
            </p>
            <div className="mt-6 flex items-center gap-2 text-[0.62rem] font-bold text-muted">
              <Award className="size-3.5 text-orange" />
              {reg.open
                ? `${spotsLeft === null ? "Open" : spotsLeft} ${spotsLeft === 1 ? "spot" : "spots"} remaining · closes ${formatDate(event.registrationClose)}`
                : `${event.name} · registration closed`}
            </div>
          </div>
          <RegistrationForm
            event={{
              id: event.id,
              name: event.name,
              slug: event.slug,
              participantType: event.participantType,
              teamMinSize: event.teamMinSize,
              teamMaxSize: event.teamMaxSize,
              maxCapacity: event.maxCapacity,
              registrationClose: event.registrationClose,
            }}
            registrationOpen={reg.open && event.status !== "CANCELLED"}
            confirmedEntries={confirmedEntries}
            spotsLeft={spotsLeft}
          />
        </div>
      </section>
    </>
  );
}

function ContentBlock({
  title,
  icon: Icon,
  accent,
  children,
}: {
  title: string;
  icon: typeof Info;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[18px] border border-ink/8 bg-white p-6 sm:p-7">
      <div className="flex items-center gap-2.5">
        <span
          className="flex size-8 items-center justify-center rounded-full"
          style={{ background: `${accent}12`, color: accent }}
        >
          <Icon className="size-4" />
        </span>
        <h3 className="text-sm font-extrabold text-ink">{title}</h3>
      </div>
      <p className="prose-arena mt-4">{children}</p>
    </div>
  );
}

import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin, Timer } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getSportMeta } from "@/lib/constants";
import { formatDateShort, formatTime } from "@/lib/format";
import { cn, initials } from "@/lib/utils";

export type ScheduleMatch = {
  id: string;
  round: number;
  matchNumber: number;
  status: string;
  scheduledAt: Date | null;
  homeScore: number | null;
  awayScore: number | null;
  event: { name: string; slug: string; sport: string; category: string };
  venue: { name: string } | null;
  participants: Array<{
    side: string;
    team: { name: string } | null;
    student: { fullName: string } | null;
  }>;
};

export function MatchSideNames({ match }: { match: ScheduleMatch }) {
  const home = match.participants.find((p) => p.side === "HOME");
  const away = match.participants.find((p) => p.side === "AWAY");
  const homeName = home?.team?.name ?? home?.student?.fullName ?? "TBD";
  const awayName = away?.team?.name ?? away?.student?.fullName ?? "TBD";
  return (
    <span>
      {homeName} <span className="text-muted">vs</span> {awayName}
    </span>
  );
}

export function ScheduleRow({ match }: { match: ScheduleMatch }) {
  const sport = getSportMeta(match.event.sport);

  return (
    <Link
      href={`/events/${match.event.slug}?tab=fixtures#match-${match.id}`}
      className="group grid grid-cols-[64px_1fr] gap-x-4 gap-y-3 border-b border-ink/8 px-1 py-4 transition last:border-0 hover:bg-ink/[0.025] sm:grid-cols-[80px_1.1fr_1.4fr_0.8fr_32px] sm:items-center sm:gap-4 sm:px-4"
    >
      <div className="flex items-center gap-2 sm:block">
        <p className="numeric text-base font-bold text-ink">{formatTime(match.scheduledAt)}</p>
        <p className="text-[0.58rem] font-bold uppercase tracking-[0.12em] text-muted sm:mt-1">
          {formatDateShort(match.scheduledAt)}
        </p>
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full" style={{ background: sport.accent }} />
          <p className="truncate text-[0.62rem] font-extrabold uppercase tracking-[0.13em] text-muted">
            {match.event.name}
          </p>
          {match.status === "LIVE" && (
            <Badge tone="red" dot className="px-2 py-0.5 text-[0.5rem]">
              Live
            </Badge>
          )}
        </div>
        <p className="mt-1 truncate text-sm font-bold text-ink">
          <MatchSideNames match={match} />
        </p>
      </div>

      <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.65rem] font-semibold text-muted sm:col-span-1">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-3" /> {match.venue?.name ?? "Venue TBD"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Timer className="size-3" /> Round {match.round}
        </span>
        <span className="hidden items-center gap-1.5 lg:inline-flex">
          <CalendarDays className="size-3" /> Match {match.matchNumber}
        </span>
      </div>

      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
        <span className="numeric text-sm font-bold text-ink">
          {match.homeScore ?? "–"} : {match.awayScore ?? "–"}
        </span>
        <Badge tone={match.status === "LIVE" ? "red" : match.status === "COMPLETED" ? "green" : "muted"}>
          {match.status === "LIVE"
            ? "Live"
            : match.status === "COMPLETED"
              ? "Final"
              : match.status === "BYE"
                ? "Bye"
                : "Scheduled"}
        </Badge>
      </div>

      <span className="hidden size-8 items-center justify-center rounded-full border border-ink/10 text-muted transition group-hover:border-purple group-hover:bg-purple group-hover:text-white sm:inline-flex">
        <ArrowUpRight className="size-3.5" />
      </span>
    </Link>
  );
}

export function TeamAvatar({
  name,
  accent,
  size = "md",
}: {
  name: string;
  accent: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border font-extrabold",
        size === "sm" ? "size-7 text-[0.55rem]" : size === "lg" ? "size-12 text-sm" : "size-9 text-[0.62rem]"
      )}
      style={{
        borderColor: `${accent}40`,
        background: `${accent}15`,
        color: accent,
      }}
    >
      {initials(name)}
    </span>
  );
}

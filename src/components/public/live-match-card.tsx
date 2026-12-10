import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { StatusDot } from "@/components/ui/primitives";
import { getSportMeta } from "@/lib/constants";
import { formatTime } from "@/lib/format";
import { cn, initials } from "@/lib/utils";

export type PublicMatch = {
  id: string;
  round: number;
  matchNumber: number;
  status: string;
  scheduledAt: Date | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerSide: string | null;
  event: { name: string; slug: string; sport: string; category: string };
  venue: { name: string } | null;
  participants: Array<{
    side: string;
    team: { id: string; name: string; logoUrl: string | null } | null;
    student: { id: string; fullName: string } | null;
  }>;
};

function sideData(match: PublicMatch, side: "HOME" | "AWAY") {
  const participant = match.participants.find((item) => item.side === side);
  return {
    name: participant?.team?.name ?? participant?.student?.fullName ?? "TBD",
    logo: participant?.team?.logoUrl ?? null,
    isWinner: match.winnerSide === side,
  };
}

export function LiveMatchCard({
  match,
  className,
}: {
  match: PublicMatch;
  className?: string;
}) {
  const sport = getSportMeta(match.event.sport);
  const home = sideData(match, "HOME");
  const away = sideData(match, "AWAY");
  const live = match.status === "LIVE";
  const final = match.status === "COMPLETED";

  return (
    <Link
      href={`/events/${match.event.slug}?tab=fixtures#match-${match.id}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-[16px] border border-white/10 bg-white/[0.045] p-5 transition duration-300 hover:border-white/25 hover:bg-white/[0.07]",
        className
      )}
    >
      <div
        className="pointer-events-none absolute -right-12 -top-16 size-40 rounded-full opacity-20 blur-3xl transition-opacity group-hover:opacity-30"
        style={{ background: sport.accent }}
      />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {live ? (
            <Badge tone="red" dot className="border-red/30 bg-red/15 text-[#ff8da4]">
              Live
            </Badge>
          ) : (
            <Badge tone="light">{final ? "Final" : "Next up"}</Badge>
          )}
          <span className="text-[0.62rem] font-extrabold uppercase tracking-[0.16em] text-white/40">
            {match.event.name}
          </span>
        </div>
        <ArrowUpRight className="size-4 text-white/30 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
      </div>

      <div className="mt-6 space-y-3">
        {[
          { ...home, score: match.homeScore },
          { ...away, score: match.awayScore },
        ].map((side) => (
          <div
            key={side.name}
            className={cn(
              "flex items-center justify-between gap-4 rounded-lg px-2.5 py-2 transition",
              side.isWinner && "bg-white/[0.07]"
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border text-[0.62rem] font-extrabold"
                style={{
                  borderColor: `${sport.accent}55`,
                  background: `${sport.accent}1f`,
                  color: sport.accent,
                }}
              >
                {side.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={side.logo} alt="" className="size-full object-cover" />
                ) : (
                  initials(side.name)
                )}
              </span>
              <div className="min-w-0">
                <p className={cn("truncate text-sm font-extrabold", side.isWinner ? "text-white" : "text-white/75")}>
                  {side.name}
                </p>
                {side.isWinner && (
                  <span className="text-[0.52rem] font-extrabold uppercase tracking-[0.16em]" style={{ color: sport.accent }}>
                    Winner
                  </span>
                )}
              </div>
            </div>
            <span
              key={side.score}
              className={cn(
                "numeric text-3xl font-bold leading-none",
                live ? "text-white" : side.isWinner ? "text-white" : "text-white/45"
              )}
            >
              {side.score ?? "–"}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[0.6rem] font-semibold text-white/35">
        <span className="inline-flex items-center gap-1.5">
          <StatusDot tone={live ? "live" : "purple"} pulse={live} />
          {live ? "In progress" : final ? "Result confirmed" : "Scheduled"}
          {match.scheduledAt && ` · ${formatTime(match.scheduledAt)}`}
        </span>
        {match.venue && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" /> {match.venue.name}
          </span>
        )}
      </div>
    </Link>
  );
}

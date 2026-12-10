import { Crown, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getSportMeta } from "@/lib/constants";
import { cn, initials, roundName } from "@/lib/utils";

type BracketMatch = {
  id: string;
  round: number;
  matchNumber: number;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  winnerSide: string | null;
  participants: Array<{
    side: string;
    team: { id: string; name: string } | null;
    student: { id: string; fullName: string } | null;
  }>;
};

function side(match: BracketMatch, sideName: "HOME" | "AWAY") {
  const participant = match.participants.find((p) => p.side === sideName);
  return {
    name: participant?.team?.name ?? participant?.student?.fullName ?? "TBD",
    isWinner: match.winnerSide === sideName,
    score:
      sideName === "HOME" ? match.homeScore : match.awayScore,
  };
}

export function BracketView({
  matches,
  sport,
}: {
  matches: BracketMatch[];
  sport: string;
}) {
  const meta = getSportMeta(sport);
  const rounds = Array.from(new Set(matches.map((match) => match.round))).sort(
    (a, b) => a - b
  );
  const totalRounds = rounds.length ? Math.max(...rounds) : 1;
  const finalRoundMatches = matches.filter((match) => match.round === totalRounds);
  const finalMatch = finalRoundMatches[0];
  const finalHome = finalMatch ? side(finalMatch, "HOME") : null;
  const finalAway = finalMatch ? side(finalMatch, "AWAY") : null;
  const champion =
    finalMatch?.status === "COMPLETED"
      ? finalMatch.winnerSide === "HOME"
        ? finalHome?.name
        : finalAway?.name
      : null;

  if (!matches.length) {
    return (
      <div className="rounded-[18px] border border-dashed border-ink/15 bg-white p-10 text-center">
        <Trophy className="mx-auto size-7 text-muted" />
        <p className="mt-3 text-sm font-extrabold text-ink">The bracket is being drawn.</p>
        <p className="mt-1 text-xs text-muted">
          Fixtures and seeding will appear here once the organizer publishes them.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[18px] bg-ink text-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full" style={{ background: `${meta.accent}20`, color: meta.accent }}>
            <Trophy className="size-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold">Knockout bracket</p>
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-white/35">
              {matches.filter((m) => m.status !== "BYE").length} matches · {totalRounds} rounds
            </p>
          </div>
        </div>
        <Badge tone="light">Winner advances automatically</Badge>
      </div>

      <div className="thin-scrollbar overflow-x-auto">
        <div className="flex min-w-max gap-6 p-5 sm:gap-8 sm:p-7">
          {rounds.map((round, roundIndex) => {
            const roundMatches = matches.filter((match) => match.round === round);
            const isLast = roundIndex === rounds.length - 1;
            return (
              <div
                key={round}
                className={cn("flex flex-col", isLast ? "min-w-[250px]" : "min-w-[240px]")}
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-[0.58rem] font-extrabold uppercase tracking-[0.17em] text-white/35">
                    {roundName(totalRounds, round)}
                  </p>
                  <span className="numeric text-[0.55rem] text-white/20">
                    {String(round).padStart(2, "0")}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-around gap-4">
                  {roundMatches.map((match) => (
                    <div key={match.id} className="group relative">
                      <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] transition hover:border-white/25">
                        <div className="flex items-center justify-between border-b border-white/[0.07] px-2.5 py-1.5 text-[0.5rem] font-extrabold uppercase tracking-[0.12em] text-white/25">
                          <span>M{match.matchNumber}</span>
                          {match.status === "LIVE" ? (
                            <span className="flex items-center gap-1 text-red">
                              <span className="size-1 animate-pulse-live rounded-full bg-red" /> Live
                            </span>
                          ) : match.status === "BYE" ? (
                            <span className="text-white/30">Bye</span>
                          ) : (
                            <span>{match.status === "COMPLETED" ? "Final" : "TBD"}</span>
                          )}
                        </div>
                        {(["HOME", "AWAY"] as const).map((sideName) => {
                          const team = side(match, sideName);
                          return (
                            <div
                              key={sideName}
                              className={cn(
                                "flex items-center justify-between gap-2 border-b border-white/[0.06] px-2.5 py-2 last:border-0",
                                team.isWinner && "bg-white/[0.07]"
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="flex size-5 shrink-0 items-center justify-center rounded text-[0.46rem] font-bold"
                                  style={{
                                    background: `${meta.accent}18`,
                                    color: team.name === "TBD" ? "rgba(255,255,255,.3)" : meta.accent,
                                  }}
                                >
                                  {team.name === "TBD" ? "?" : initials(team.name)}
                                </span>
                                <span
                                  className={cn(
                                    "truncate text-[0.66rem] font-bold",
                                    team.isWinner ? "text-white" : "text-white/55"
                                  )}
                                >
                                  {team.name}
                                </span>
                              </div>
                              <span
                                className={cn(
                                  "numeric text-xs font-bold",
                                  team.isWinner ? "text-white" : "text-white/35"
                                )}
                              >
                                {team.score ?? "–"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      {!isLast && (
                        <span className="absolute -right-6 top-1/2 hidden h-px w-6 bg-white/10 sm:block" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="flex min-w-[200px] flex-col justify-center">
            <p className="mb-4 text-[0.58rem] font-extrabold uppercase tracking-[0.17em] text-white/35">
              Champion
            </p>
            <div
              className="rounded-xl border p-4"
              style={{
                borderColor: champion ? `${meta.accent}60` : "rgba(255,255,255,.1)",
                background: champion ? `${meta.accent}12` : "rgba(255,255,255,.03)",
              }}
            >
              <Crown className="size-5" style={{ color: champion ? meta.accent : "rgba(255,255,255,.25)" }} />
              <p className="mt-3 text-sm font-extrabold text-white">
                {champion ?? "To be decided"}
              </p>
              <p className="mt-1 text-[0.56rem] font-bold uppercase tracking-[0.14em] text-white/30">
                {champion ? "Title confirmed" : "Final result pending"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { MATCH_STATUS_LABELS } from "@/lib/constants";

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
    team: { name: string } | null;
    student: { fullName: string } | null;
  }>;
};

function sideName(match: BracketMatch, side: "HOME" | "AWAY"): string {
  const participant = match.participants.find((p) => p.side === side);
  return participant?.team?.name ?? participant?.student?.fullName ?? "TBD";
}

function roundLabel(round: number, totalRounds: number): string {
  const remaining = totalRounds - round;
  if (remaining === 0) return "Final";
  if (remaining === 1) return "Semi-finals";
  if (remaining === 2) return "Quarter-finals";
  return `Round ${round}`;
}

export function Bracket({ matches }: { matches: BracketMatch[] }) {
  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
        <p className="display text-2xl text-ink/55">The bracket is not set yet</p>
        <p className="mt-2 text-sm text-muted">
          Fixtures will appear here once the organizer generates the draw.
        </p>
      </div>
    );
  }

  const maxRound = Math.max(...matches.map((match) => match.round));
  const rounds = Array.from({ length: maxRound }, (_, index) => index + 1);

  return (
    <div className="bracket-scroll thin-scroll">
      <div className="bracket">
        {rounds.map((round) => {
          const roundMatches = matches
            .filter((match) => match.round === round)
            .sort((a, b) => a.matchNumber - b.matchNumber);
          return (
            <div key={round} className="bracket-round">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                {roundLabel(round, maxRound)}
                <span className="ml-2 text-ink/25">M{roundMatches.length}</span>
              </p>
              {roundMatches.map((match) => {
                const home = sideName(match, "HOME");
                const away = sideName(match, "AWAY");
                return (
                  <div key={match.id} className="bracket-match">
                    <div className="flex items-center justify-between border-b border-line bg-paper px-3 py-1.5">
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                        Match {match.matchNumber}
                      </span>
                      <span
                        className={`font-mono text-[8px] font-bold uppercase tracking-[0.08em] ${
                          match.status === "LIVE"
                            ? "text-competition"
                            : match.status === "COMPLETED"
                              ? "text-sport-green"
                              : "text-muted"
                        }`}
                      >
                        {MATCH_STATUS_LABELS[match.status] ?? match.status}
                      </span>
                    </div>
                    <div
                      className="bracket-side"
                      data-winner={match.winnerSide === "HOME"}
                      data-live={match.status === "LIVE"}
                    >
                      <span className="truncate">{home}</span>
                      <span className="font-mono-num text-[12px] font-bold">
                        {match.status === "BYE" ? "BYE" : (match.homeScore ?? "–")}
                      </span>
                    </div>
                    <div
                      className="bracket-side"
                      data-winner={match.winnerSide === "AWAY"}
                      data-live={match.status === "LIVE"}
                    >
                      <span className="truncate">{away}</span>
                      <span className="font-mono-num text-[12px] font-bold">
                        {match.status === "BYE" ? "BYE" : (match.awayScore ?? "–")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

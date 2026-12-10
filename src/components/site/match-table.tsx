import { MATCH_STATUS_LABELS } from "@/lib/constants";
import { formatDateShort, formatTime } from "@/lib/format";

export type MatchRowData = {
  id: string;
  round: number;
  matchNumber: number;
  scheduledAt: Date | string | null;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  winnerSide: string | null;
  venue: { name: string } | null;
  participants: Array<{
    side: string;
    team: { name: string } | null;
    student: { fullName: string } | null;
  }>;
};

function nameFor(match: MatchRowData, side: "HOME" | "AWAY"): string {
  const participant = match.participants.find((p) => p.side === side);
  return participant?.team?.name ?? participant?.student?.fullName ?? "TBD";
}

function statusClass(status: string): string {
  if (status === "LIVE") return "badge badge-live";
  if (status === "COMPLETED") return "badge badge-green";
  if (status === "DISPUTED") return "badge badge-orange";
  if (status === "BYE") return "badge";
  if (status === "CANCELLED") return "badge";
  return "badge badge-purple";
}

export function MatchTable({
  matches,
  emptyLabel = "No fixtures have been generated yet.",
  showRound = true,
}: {
  matches: MatchRowData[];
  emptyLabel?: string;
  showRound?: boolean;
}) {
  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
        <p className="display text-2xl text-ink/55">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className="table-shell">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {showRound && <th>Round</th>}
              <th>Date</th>
              <th>Match-up</th>
              <th className="text-center">Score</th>
              <th>Venue</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((match) => {
              const homeName = nameFor(match, "HOME");
              const awayName = nameFor(match, "AWAY");
              const completed = match.status === "COMPLETED" && match.winnerSide;
              return (
                <tr key={match.id}>
                  {showRound && (
                    <td className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                      R{match.round} · M{match.matchNumber}
                    </td>
                  )}
                  <td className="whitespace-nowrap">
                    <p className="font-mono text-[11px] font-bold">
                      {match.scheduledAt ? formatDateShort(match.scheduledAt) : "TBA"}
                    </p>
                    <p className="text-[10px] text-muted">
                      {match.scheduledAt ? formatTime(match.scheduledAt) : "—"}
                    </p>
                  </td>
                  <td>
                    <p
                      className={`text-[12px] ${
                        completed && match.winnerSide === "HOME"
                          ? "font-extrabold text-ink"
                          : "font-semibold text-ink/70"
                      }`}
                    >
                      {homeName}
                    </p>
                    <p
                      className={`text-[12px] ${
                        completed && match.winnerSide === "AWAY"
                          ? "font-extrabold text-ink"
                          : "font-semibold text-ink/70"
                      }`}
                    >
                      {awayName}
                    </p>
                  </td>
                  <td className="text-center">
                    <p className="font-mono-num text-[13px] font-bold">
                      {match.status === "BYE"
                        ? "BYE"
                        : `${match.homeScore ?? "–"} : ${match.awayScore ?? "–"}`}
                    </p>
                  </td>
                  <td className="text-[11px] text-muted">{match.venue?.name ?? "TBA"}</td>
                  <td>
                    <span className={statusClass(match.status)}>
                      {match.status === "LIVE" && <span className="pulse-dot" />}
                      {MATCH_STATUS_LABELS[match.status] ?? match.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

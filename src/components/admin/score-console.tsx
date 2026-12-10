"use client";

import { useState } from "react";
import {
  CheckCircle2,
  LoaderCircle,
  Minus,
  Play,
  Plus,
  Radio,
  Trophy,
} from "lucide-react";
import { useFormStatus } from "react-dom";

import {
  completeMatchAction,
  startMatchAction,
  updateLiveScoreAction,
} from "@/actions/admin/matches";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

export function ScoreConsole({
  matchId,
  homeName,
  awayName,
  initialHome,
  initialAway,
  status,
  winnerSide,
  canScore,
  eventFormat,
}: {
  matchId: string;
  homeName: string;
  awayName: string;
  initialHome: number | null;
  initialAway: number | null;
  status: string;
  winnerSide: string | null;
  canScore: boolean;
  eventFormat: string;
}) {
  const [home, setHome] = useState(initialHome ?? 0);
  const [away, setAway] = useState(initialAway ?? 0);

  const isLive = status === "LIVE";
  const isFinal = status === "COMPLETED";
  const isScheduled = status === "SCHEDULED";
  const allowDraw = eventFormat === "ROUND_ROBIN";

  return (
    <div className="overflow-hidden rounded-[18px] bg-ink text-white shadow-[0_24px_60px_-32px_rgba(16,17,22,0.6)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3">
        <span className="inline-flex items-center gap-2 text-[0.58rem] font-extrabold uppercase tracking-[0.16em] text-white/50">
          {isLive ? (
            <>
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-red opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-red" />
              </span>
              Live scoreboard
            </>
          ) : isFinal ? (
            <>
              <Trophy className="size-3.5 text-orange" /> Final result
            </>
          ) : (
            <>
              <Radio className="size-3.5 text-white/40" /> Match not started
            </>
          )}
        </span>
        <span className="font-mono text-[0.5rem] uppercase tracking-[0.14em] text-white/30">
          {allowDraw ? "Draws allowed" : "Winner required"}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch">
        <ScoreSide
          name={homeName}
          score={home}
          side="HOME"
          live={isLive}
          canScore={canScore}
          winner={isFinal && winnerSide === "HOME"}
          lose={isFinal && winnerSide === "AWAY"}
          onChange={setHome}
        />
        <div className="flex flex-col items-center justify-center border-x border-white/8 px-3 py-6">
          <span className="font-mono text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/25">
            vs
          </span>
          <span
            className={cn(
              "mt-2 rounded-full px-2.5 py-1 text-[0.48rem] font-extrabold uppercase tracking-[0.14em]",
              isLive
                ? "bg-red text-white"
                : isFinal
                  ? "bg-green/20 text-green"
                  : "bg-white/8 text-white/40"
            )}
          >
            {isLive ? "Live" : isFinal ? "Final" : status.toLowerCase()}
          </span>
        </div>
        <ScoreSide
          name={awayName}
          score={away}
          side="AWAY"
          live={isLive}
          canScore={canScore}
          winner={isFinal && winnerSide === "AWAY"}
          lose={isFinal && winnerSide === "HOME"}
          onChange={setAway}
        />
      </div>

      <div className="border-t border-white/10 p-4 sm:p-5">
        {isScheduled && canScore && (
          <form action={startMatchAction} className="flex flex-col items-center gap-2">
            <input type="hidden" name="matchId" value={matchId} />
            <StartButton />
            <p className="text-center text-[0.58rem] leading-relaxed text-white/35">
              Starting locks in the participants, opens live scoring and sends the
              scoreboard to the public site.
            </p>
          </form>
        )}

        {isLive && canScore && (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <form action={updateLiveScoreAction}>
                <input type="hidden" name="matchId" value={matchId} />
                <input type="hidden" name="homeScore" value={home} />
                <input type="hidden" name="awayScore" value={away} />
                <SubmitButton
                  variant="outline"
                  size="sm"
                  className="w-full border-white/15 bg-transparent text-white hover:border-white hover:bg-white hover:text-ink"
                  pendingLabel="Saving score…"
                >
                  Save live score
                </SubmitButton>
              </form>
              <form
                action={completeMatchAction}
                onSubmit={(event) => {
                  if (
                    !window.confirm(
                      `Confirm the final result ${homeName} ${home} – ${away} ${awayName}? The winner advances automatically and the result appears on the public site.`
                    )
                  ) {
                    event.preventDefault();
                  }
                }}
              >
                <input type="hidden" name="matchId" value={matchId} />
                <input type="hidden" name="homeScore" value={home} />
                <input type="hidden" name="awayScore" value={away} />
                <SubmitButton
                  size="sm"
                  className="w-full bg-green text-white hover:bg-[#117d4d]"
                  pendingLabel="Confirming…"
                >
                  <CheckCircle2 className="size-4" /> End match & confirm result
                </SubmitButton>
              </form>
            </div>
            <p className="text-center text-[0.55rem] text-white/30">
              A correction after confirmation requires a written reason and is
              recorded in the audit trail.
            </p>
          </div>
        )}

        {isFinal && (
          <p className="text-center text-[0.62rem] leading-relaxed text-white/45">
            This result is confirmed.{" "}
            {winnerSide
              ? `${winnerSide === "HOME" ? homeName : awayName} advances or takes the win.`
              : "The match ended in a draw."}
          </p>
        )}

        {!canScore && !isFinal && (
          <p className="text-center text-[0.62rem] leading-relaxed text-white/40">
            You have view-only access. A scorekeeper or administrator must run this
            match.
          </p>
        )}

        {["BYE", "CANCELLED", "DISPUTED"].includes(status) && (
          <p className="text-center text-[0.62rem] leading-relaxed text-white/40">
            {status === "BYE"
              ? "This is a bye — the participant advances without playing."
              : `This match is ${status.toLowerCase()}. Reset it from the match controls to reopen scoring.`}
          </p>
        )}
      </div>
    </div>
  );
}

function ScoreSide({
  name,
  score,
  side,
  live,
  canScore,
  winner,
  lose,
  onChange,
}: {
  name: string;
  score: number;
  side: "HOME" | "AWAY";
  live: boolean;
  canScore: boolean;
  winner: boolean;
  lose: boolean;
  onChange: (value: number) => void;
}) {
  const editable = live && canScore;
  return (
    <div className={cn("px-4 py-6 text-center sm:px-6", winner && "bg-green/8")}>
      <p
        className={cn(
          "mx-auto max-w-[180px] truncate text-xs font-extrabold uppercase tracking-[0.12em] sm:text-sm",
          lose ? "text-white/45" : "text-white/85"
        )}
        title={name}
      >
        {name}
      </p>
      <p className="mt-1 font-mono text-[0.48rem] uppercase tracking-[0.18em] text-white/25">
        {side}
        {winner ? " · Winner" : ""}
      </p>
      <div className="mt-3 flex items-center justify-center gap-2">
        {editable && (
          <button
            type="button"
            onClick={() => onChange(Math.max(0, score - 1))}
            aria-label={`Decrease ${name} score`}
            className="flex size-7 items-center justify-center rounded-full border border-white/15 text-white/50 transition hover:border-white/40 hover:text-white"
          >
            <Minus className="size-3" />
          </button>
        )}
        <span
          className={cn(
            "numeric min-w-[64px] text-[clamp(2.6rem,6vw,4rem)] font-bold leading-none tabular-nums",
            winner ? "text-green" : lose ? "text-white/40" : "text-white"
          )}
        >
          {score}
        </span>
        {editable && (
          <button
            type="button"
            onClick={() => onChange(score + 1)}
            aria-label={`Increase ${name} score`}
            className="flex size-7 items-center justify-center rounded-full border border-white/15 text-white/50 transition hover:border-white/40 hover:text-white"
          >
            <Plus className="size-3" />
          </button>
        )}
      </div>
      {editable && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {[1, 2, 3, 5].map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => onChange(score + step)}
              className="rounded-full border border-white/12 px-2.5 py-1 text-[0.55rem] font-extrabold text-white/50 transition hover:border-white/35 hover:text-white"
            >
              +{step}
            </button>
          ))}
          <input
            type="number"
            min={0}
            max={999}
            value={score}
            onChange={(event) => {
              const next = Number(event.target.value);
              onChange(Number.isFinite(next) ? Math.max(0, Math.min(999, next)) : 0);
            }}
            aria-label={`Set ${name} score`}
            className="h-6 w-12 rounded border border-white/15 bg-transparent text-center font-mono text-[0.62rem] text-white outline-none focus:border-white/50"
          />
        </div>
      )}
    </div>
  );
}

function StartButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-purple px-6 text-sm font-extrabold text-white transition hover:bg-purple-hi disabled:opacity-60"
    >
      {pending ? (
        <>
          <LoaderCircle className="size-4 animate-spin" /> Starting…
        </>
      ) : (
        <>
          <Play className="size-4" /> Start match
        </>
      )}
    </button>
  );
}

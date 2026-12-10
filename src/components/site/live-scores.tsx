"use client";

import { MapPin, Radio, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { formatDateShort, formatTime } from "@/lib/format";
import type { LivePayload, PublicMatch } from "@/lib/public-types";

function MatchCard({ match, live }: { match: PublicMatch; live: boolean }) {
  const homeWon = match.winnerSide === "HOME";
  const awayWon = match.winnerSide === "AWAY";

  return (
    <Link
      href={`/events/${match.eventSlug}?tab=fixtures`}
      className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-white/25 hover:bg-white/[0.07]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-white/35">
            {match.eventName} · R{match.round} M{match.matchNumber}
          </p>
          <p className="mt-1 text-[11px] text-white/45">
            {match.sport} {match.category === "ESPORTS" ? "· Esports" : ""}
          </p>
        </div>
        {live ? (
          <span className="badge badge-live">
            <span className="pulse-dot" /> Live
          </span>
        ) : (
          <span className="badge badge-outline-light">Next up</span>
        )}
      </div>

      <div className="mt-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <span className={`text-sm font-bold ${homeWon ? "text-white" : "text-white/75"}`}>
            {match.homeName}
          </span>
          <span
            className={`font-mono-num text-2xl font-bold ${
              homeWon ? "text-white" : "text-white/65"
            }`}
          >
            {match.homeScore ?? "–"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className={`text-sm font-bold ${awayWon ? "text-white" : "text-white/75"}`}>
            {match.awayName}
          </span>
          <span
            className={`font-mono-num text-2xl font-bold ${
              awayWon ? "text-white" : "text-white/65"
            }`}
          >
            {match.awayScore ?? "–"}
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-white/35">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-3" />
          {match.venue ?? "Venue TBA"}
        </span>
        <span className="font-mono">
          {match.scheduledAt
            ? `${formatDateShort(match.scheduledAt)} · ${formatTime(match.scheduledAt)}`
            : "Time TBA"}
        </span>
      </div>
    </Link>
  );
}

export function LiveScores({
  initial,
  variant = "home",
}: {
  initial: LivePayload;
  variant?: "home" | "page";
}) {
  const [payload, setPayload] = useState<LivePayload>(initial);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        setRefreshing(true);
        const response = await fetch("/api/public/live", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as LivePayload;
        if (!cancelled) setPayload(data);
      } catch {
        // Keep the last known scores if the poll fails.
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    };
    const timer = window.setInterval(refresh, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const hasLive = payload.live.length > 0;
  const matches = hasLive ? payload.live : payload.upcoming;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] text-white/45">
          <Radio className={`size-3.5 ${hasLive ? "text-competition" : ""}`} />
          <span className="font-mono uppercase tracking-[0.14em]">
            {hasLive ? `${payload.live.length} live now` : "No matches live — next up"}
          </span>
          <span className="hidden items-center gap-1 rounded-full border border-white/10 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] sm:inline-flex">
            <RefreshCw className={`size-2.5 ${refreshing ? "animate-spin" : ""}`} />
            Auto
          </span>
        </div>
        <Link
          href={variant === "home" ? "/live" : "/schedule"}
          className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white/50 transition-colors hover:text-white"
        >
          {variant === "home" ? "Open live centre" : "Full schedule"} →
        </Link>
      </div>

      {matches.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center">
          <p className="display text-2xl text-white/70">Quiet before the storm</p>
          <p className="mt-2 text-sm text-white/40">
            The next fixtures will appear here as soon as they are scheduled.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.slice(0, variant === "home" ? 3 : 6).map((match) => (
            <MatchCard key={match.id} match={match} live={hasLive} />
          ))}
        </div>
      )}

      <p className="mt-4 text-right font-mono text-[9px] uppercase tracking-[0.12em] text-white/25">
        Refreshes every 10 seconds
      </p>
    </div>
  );
}

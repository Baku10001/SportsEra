import Link from "next/link";
import { ArrowUpRight, Crown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { LeaderboardRow } from "@/lib/stats";
import { cn } from "@/lib/utils";

export function LeaderboardTable({
  rows,
  events,
  selectedEvent,
  limit,
  tone = "light",
}: {
  rows: LeaderboardRow[];
  events?: Array<{ id: string; name: string }>;
  selectedEvent?: string;
  limit?: number;
  tone?: "light" | "dark";
}) {
  const display = limit ? rows.slice(0, limit) : rows;
  const dark = tone === "dark";

  return (
    <div className={cn("overflow-hidden rounded-[16px] border", dark ? "border-white/10 bg-white/[0.03]" : "border-ink/8 bg-white")}>
      <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5", dark ? "border-white/10" : "border-ink/8")}>
        <div className="flex items-center gap-2 text-[0.6rem] font-extrabold uppercase tracking-[0.15em]">
          <Crown className="size-3.5 text-orange" />
          <span className={dark ? "text-white/50" : "text-muted"}>Overall points table</span>
        </div>
        {events && events.length > 0 && (
          <form action="/leaderboard" className="flex items-center gap-2">
            <label htmlFor="home-leaderboard-event" className="sr-only">
              Filter leaderboard by event
            </label>
            <select
              id="home-leaderboard-event"
              name="event"
              defaultValue={selectedEvent ?? ""}
              className={cn(
                "h-8 max-w-[190px] rounded-full border px-3 text-[0.65rem] font-bold outline-none",
                dark
                  ? "border-white/15 bg-ink text-white/70"
                  : "border-ink/12 bg-paper text-ink/70"
              )}
            >
              <option value="">All events</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className={cn(
                "flex size-8 items-center justify-center rounded-full border transition",
                dark
                  ? "border-white/15 text-white/60 hover:border-white/40 hover:text-white"
                  : "border-ink/12 text-muted hover:border-purple hover:text-purple"
              )}
              aria-label="Apply event filter"
            >
              <ArrowUpRight className="size-3.5" />
            </button>
          </form>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left">
          <thead>
            <tr
              className={cn(
                "border-b text-[0.56rem] font-extrabold uppercase tracking-[0.16em]",
                dark ? "border-white/10 text-white/30" : "border-ink/8 text-muted"
              )}
            >
              <th className="w-16 px-5 py-3.5">Rank</th>
              <th className="px-4 py-3.5">Team / athlete</th>
              <th className="px-4 py-3.5">Events</th>
              <th className="px-4 py-3.5 text-right">W</th>
              <th className="px-4 py-3.5 text-right">L</th>
              <th className="px-5 py-3.5 text-right">Pts</th>
            </tr>
          </thead>
          <tbody>
            {display.map((row, index) => (
              <tr
                key={row.key}
                className={cn(
                  "group border-b transition last:border-0",
                  dark
                    ? "border-white/[0.07] hover:bg-white/[0.04]"
                    : "border-ink/[0.06] hover:bg-paper"
                )}
              >
                <td className="px-5 py-3.5">
                  <span
                    className={cn(
                      "numeric inline-flex size-8 items-center justify-center rounded-lg text-sm font-bold",
                      index === 0
                        ? "bg-orange text-white"
                        : index === 1
                          ? "bg-ink/80 text-white"
                          : index === 2
                            ? "bg-[#9a6a43] text-white"
                            : dark
                              ? "bg-white/5 text-white/40"
                              : "bg-ink/5 text-muted"
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  <p className={cn("text-sm font-extrabold", dark ? "text-white" : "text-ink")}>
                    {row.name}
                  </p>
                  {index === 0 && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[0.52rem] font-extrabold uppercase tracking-[0.14em] text-orange">
                      <Crown className="size-2.5" /> Leader
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex max-w-[220px] flex-wrap gap-1">
                    {row.eventNames.slice(0, 2).map((name) => (
                      <Badge
                        key={name}
                        tone={dark ? "light" : "muted"}
                        className="max-w-full truncate normal-case tracking-normal"
                      >
                        {name}
                      </Badge>
                    ))}
                    {row.eventNames.length > 2 && (
                      <Badge tone={dark ? "light" : "muted"}>+{row.eventNames.length - 2}</Badge>
                    )}
                  </div>
                </td>
                <td className={cn("numeric px-4 py-3.5 text-right text-sm font-bold", dark ? "text-white/55" : "text-ink/55")}>
                  {row.wins}
                </td>
                <td className={cn("numeric px-4 py-3.5 text-right text-sm font-bold", dark ? "text-white/55" : "text-ink/55")}>
                  {row.losses}
                </td>
                <td className={cn("numeric px-5 py-3.5 text-right text-lg font-bold", dark ? "text-white" : "text-ink")}>
                  {row.points}
                </td>
              </tr>
            ))}
            {display.length === 0 && (
              <tr>
                <td colSpan={6} className={cn("px-5 py-12 text-center text-sm", dark ? "text-white/40" : "text-muted")}>
                  Standings appear as soon as confirmed results are published.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className={cn("flex items-center justify-between border-t px-5 py-3 text-[0.6rem] font-semibold", dark ? "border-white/10 text-white/30" : "border-ink/8 text-muted")}>
        <span>Win = 3 pts · tiebreak by wins and losses</span>
        <Link href="/leaderboard" className="inline-flex items-center gap-1 font-bold hover:underline">
          Full table <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getSportMeta } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { WinnerRow } from "@/lib/stats";

export function WinnersGrid({ winners }: { winners: WinnerRow[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {winners.map((winner, index) => {
        const meta = getSportMeta(winner.sport);
        return (
          <Link
            key={`${winner.eventSlug}-${winner.winner}`}
            href={`/events/${winner.eventSlug}?tab=results`}
            className="group relative overflow-hidden rounded-[18px] border border-ink/8 bg-white p-5 card-lift"
          >
            <div className="absolute right-0 top-0 h-24 w-24 rounded-bl-[80px]" style={{ background: `${meta.accent}12` }} />
            <Image
              src={meta.image}
              alt=""
              width={320}
              height={240}
              className="absolute -bottom-8 -right-8 size-36 rounded-2xl object-cover opacity-[0.08] blur-[1px] transition group-hover:opacity-15"
            />
            <div className="relative z-10">
              <div className="flex items-center justify-between">
                <Badge tone={index === 0 ? "orange" : "muted"}>
                  <Trophy className="size-3" /> {index === 0 ? "Champion" : "Winner"}
                </Badge>
                <span className="numeric text-[0.62rem] text-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <p className="mt-8 text-[0.62rem] font-extrabold uppercase tracking-[0.17em]" style={{ color: meta.accent }}>
                {winner.eventName}
              </p>
              <h3 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-ink">
                {winner.winner}
              </h3>
              <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                <span>def.</span>
                <span className="font-bold text-ink/65">{winner.runnerUp}</span>
              </div>
              <div className="mt-5 flex items-end justify-between border-t border-ink/8 pt-4">
                <div>
                  <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.16em] text-muted">Final score</p>
                  <p className="numeric mt-1 text-xl font-bold text-ink">{winner.score}</p>
                </div>
                <div className="text-right">
                  <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.16em] text-muted">Completed</p>
                  <p className="mt-1 text-xs font-bold text-ink/65">{formatDate(winner.completedAt)}</p>
                </div>
              </div>
            </div>
            <ArrowUpRight className="absolute right-5 top-14 size-4 text-ink/20 transition group-hover:text-purple" />
          </Link>
        );
      })}
      {winners.length === 0 && (
        <div className="col-span-full rounded-2xl border border-dashed border-ink/15 bg-white p-12 text-center">
          <Trophy className="mx-auto size-8 text-muted" />
          <p className="mt-4 text-sm font-extrabold text-ink">The trophy is still up for grabs.</p>
          <p className="mt-1 text-xs text-muted">Champions will be presented here the moment their finals are confirmed.</p>
        </div>
      )}
    </div>
  );
}

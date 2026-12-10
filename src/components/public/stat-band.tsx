import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function StatBand({
  stats,
}: {
  stats: Array<{
    label: string;
    value: ReactNode;
    detail: string;
    accent?: string;
  }>;
}) {
  return (
    <div className="relative overflow-hidden rounded-[20px] bg-ink text-white">
      <div className="absolute inset-0 line-grid opacity-30" />
      <div className="absolute -right-20 -top-28 size-72 rounded-full bg-purple/25 blur-[90px]" />
      <div className="relative z-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={cn(
              "border-white/10 p-5 sm:p-6",
              index % 2 !== 0 && "border-l",
              index >= 2 && "border-t md:border-t-0",
              index >= 3 && "md:border-t lg:border-t-0",
              index % 3 !== 0 && "md:border-l",
              index % 3 === 0 && "md:border-l-0",
              index % 6 !== 0 && "lg:border-l",
              index % 6 === 0 && "lg:border-l-0"
            )}
          >
            <p className="text-[0.54rem] font-extrabold uppercase tracking-[0.18em] text-white/35">
              {stat.label}
            </p>
            <p
              className="numeric mt-3 text-[clamp(2rem,4vw,3.5rem)] font-bold leading-none"
              style={{ color: stat.accent ?? "#fff" }}
            >
              {stat.value}
            </p>
            <p className="mt-2 text-[0.6rem] font-medium text-white/35">{stat.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

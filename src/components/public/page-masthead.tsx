import type { ReactNode } from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

export function PageMasthead({
  eyebrow,
  title,
  copy,
  index,
  aside,
  image,
  accent = "#8B5CF6",
  compact = false,
}: {
  eyebrow: string;
  title: ReactNode;
  copy?: string;
  index?: string;
  aside?: ReactNode;
  image?: string;
  accent?: string;
  compact?: boolean;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-ink pt-[76px] text-white">
      {image ? (
        <>
          <Image
            src={image}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/40" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#1b0b2e] via-[#14121c] to-ink" />
      )}
      <div className="absolute inset-0 line-grid opacity-35" />
      <div
        className="pointer-events-none absolute -right-24 top-0 size-[30rem] rounded-full opacity-30 blur-[110px]"
        style={{ background: accent }}
      />
      <div
        className={cn(
          "container-wide relative z-10 flex flex-col gap-8",
          compact ? "py-12 md:py-16" : "py-16 md:py-24 lg:py-28"
        )}
      >
        <div className="flex items-center gap-3">
          {index && (
            <span className="numeric text-[0.62rem] font-bold text-white/30">{index}</span>
          )}
          <span className="text-[0.6rem] font-extrabold uppercase tracking-[0.24em]" style={{ color: accent }}>
            {eyebrow}
          </span>
          <span className="h-px w-10 bg-white/15" />
        </div>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-4xl">
            <h1 className="display text-balance text-[clamp(3.4rem,9vw,8.4rem)]">
              {title}
            </h1>
            {copy && (
              <p className="mt-6 max-w-2xl text-sm leading-relaxed text-white/50 sm:text-base">
                {copy}
              </p>
            )}
          </div>
          {aside && <div className="shrink-0">{aside}</div>}
        </div>
      </div>
    </section>
  );
}

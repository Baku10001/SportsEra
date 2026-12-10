import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

export function SectionHeading({
  index,
  eyebrow,
  title,
  copy,
  action,
  tone = "light",
  className,
}: {
  index?: string;
  eyebrow: string;
  title: ReactNode;
  copy?: string;
  action?: { href: string; label: string };
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <div
      className={cn(
        "flex flex-col gap-5 md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className="max-w-3xl">
        <div className="mb-4 flex items-center gap-3">
          {index && (
            <span
              className={cn(
                "numeric text-[0.62rem] font-bold",
                dark ? "text-white/30" : "text-muted"
              )}
            >
              {index}
            </span>
          )}
          <span
            className={cn(
              "text-[0.6rem] font-extrabold uppercase tracking-[0.24em]",
              dark ? "text-white/45" : "text-purple"
            )}
          >
            {eyebrow}
          </span>
          <span className={cn("h-px w-8", dark ? "bg-white/15" : "bg-ink/15")} />
        </div>
        <h2
          className={cn(
            "display text-balance text-[clamp(2.8rem,6.2vw,6.2rem)]",
            dark ? "text-white" : "text-ink"
          )}
        >
          {title}
        </h2>
        {copy && (
          <p
            className={cn(
              "mt-5 max-w-xl text-sm leading-relaxed",
              dark ? "text-white/50" : "text-muted"
            )}
          >
            {copy}
          </p>
        )}
      </div>
      {action && (
        <Link
          href={action.href}
          className={cn(
            "group inline-flex shrink-0 items-center gap-3 self-start border-b pb-2 text-[0.68rem] font-extrabold uppercase tracking-[0.16em] transition md:self-auto",
            dark
              ? "border-white/20 text-white/70 hover:border-white hover:text-white"
              : "border-ink/20 text-ink/70 hover:border-ink hover:text-ink"
          )}
        >
          {action.label}
          <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = "#8B5CF6",
  href,
  trend,
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon: LucideIcon;
  accent?: string;
  href?: string;
  trend?: { value: string; direction: "up" | "down" | "flat" };
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className="flex size-9 items-center justify-center rounded-lg"
          style={{ background: `${accent}12`, color: accent }}
        >
          <Icon className="size-4" />
        </span>
        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-[0.55rem] font-extrabold uppercase tracking-[0.08em]",
              trend.direction === "up"
                ? "text-green"
                : trend.direction === "down"
                  ? "text-red"
                  : "text-muted"
            )}
          >
            {trend.direction === "up" ? (
              <ArrowUpRight className="size-3" />
            ) : trend.direction === "down" ? (
              <ArrowDownRight className="size-3" />
            ) : null}
            {trend.value}
          </span>
        )}
      </div>
      <p className="numeric mt-4 text-[1.9rem] font-bold leading-none text-ink">
        {value}
      </p>
      <p className="mt-1.5 text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-muted">
        {label}
      </p>
      {detail && <p className="mt-1 text-[0.62rem] leading-relaxed text-muted/80">{detail}</p>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group rounded-[14px] border border-ink/8 bg-white p-4 transition hover:border-ink/20 hover:shadow-[0_12px_32px_-24px_rgba(16,17,22,0.45)]"
      >
        {body}
      </Link>
    );
  }

  return (
    <div className="rounded-[14px] border border-ink/8 bg-white p-4">{body}</div>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatusDot({
  tone = "muted",
  pulse = false,
  className,
}: {
  tone?: "live" | "green" | "orange" | "purple" | "muted";
  pulse?: boolean;
  className?: string;
}) {
  const color = {
    live: "bg-red",
    green: "bg-green",
    orange: "bg-orange",
    purple: "bg-purple-hi",
    muted: "bg-muted",
  }[tone];
  return (
    <span className={cn("relative flex size-2", className)}>
      {pulse && <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", color)} />}
      <span className={cn("relative inline-flex size-2 rounded-full", color)} />
    </span>
  );
}

export function StatTile({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  accent?: "purple" | "red" | "orange" | "green" | "dark";
}) {
  const accentClass = {
    purple: "text-purple",
    red: "text-red",
    orange: "text-orange",
    green: "text-green",
    dark: "text-ink",
  }[accent ?? "dark"];

  return (
    <div className="border-l border-ink/10 pl-5 first:border-l-0 first:pl-0">
      <p className="eyebrow text-[0.58rem] text-muted">{label}</p>
      <p className={cn("numeric mt-2 text-4xl font-bold leading-none md:text-5xl", accentClass)}>
        {value}
      </p>
      {detail && <p className="mt-2 text-xs font-medium text-muted">{detail}</p>}
    </div>
  );
}

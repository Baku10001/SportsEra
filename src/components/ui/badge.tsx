import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Tone =
  | "purple"
  | "red"
  | "orange"
  | "green"
  | "dark"
  | "light"
  | "muted"
  | "outline";

const toneStyles: Record<Tone, string> = {
  purple: "bg-purple/10 text-purple border-purple/15",
  red: "bg-red/10 text-red border-red/15",
  orange: "bg-orange/10 text-[#b3510f] border-orange/20",
  green: "bg-green/10 text-green border-green/20",
  dark: "bg-ink text-white border-ink",
  light: "bg-white/10 text-white border-white/15",
  muted: "bg-ink/[0.04] text-muted border-ink/8",
  outline: "bg-transparent text-ink border-ink/15",
};

export function Badge({
  children,
  tone = "muted",
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.62rem] font-extrabold uppercase tracking-[0.12em]",
        toneStyles[tone],
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            "size-1.5 rounded-full",
            tone === "red" ? "animate-pulse-live bg-red" : "bg-current"
          )}
        />
      )}
      {children}
    </span>
  );
}

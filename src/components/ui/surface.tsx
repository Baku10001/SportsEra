import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[18px] border border-ink/8 bg-white shadow-[0_1px_2px_rgba(16,17,22,0.03)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-4 border-b border-ink/7 px-5 py-4",
        className
      )}
    >
      <div className="min-w-0">
        <h3 className="text-sm font-extrabold tracking-tight text-ink">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
  compact = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[14px] border border-dashed border-ink/12 bg-paper/60 px-6 text-center",
        compact ? "py-8" : "py-14",
        className
      )}
    >
      <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-ink/5 font-mono text-sm font-bold text-muted">
        /
      </span>
      <p className="text-sm font-extrabold text-ink">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-ink/8", className)} />;
}

import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

const base =
  "w-full rounded-[10px] border border-ink/12 bg-white px-3.5 py-2.5 text-sm font-medium text-ink shadow-[0_1px_0_rgba(16,17,22,0.03)] outline-none transition placeholder:text-muted/70 focus:border-purple focus:ring-4 focus:ring-purple/10 disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(base, "h-11", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(base, "h-11 appearance-none pr-9", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(base, "min-h-28 resize-y", className)} {...props} />;
}

export function Label({
  children,
  htmlFor,
  hint,
  className,
}: {
  children: ReactNode;
  htmlFor?: string;
  hint?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "flex items-baseline justify-between gap-3 text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-ink/70",
        className
      )}
    >
      <span>{children}</span>
      {hint && <span className="text-[0.65rem] font-medium normal-case tracking-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor} hint={hint}>
        {label}
      </Label>
      {children}
      {error && (
        <p role="alert" className="text-xs font-semibold text-red">
          {error}
        </p>
      )}
    </div>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 text-sm text-ink/70", className)}>
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 rounded-[4px] border-ink/20 accent-purple"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "dark" | "light" | "outline" | "ghost" | "live";
type Size = "sm" | "md" | "lg";

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}) {
  return cn(
    "group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-extrabold tracking-tight transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50",
    {
      "bg-purple text-white hover:bg-purple-hi focus-visible:outline-purple": variant === "primary",
      "bg-ink text-white hover:bg-charcoal focus-visible:outline-ink": variant === "dark",
      "bg-white text-ink hover:bg-paper focus-visible:outline-white": variant === "light",
      "border border-ink/15 bg-transparent text-ink hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-ink":
        variant === "outline",
      "bg-transparent text-ink hover:bg-ink/5 focus-visible:outline-ink": variant === "ghost",
      "bg-red text-white hover:bg-[#c91e45] focus-visible:outline-red": variant === "live",
      "h-9 px-4 text-xs": size === "sm",
      "h-11 px-5 text-sm": size === "md",
      "h-13 px-7 text-[0.9rem]": size === "lg",
    },
    className
  );
}

export type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button className={buttonStyles({ variant, size, className })} {...props} />
  );
}

export type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
};

export function ButtonLink({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonStyles({ variant, size, className })} {...props} />
  );
}

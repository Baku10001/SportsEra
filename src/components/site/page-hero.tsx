import type { ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  description,
  accent = "#8b5cf6",
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  accent?: string;
  children?: ReactNode;
}) {
  return (
    <section className="page-hero relative overflow-hidden pb-14 pt-32 md:pb-20 md:pt-36">
      <div className="absolute inset-0 grid-lines opacity-25" />
      <div
        className="absolute -right-24 -top-24 size-[420px] rounded-full opacity-30 blur-[110px]"
        style={{ background: accent }}
      />
      <div className="absolute -bottom-40 left-1/4 size-[320px] rounded-full bg-brand/20 blur-[100px]" />
      <div className="container-site relative">
        <p className="eyebrow text-white/45">{eyebrow}</p>
        <h1 className="display mt-4 max-w-4xl text-[clamp(52px,8.6vw,120px)] text-white">
          {title}
        </h1>
        {description && (
          <p className="mt-5 max-w-2xl text-sm leading-7 text-white/55 md:text-base">
            {description}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

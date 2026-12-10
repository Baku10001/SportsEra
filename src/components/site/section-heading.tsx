import Link from "next/link";

export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  hrefLabel = "View all",
  tone = "dark",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  tone?: "dark" | "light";
}) {
  const light = tone === "light";
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className={`eyebrow ${light ? "text-white/50" : "text-brand"}`}>{eyebrow}</p>
        <h2
          className={`display mt-4 text-[clamp(38px,6vw,78px)] ${
            light ? "text-white" : "text-ink"
          }`}
        >
          {title}
        </h2>
        {description && (
          <p
            className={`mt-4 max-w-xl text-sm leading-6 ${
              light ? "text-white/55" : "text-ink/55"
            }`}
          >
            {description}
          </p>
        )}
      </div>
      {href && (
        <Link
          href={href}
          className={`link-underline shrink-0 font-mono text-[11px] font-bold uppercase tracking-[0.14em] ${
            light ? "text-white/70 hover:text-white" : "text-ink/60 hover:text-ink"
          }`}
        >
          {hrefLabel} →
        </Link>
      )}
    </div>
  );
}

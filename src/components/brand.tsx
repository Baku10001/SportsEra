import { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden
      className={cn("size-9", className)}
    >
      <path
        d="M24 2 46 38.5 39.2 46 24 20.2 8.8 46 2 38.5 24 2Z"
        fill={tone === "light" ? "#FFFFFF" : "#101116"}
      />
      <path d="M24 25 32.8 40.2 24 46 15.2 40.2 24 25Z" fill="#8B5CF6" />
    </svg>
  );
}

export function BrandLockup({
  tone = "light",
  compact = false,
  className,
}: {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <BrandMark tone={tone} className={compact ? "size-7" : "size-9"} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "display tracking-[0.02em]",
            compact ? "text-xl" : "text-2xl",
            tone === "light" ? "text-white" : "text-ink"
          )}
        >
          Astra Arena
        </span>
        {!compact && (
          <span
            className={cn(
              "mt-1 font-mono text-[0.52rem] font-bold uppercase tracking-[0.26em]",
              tone === "light" ? "text-white/45" : "text-muted"
            )}
          >
            Campus Championship
          </span>
        )}
      </span>
    </span>
  );
}

/** Layered vector trophy for the hero. Purely decorative. */
export function TrophyVisual({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 520 640"
      fill="none"
      aria-hidden
      className={cn("drop-shadow-[0_50px_80px_rgba(0,0,0,0.55)]", className)}
      style={style}
    >
      <defs>
        <linearGradient id="cup-gold" x1="148" y1="70" x2="372" y2="420" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF2BE" />
          <stop offset="0.28" stopColor="#E8B95C" />
          <stop offset="0.55" stopColor="#FFF0B3" />
          <stop offset="0.78" stopColor="#B87925" />
          <stop offset="1" stopColor="#F7D98B" />
        </linearGradient>
        <linearGradient id="cup-shadow" x1="260" y1="150" x2="260" y2="470" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7A4A10" stopOpacity="0" />
          <stop offset="1" stopColor="#5A3108" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="cup-purple" x1="130" y1="100" x2="400" y2="470" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C4A4FF" />
          <stop offset="0.45" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#4B0F8F" />
        </linearGradient>
        <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
          <stop stopColor="#8B5CF6" stopOpacity="0.5" />
          <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="handle" x1="130" y1="150" x2="396" y2="330" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFEFAD" />
          <stop offset="0.5" stopColor="#BB7B2D" />
          <stop offset="1" stopColor="#FFE49A" />
        </linearGradient>
      </defs>

      <ellipse cx="260" cy="330" rx="255" ry="255" fill="url(#halo)" />
      <circle cx="260" cy="312" r="168" stroke="#8B5CF6" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="260" cy="312" r="218" stroke="#8B5CF6" strokeOpacity="0.18" strokeWidth="1" />

      {/* handles */}
      <path
        d="M150 155c-52 0-80 44-55 105 18 45 68 79 126 82"
        stroke="url(#handle)"
        strokeWidth="24"
        strokeLinecap="round"
      />
      <path
        d="M370 155c52 0 80 44 55 105-18 45-68 79-126 82"
        stroke="url(#handle)"
        strokeWidth="24"
        strokeLinecap="round"
      />

      {/* cup bowl */}
      <path
        d="M150 115c0 0 2 166 41 233 30 52 69 70 69 70s39-18 69-70c39-67 41-233 41-233H150Z"
        fill="url(#cup-gold)"
      />
      <path
        d="M176 145c0 0 4 136 34 196 15 31 34 49 50 61 16-12 35-30 50-61 30-60 34-196 34-196H176Z"
        fill="url(#cup-purple)"
      />
      <path
        d="M260 145v257c14-9 32-26 47-53 28-51 35-157 35-204H260Z"
        fill="url(#cup-shadow)"
        opacity="0.55"
      />
      <path d="M150 115h220" stroke="#FFEFB0" strokeWidth="10" strokeLinecap="round" />

      {/* emblem */}
      <path
        d="M260 198l18 34 38 5-27 27 7 38-36-19-36 19 7-38-27-27 38-5 18-34Z"
        fill="#F8DE96"
        fillOpacity="0.95"
      />

      {/* stem + base */}
      <path d="M246 400h28v38h-28z" fill="url(#cup-gold)" />
      <path d="M206 438c0-12 10-22 22-22h64c12 0 22 10 22 22v18H206v-18Z" fill="url(#cup-gold)" />
      <path d="M182 456h156c14 0 26 12 26 26v14H156v-14c0-14 12-26 26-26Z" fill="url(#cup-gold)" />
      <path d="M156 496h208v34c0 18-14 32-32 32H188c-18 0-32-14-32-32v-34Z" fill="url(#cup-purple)" />
      <path d="M156 496h208v15H156z" fill="#C4A4FF" fillOpacity="0.65" />
      <path d="M191 532h138" stroke="#F8DE96" strokeWidth="5" strokeLinecap="round" strokeOpacity="0.8" />

      {/* confetti / particles */}
      {[
        [92, 172, 7],
        [420, 128, 5],
        [443, 280, 8],
        [72, 346, 4],
        [400, 92, 4],
        [121, 255, 3],
        [334, 62, 6],
        [62, 90, 5],
      ].map(([x, y, r], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={r}
          fill={i % 2 === 0 ? "#F8DE96" : "#C4A4FF"}
          opacity={0.5 + (i % 3) * 0.16}
        />
      ))}
    </svg>
  );
}

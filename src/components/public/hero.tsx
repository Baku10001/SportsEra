"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowLeft, ArrowRight, Radio, Trophy } from "lucide-react";

import { TrophyVisual } from "@/components/brand";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Slide = {
  id: string;
  eyebrow: string;
  word: string;
  title: string;
  copy: string;
  href: string;
  image: string;
  accent: string;
  accentSoft: string;
  theme: string;
  cta: string;
};

const slides: Slide[] = [
  {
    id: "championship",
    eyebrow: "Inter-college sports & esports championship",
    word: "Game on.",
    title: "The whole campus.\nOne crown.",
    copy: "Nine arenas. Hundreds of athletes. One unforgettable week of sport. The ASTRA CUP is live.",
    href: "/events",
    image: "/images/events/championship.jpg",
    accent: "#8B5CF6",
    accentSoft: "rgba(139,92,246,.28)",
    theme: "from-[#250846] via-[#3d0c6b] to-[#12051f]",
    cta: "Explore all events",
  },
  {
    id: "outdoor",
    eyebrow: "Outdoor division",
    word: "Compete.",
    title: "Turf, floodlights,\nno easy points.",
    copy: "Football, cricket and the loudest crowd on campus. Step outside and leave everything on the field.",
    href: "/events?sport=Football",
    image: "/images/events/football.jpg",
    accent: "#E52D55",
    accentSoft: "rgba(229,45,85,.3)",
    theme: "from-[#2b0610] via-[#64111f] to-[#180408]",
    cta: "See outdoor events",
  },
  {
    id: "indoor",
    eyebrow: "Indoor division",
    word: "Conquer.",
    title: "Every rally\nhas a price.",
    copy: "Badminton, basketball, volleyball and the quiet tension of the chess board. Precision wins indoors.",
    href: "/events?sport=Badminton",
    image: "/images/events/badminton.jpg",
    accent: "#159B60",
    accentSoft: "rgba(21,155,96,.28)",
    theme: "from-[#041d14] via-[#07492e] to-[#03120c]",
    cta: "See indoor events",
  },
  {
    id: "esports",
    eyebrow: "Esports division",
    word: "Make history.",
    title: "One server.\nZero second chances.",
    copy: "Valorant, PUBG Mobile and EA SPORTS FC. The arena goes dark, the screens go loud.",
    href: "/events?category=ESPORTS",
    image: "/images/events/valorant.jpg",
    accent: "#A855F7",
    accentSoft: "rgba(168,85,247,.3)",
    theme: "from-[#0d0417] via-[#2a074d] to-[#08020f]",
    cta: "Enter the esports arena",
  },
];

function Countdown({ target }: { target?: string }) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!target) return;
    const tick = () => setRemaining(Math.max(0, new Date(target).getTime() - Date.now()));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [target]);

  if (!target || remaining === null) {
    return (
      <div className="flex items-end gap-5 text-white/40">
        {["Days", "Hrs", "Min", "Sec"].map((unit) => (
          <div key={unit}>
            <div className="numeric text-3xl font-bold text-white">--</div>
            <div className="mt-1 text-[0.55rem] font-extrabold uppercase tracking-[0.18em]">{unit}</div>
          </div>
        ))}
      </div>
    );
  }

  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  const blocks = [
    { value: days, label: "Days" },
    { value: hours, label: "Hrs" },
    { value: minutes, label: "Min" },
    { value: seconds, label: "Sec" },
  ];

  return (
    <div className="flex items-end gap-4 sm:gap-5">
      {blocks.map((block, index) => (
        <div key={block.label} className="flex items-end gap-4 sm:gap-5">
          <div>
            <div className="numeric text-[clamp(1.8rem,4vw,2.8rem)] font-bold leading-none text-white">
              {String(block.value).padStart(2, "0")}
            </div>
            <div className="mt-1.5 text-[0.55rem] font-extrabold uppercase tracking-[0.18em] text-white/40">
              {block.label}
            </div>
          </div>
          {index < blocks.length - 1 && (
            <span className="mb-4 text-white/20">:</span>
          )}
        </div>
      ))}
    </div>
  );
}

export type HeroSpotlight = {
  title: string;
  eyebrow: string;
  meta: string;
  entryCount: number;
  format: string;
  accent: string;
  href: string;
};

export function Hero({
  eventsCount,
  athletesCount,
  countdownTo,
  championName,
  spotlight,
}: {
  eventsCount: number;
  athletesCount: number;
  countdownTo?: string;
  championName?: string;
  spotlight?: HeroSpotlight;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [direction, setDirection] = useState(1);
  const reduceMotion = useReducedMotion();
  const slide = slides[active];

  const move = useCallback(
    (next: number) => {
      setDirection(next > active ? 1 : -1);
      setActive((next + slides.length) % slides.length);
    },
    [active]
  );

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = setInterval(() => {
      setDirection(1);
      setActive((current) => (current + 1) % slides.length);
    }, 7800);
    return () => clearInterval(timer);
  }, [paused, reduceMotion]);

  return (
    <section
      className="relative min-h-[100svh] overflow-hidden bg-ink text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Championship feature slides"
    >
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={slide.id}
          custom={direction}
          initial={{ opacity: 0, scale: reduceMotion ? 1 : 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          <Image
            src={slide.image}
            alt=""
            fill
            priority={active === 0}
            sizes="100vw"
            className="object-cover opacity-45 saturate-[0.8]"
          />
          <div className={cn("absolute inset-0 bg-gradient-to-r opacity-85", slide.theme)} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09060e] via-transparent to-[#0d0615]/70" />
        </motion.div>
      </AnimatePresence>

      <div className="absolute inset-0 line-grid opacity-40" />
      <div className="grain absolute inset-0" />
      <div
        className="pointer-events-none absolute -right-32 top-20 size-[42rem] rounded-full blur-[110px] transition-colors duration-1000"
        style={{ background: slide.accentSoft }}
      />

      <div className="container-wide relative z-10 flex min-h-[100svh] flex-col pb-28 pt-24 sm:pt-28">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3 text-[0.58rem] font-extrabold uppercase tracking-[0.2em] text-white/50">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 backdrop-blur">
              <span className="size-1.5 animate-pulse-live rounded-full bg-red" />
              ASTRA CUP 2026
            </span>
            <span className="hidden sm:inline">North Campus · Dec 08–18</span>
          </div>
          <div className="hidden items-center gap-6 text-[0.58rem] font-extrabold uppercase tracking-[0.16em] text-white/40 md:flex">
            <span>{String(eventsCount).padStart(2, "0")} events</span>
            <span>{athletesCount} athletes</span>
            <span className="text-white/80">Live now</span>
          </div>
        </div>

        <div className="grid flex-1 items-center gap-8 py-12 lg:grid-cols-[1.16fr_0.84fr] lg:gap-0">
          <div className="relative z-10 max-w-4xl">
            <motion.p
              key={`${slide.id}-eyebrow`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="eyebrow text-[0.62rem] text-white/60"
            >
              <span className="h-px w-8" style={{ background: slide.accent }} />
              {slide.eyebrow}
            </motion.p>

            <div className="mt-5 overflow-hidden pb-2">
              <AnimatePresence mode="wait">
                <motion.h1
                  key={slide.word}
                  initial={{ y: "105%", rotate: 2, opacity: 0 }}
                  animate={{ y: 0, rotate: 0, opacity: 1 }}
                  exit={{ y: "-100%", rotate: -2, opacity: 0 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="display text-[clamp(5rem,13vw,12.5rem)] leading-[0.78] tracking-[-0.02em]"
                >
                  {slide.word}
                </motion.h1>
              </AnimatePresence>
            </div>

            <motion.div
              key={`${slide.id}-body`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.6 }}
              className="mt-6 grid gap-6 border-l pl-5 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-10"
              style={{ borderColor: slide.accent }}
            >
              <div>
                <h2 className="max-w-sm whitespace-pre-line text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl">
                  {slide.title}
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60">
                  {slide.copy}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 sm:flex-col sm:items-start">
                <ButtonLink href={slide.href} size="lg">
                  {slide.cta}
                  <ArrowDownRight className="size-4 transition group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                </ButtonLink>
                <ButtonLink
                  href="/schedule"
                  size="sm"
                  className="border border-white/20 bg-white/[0.04] text-white backdrop-blur hover:border-white/40 hover:bg-white/10"
                >
                  View schedule
                </ButtonLink>
              </div>
            </motion.div>

            <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-6">
              <div>
                <p className="mb-2 text-[0.55rem] font-extrabold uppercase tracking-[0.2em] text-white/35">
                  Championship closes in
                </p>
                <Countdown target={countdownTo} />
              </div>
              <div className="hidden h-12 w-px bg-white/15 sm:block" />
              <div className="hidden items-center gap-3 sm:flex">
                <span className="flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/5">
                  <Trophy className="size-4" style={{ color: slide.accent }} />
                </span>
                <div>
                  <p className="text-[0.55rem] font-extrabold uppercase tracking-[0.18em] text-white/35">
                    Latest champion
                  </p>
                  <p className="mt-1 text-sm font-bold">{championName ?? "To be crowned"}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative hidden h-full min-h-[500px] items-center justify-center lg:flex">
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="display select-none text-[26rem] leading-none text-white/[0.035]">26</span>
            </div>
            <motion.div
              animate={
                reduceMotion
                  ? {}
                  : { y: [0, -18, 0], rotate: [-1.5, 1.2, -1.5] }
              }
              transition={{ duration: 8, ease: "easeInOut", repeat: Infinity }}
              className="relative z-10 w-[min(35vw,450px)]"
            >
              <TrophyVisual className="w-full" />
            </motion.div>
            {spotlight && (
              <Link
                href={spotlight.href}
                className="absolute right-0 top-[16%] z-20 w-44 rotate-2 rounded-xl border border-white/15 bg-ink/55 p-3.5 backdrop-blur-md transition hover:rotate-0 hover:border-white/30"
              >
                <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.2em] text-white/35">
                  {spotlight.eyebrow}
                </p>
                <p className="mt-2 text-sm font-extrabold leading-tight">{spotlight.title}</p>
                <p className="mt-2 font-mono text-[0.6rem] text-white/40">{spotlight.meta}</p>
                <div className="mt-3 h-px bg-white/10" />
                <div className="mt-2 flex items-center justify-between text-[0.55rem] font-bold text-white/40">
                  <span>{spotlight.entryCount} ENTRIES</span>
                  <span style={{ color: spotlight.accent }}>{spotlight.format}</span>
                </div>
              </Link>
            )}
            <div className="absolute bottom-[12%] left-0 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-ink/55 px-4 py-2.5 backdrop-blur-md">
              <Radio className="size-3.5 text-red" />
              <span className="text-[0.58rem] font-extrabold uppercase tracking-[0.16em]">
                Live from the arena
              </span>
            </div>
          </div>
        </div>

        <div className="mt-auto flex flex-col gap-5 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {slides.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => move(index)}
                aria-label={`Show slide ${index + 1}: ${item.eyebrow}`}
                aria-current={active === index}
                className="group flex items-center gap-2"
              >
                <span
                  className={cn(
                    "h-1 rounded-full transition-all duration-500",
                    active === index ? "w-10" : "w-4 bg-white/25 group-hover:bg-white/50"
                  )}
                  style={active === index ? { background: slide.accent } : undefined}
                />
                <span
                  className={cn(
                    "hidden text-[0.58rem] font-extrabold uppercase tracking-[0.14em] transition sm:inline",
                    active === index ? "text-white" : "text-white/30 group-hover:text-white/60"
                  )}
                >
                  {item.id}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <span className="numeric text-[0.62rem] text-white/35">
              {String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => move(active - 1)}
                aria-label="Previous slide"
                className="flex size-9 items-center justify-center rounded-full border border-white/15 text-white/60 transition hover:border-white/40 hover:text-white"
              >
                <ArrowLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => move(active + 1)}
                aria-label="Next slide"
                className="flex size-9 items-center justify-center rounded-full border border-white/15 text-white/60 transition hover:border-white/40 hover:text-white"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-20 border-t border-white/10 bg-ink/45 py-2 backdrop-blur-md">
        <div className="flex w-max animate-marquee gap-8 whitespace-nowrap text-[0.58rem] font-extrabold uppercase tracking-[0.22em] text-white/40">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex gap-8">
              {["Football", "Basketball", "Valorant", "Badminton", "Cricket", "PUBG Mobile", "Table Tennis", "EA Sports FC", "Volleyball", "Chess"].map((sport) => (
                <span key={`${copy}-${sport}`} className="flex items-center gap-8">
                  {sport}
                  <span className="size-1 rounded-full bg-purple-hi" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

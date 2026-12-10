"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarDays, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export type HeroSlide = {
  id: string;
  kicker: string;
  heading: string;
  description: string;
  image: string;
  gradient: string;
  accent: string;
  label: string;
};

const ARROW_EASE = [0.2, 0.7, 0.2, 1] as const;

export function HeroSlider({
  slides,
  liveCount,
  eventCount,
  teamCount,
}: {
  slides: HeroSlide[];
  liveCount: number;
  eventCount: number;
  teamCount: number;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setIndex((value) => (value + 1) % slides.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const slide = slides[index];
  const go = (direction: number) =>
    setIndex((value) => (value + direction + slides.length) % slides.length);

  return (
    <section
      className="relative min-h-[94svh] overflow-hidden bg-ink text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <AnimatePresence mode="sync">
        <motion.div
          key={slide.id}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 1.1, ease: ARROW_EASE }}
          className="absolute inset-0"
        >
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${slide.image})` }}
          />
          <div className="absolute inset-0" style={{ background: slide.gradient }} />
          <div className="absolute inset-0 grid-lines opacity-35" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 flex min-h-[94svh] flex-col">
        <div className="container-site flex flex-1 flex-col justify-center pb-16 pt-32 lg:pt-36">
          <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div>
              <motion.div
                key={`${slide.id}-kicker`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 }}
                className="flex flex-wrap items-center gap-3"
              >
                <span className="eyebrow text-white/55">{slide.kicker}</span>
                <span className="badge badge-outline-light">
                  <span className="size-1.5 rounded-full" style={{ background: slide.accent }} />
                  {slide.label}
                </span>
              </motion.div>

              <motion.h1
                key={`${slide.id}-heading`}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.22, ease: ARROW_EASE }}
                className="display mt-7 whitespace-pre-line text-[clamp(66px,11.2vw,172px)] text-white"
              >
                {slide.heading}
              </motion.h1>

              <motion.p
                key={`${slide.id}-copy`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.34 }}
                className="mt-6 max-w-md text-[15px] leading-7 text-white/65"
              >
                {slide.description}
              </motion.p>

              <motion.div
                key={`${slide.id}-cta`}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.44 }}
                className="mt-9 flex flex-wrap gap-3"
              >
                <Link href="/events" className="btn btn-light">
                  Explore Events <ArrowRight className="size-4" />
                </Link>
                <Link href="/schedule" className="btn btn-outline">
                  <CalendarDays className="size-4" /> View Schedule
                </Link>
              </motion.div>
            </div>

            <div className="hidden justify-end lg:flex">
              <motion.div
                key={`${slide.id}-stats`}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.7, delay: 0.4 }}
                className="w-[300px] rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-xl"
              >
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                    Championship pulse
                  </p>
                  <span className="badge badge-live">
                    <span className="pulse-dot" /> {liveCount} live
                  </span>
                </div>
                <div className="mt-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <span className="flex items-center gap-2 text-sm text-white/60">
                      <Trophy className="size-4 text-brand-bright" /> Events
                    </span>
                    <span className="font-mono-num text-2xl font-bold">{eventCount}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <span className="flex items-center gap-2 text-sm text-white/60">
                      <Users className="size-4 text-competition" /> Teams
                    </span>
                    <span className="font-mono-num text-2xl font-bold">{teamCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/60">One champion</span>
                    <span className="display text-xl text-white">YOU?</span>
                  </div>
                </div>
                <div className="mt-5 rounded-xl bg-black/25 p-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/35">
                    Next up
                  </p>
                  <p className="mt-1 text-sm font-bold text-white/85">
                    Watch the action unfold live
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        <div className="container-site relative z-10 pb-8">
          <div className="flex flex-col gap-5 border-t border-white/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <span className="font-mono-num text-sm font-bold text-white">
                {String(index + 1).padStart(2, "0")}
                <span className="text-white/35"> / {String(slides.length).padStart(2, "0")}</span>
              </span>
              <div className="flex gap-2">
                {slides.map((item, slideIndex) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Go to slide ${slideIndex + 1}`}
                    onClick={() => setIndex(slideIndex)}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      slideIndex === index
                        ? "w-10 bg-white"
                        : "w-5 bg-white/25 hover:bg-white/45"
                    }`}
                  />
                ))}
              </div>
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-white/35 sm:inline">
                {slide.label}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="mr-2 hidden font-mono text-[10px] uppercase tracking-[0.14em] text-white/35 md:inline">
                {paused ? "Paused" : "Auto-playing"}
              </span>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous slide"
                className="grid size-10 place-items-center rounded-full border border-white/20 text-white/70 transition-colors hover:border-white/60 hover:text-white"
              >
                <ArrowLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next slide"
                className="grid size-10 place-items-center rounded-full border border-white/20 text-white/70 transition-colors hover:border-white/60 hover:text-white"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

import { ArrowUpRight, CalendarDays, Users } from "lucide-react";
import Link from "next/link";

import { formatDate } from "@/lib/format";
import { getSportMeta } from "@/lib/constants";
import { eventTypeLabel, registrationBadgeClass, registrationState } from "@/lib/event-ui";
import type { PublicEventCard } from "@/lib/public-types";

export function EventCard({
  event,
  className = "",
  priority = false,
}: {
  event: PublicEventCard;
  className?: string;
  priority?: boolean;
}) {
  const meta = getSportMeta(event.sport);
  const state = registrationState(event);
  const image = event.imageUrl ?? meta.image;

  return (
    <Link
      href={`/events/${event.slug}`}
      className={`group relative flex min-h-[380px] flex-col overflow-hidden rounded-[22px] border border-white/10 bg-ink text-white ${className}`}
    >
      <div
        className={`absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105 ${
          priority ? "" : ""
        }`}
        style={{ backgroundImage: `url(${image})` }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-500 group-hover:opacity-95"
        style={{
          background: `linear-gradient(180deg, rgba(16,17,22,0.15) 0%, rgba(16,17,22,0.35) 35%, rgba(16,17,22,0.92) 82%, #101116 100%)`,
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-1 opacity-80"
        style={{ background: meta.accent }}
      />

      <div className="relative z-10 flex items-start justify-between gap-3 p-5">
        <span className="badge badge-dark border border-white/15">
          <span>{meta.emoji}</span> {meta.label}
        </span>
        <span className={`badge ${registrationBadgeClass(state)}`}>{state.label}</span>
      </div>

      <div className="relative z-10 mt-auto p-5 pt-16">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
          {event.category === "ESPORTS" ? "Esports" : "Sport"} ·{" "}
          {event.participantType === "TEAM" ? "Team" : "Individual"}
        </p>
        <h3 className="display mt-2 text-[clamp(28px,3.4vw,42px)] text-white">
          {event.name}
        </h3>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-white/55">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" />
            {formatDate(event.startDate)} – {formatDate(event.endDate)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3.5" />
            {event.participantType === "TEAM"
              ? `${event.teamCount} teams`
              : `${event.registrationCount} players`}
          </span>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/12 pt-4">
          <span className="text-[11px] font-semibold text-white/45">
            {eventTypeLabel(event)}
          </span>
          <span className="grid size-9 place-items-center rounded-full border border-white/20 text-white/70 transition-all duration-300 group-hover:border-white group-hover:bg-white group-hover:text-ink">
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

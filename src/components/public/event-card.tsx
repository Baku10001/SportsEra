import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getSportMeta } from "@/lib/constants";
import { formatDateShort } from "@/lib/format";
import { cn, publicEventStatus, registrationState } from "@/lib/utils";

export type PublicEventCard = {
  id: string;
  slug: string;
  name: string;
  sport: string;
  category: string;
  participantType: string;
  status: string;
  registrationOpen: Date;
  registrationClose: Date;
  startDate: Date;
  endDate: Date;
  imageUrl: string | null;
  venue?: { name: string } | null;
  _count?: { teams: number; registrations: number };
};

const variants = {
  hero: "min-h-[420px] sm:min-h-[520px]",
  tall: "min-h-[360px] sm:min-h-[460px]",
  wide: "min-h-[280px] sm:min-h-[300px]",
  default: "min-h-[300px]",
};

export function EventCard({
  event,
  variant = "default",
  className,
  priority = false,
}: {
  event: PublicEventCard;
  variant?: keyof typeof variants;
  className?: string;
  priority?: boolean;
}) {
  const sport = getSportMeta(event.sport);
  const reg = registrationState(event);
  const status = publicEventStatus(event);
  const large = variant === "hero";
  const entryCount =
    event.participantType === "TEAM"
      ? event._count?.teams ?? 0
      : event._count?.registrations ?? 0;

  return (
    <Link
      href={`/events/${event.slug}`}
      className={cn(
        "group relative isolate flex overflow-hidden rounded-[16px] bg-charcoal text-white card-lift",
        variants[variant],
        className
      )}
    >
      <Image
        src={event.imageUrl || sport.image}
        alt={`${event.sport} at ASTRA ARENA`}
        fill
        priority={priority}
        sizes={large ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, 33vw"}
        className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.055]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090c]/95 via-[#09090c]/30 to-[#09090c]/5" />
      <div
        className="absolute inset-0 opacity-60 mix-blend-multiply transition-opacity duration-500 group-hover:opacity-40"
        style={{ background: `linear-gradient(150deg, transparent 45%, ${sport.accent}55 100%)` }}
      />
      <div className="absolute left-0 top-0 h-1 w-full" style={{ background: sport.accent }} />

      <div className="relative z-10 flex w-full flex-col justify-between p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone="light">{event.category === "ESPORTS" ? "Esports" : event.sport}</Badge>
            <Badge
              tone={
                reg.tone === "open"
                  ? "green"
                  : reg.tone === "live"
                    ? "red"
                    : reg.tone === "soon"
                      ? "orange"
                      : "light"
              }
              dot={reg.tone === "open"}
            >
              {reg.label}
            </Badge>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/20 backdrop-blur transition duration-300 group-hover:rotate-45 group-hover:border-white group-hover:bg-white group-hover:text-ink">
            <ArrowUpRight className="size-4" />
          </span>
        </div>

        <div className={cn("mt-16", variant === "wide" && "mt-8")}>
          <div className="mb-2 flex items-center gap-2 text-[0.6rem] font-extrabold uppercase tracking-[0.18em] text-white/50">
            <span className="size-1.5 rounded-full" style={{ background: sport.accent }} />
            {event.category === "ESPORTS" ? "Digital arena" : "Campus arena"} · {status.label}
          </div>
          <h3
            className={cn(
              "display max-w-md text-balance leading-[0.92]",
              large ? "text-[clamp(2.8rem,5.5vw,5rem)]" : "text-[clamp(2rem,3vw,2.7rem)]"
            )}
          >
            {event.name}
          </h3>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.65rem] font-semibold text-white/55">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" style={{ color: sport.accent }} />
              {formatDateShort(event.startDate)} – {formatDateShort(event.endDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5" style={{ color: sport.accent }} />
              {entryCount} {event.participantType === "TEAM" ? "teams" : "players"}
            </span>
            {event.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5" style={{ color: sport.accent }} />
                {event.venue.name}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

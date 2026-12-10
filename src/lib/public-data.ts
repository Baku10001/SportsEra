import "server-only";

import { prisma } from "@/lib/prisma";
import type { LivePayload, PublicMatch } from "@/lib/public-types";

type MatchLike = {
  id: string;
  eventId: string;
  round: number;
  matchNumber: number;
  scheduledAt: Date | null;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  winnerSide: string | null;
  venue: { name: string } | null;
  event: {
    name: string;
    slug: string;
    sport: string;
    category: string;
  };
  participants: Array<{
    side: string;
    team: { name: string } | null;
    student: { fullName: string } | null;
  }>;
};

export function serializeMatch(match: MatchLike): PublicMatch {
  const home = match.participants.find((p) => p.side === "HOME");
  const away = match.participants.find((p) => p.side === "AWAY");
  return {
    id: match.id,
    eventId: match.eventId,
    eventName: match.event.name,
    eventSlug: match.event.slug,
    sport: match.event.sport,
    category: match.event.category,
    status: match.status,
    homeName: home?.team?.name ?? home?.student?.fullName ?? "TBD",
    awayName: away?.team?.name ?? away?.student?.fullName ?? "TBD",
    homeScore: match.homeScore,
    awayScore: match.awayScore,
    winnerSide: match.winnerSide,
    venue: match.venue?.name ?? null,
    scheduledAt: match.scheduledAt?.toISOString() ?? null,
    round: match.round,
    matchNumber: match.matchNumber,
  };
}

const matchInclude = {
  event: { select: { name: true, slug: true, sport: true, category: true } },
  venue: { select: { name: true } },
  participants: {
    include: {
      team: { select: { name: true } },
      student: { select: { fullName: true } },
    },
  },
} as const;

export async function getLivePayload(): Promise<LivePayload> {
  const [live, upcoming] = await Promise.all([
    prisma.match.findMany({
      where: { status: "LIVE" },
      include: matchInclude,
      orderBy: { scheduledAt: "asc" },
      take: 6,
    }),
    prisma.match.findMany({
      where: { status: "SCHEDULED", scheduledAt: { not: null } },
      include: matchInclude,
      orderBy: { scheduledAt: "asc" },
      take: 6,
    }),
  ]);

  return {
    live: live.map(serializeMatch),
    upcoming: upcoming.map(serializeMatch),
    updatedAt: new Date().toISOString(),
  };
}

export async function getScheduleMatches(options?: {
  sport?: string;
  venue?: string;
  date?: string;
}) {
  const where: Record<string, unknown> = {
    scheduledAt: { not: null },
    status: { in: ["SCHEDULED", "LIVE", "COMPLETED"] },
  };

  if (options?.sport && options.sport !== "ALL") {
    where.event = { sport: options.sport };
  }
  if (options?.venue && options.venue !== "ALL") {
    where.venueId = options.venue;
  }
  if (options?.date) {
    const start = new Date(`${options.date}T00:00:00`);
    const end = new Date(`${options.date}T23:59:59`);
    if (!Number.isNaN(start.getTime())) {
      where.scheduledAt = { gte: start, lte: end };
    }
  }

  return prisma.match.findMany({
    where,
    include: matchInclude,
    orderBy: [{ scheduledAt: "asc" }, { matchNumber: "asc" }],
  });
}

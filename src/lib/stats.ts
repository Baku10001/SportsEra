import "server-only";

import { prisma } from "@/lib/prisma";

export type LeaderboardRow = {
  key: string;
  name: string;
  href?: string;
  eventNames: string[];
  played: number;
  wins: number;
  losses: number;
  points: number;
};

type SideEntity = { key: string; name: string };

function entityForParticipant(participant: {
  teamId: string | null;
  studentId: string | null;
  team: { id: string; name: string } | null;
  student: { id: string; fullName: string } | null;
}): SideEntity | null {
  if (participant.team) {
    return { key: `team:${participant.team.id}`, name: participant.team.name };
  }
  if (participant.student) {
    return {
      key: `student:${participant.student.id}`,
      name: participant.student.fullName,
    };
  }
  return null;
}

export async function getLeaderboard(options?: {
  eventId?: string;
  eventIds?: string[];
  limit?: number;
}): Promise<LeaderboardRow[]> {
  const matches = await prisma.match.findMany({
    where: {
      status: "COMPLETED",
      winnerSide: { not: null },
      ...(options?.eventId ? { eventId: options.eventId } : {}),
      ...(!options?.eventId && options?.eventIds
        ? { eventId: { in: options.eventIds } }
        : {}),
    },
    include: {
      event: { select: { name: true } },
      participants: {
        include: {
          team: { select: { id: true, name: true } },
          student: { select: { id: true, fullName: true } },
        },
      },
    },
  });

  const rows = new Map<string, LeaderboardRow>();

  const ensure = (key: string, name: string): LeaderboardRow => {
    const existing = rows.get(key);
    if (existing) return existing;
    const created: LeaderboardRow = {
      key,
      name,
      eventNames: [],
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
    };
    rows.set(key, created);
    return created;
  };

  for (const match of matches) {
    const home = match.participants.find((p) => p.side === "HOME");
    const away = match.participants.find((p) => p.side === "AWAY");
    if (!home || !away) continue;

    const homeEntity = entityForParticipant(home);
    const awayEntity = entityForParticipant(away);
    if (!homeEntity || !awayEntity) continue;

    const homeRow = ensure(homeEntity.key, homeEntity.name);
    const awayRow = ensure(awayEntity.key, awayEntity.name);
    if (!homeRow.eventNames.includes(match.event.name)) {
      homeRow.eventNames.push(match.event.name);
      awayRow.eventNames.push(match.event.name);
    }

    homeRow.played += 1;
    awayRow.played += 1;

    if (match.winnerSide === "HOME") {
      homeRow.wins += 1;
      homeRow.points += 3;
      awayRow.losses += 1;
    } else if (match.winnerSide === "AWAY") {
      awayRow.wins += 1;
      awayRow.points += 3;
      homeRow.losses += 1;
    }
  }

  return Array.from(rows.values())
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        a.losses - b.losses ||
        a.name.localeCompare(b.name)
    )
    .slice(0, options?.limit ?? 10);
}

export type StandingRow = {
  rank: number;
  key: string;
  name: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
  status?: string;
};

export async function getEventStandings(eventId: string): Promise<StandingRow[]> {
  const [registrations, matches] = await Promise.all([
    prisma.registration.findMany({
      where: { eventId, status: { in: ["CONFIRMED", "PENDING"] } },
      include: {
        team: { select: { id: true, name: true, status: true } },
        student: { select: { id: true, fullName: true } },
      },
    }),
    prisma.match.findMany({
      where: { eventId, status: "COMPLETED", winnerSide: { not: null } },
      include: {
        participants: {
          include: {
            team: { select: { id: true, name: true } },
            student: { select: { id: true, fullName: true } },
          },
        },
      },
    }),
  ]);

  const rows = new Map<string, StandingRow>();

  const ensure = (key: string, name: string, status?: string) => {
    const existing = rows.get(key);
    if (existing) return existing;
    const created: StandingRow = {
      rank: 0,
      key,
      name,
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
      status,
    };
    rows.set(key, created);
    return created;
  };

  for (const registration of registrations) {
    if (registration.team) {
      ensure(`team:${registration.team.id}`, registration.team.name, registration.team.status);
    } else if (registration.student) {
      ensure(`student:${registration.student.id}`, registration.student.fullName);
    }
  }

  for (const match of matches) {
    const home = match.participants.find((p) => p.side === "HOME");
    const away = match.participants.find((p) => p.side === "AWAY");
    if (!home || !away) continue;

    const homeEntity = entityForParticipant(home);
    const awayEntity = entityForParticipant(away);
    if (!homeEntity || !awayEntity) continue;

    const homeRow = ensure(homeEntity.key, homeEntity.name);
    const awayRow = ensure(awayEntity.key, awayEntity.name);
    homeRow.played += 1;
    awayRow.played += 1;

    if (match.winnerSide === "HOME") {
      homeRow.wins += 1;
      homeRow.points += 3;
      awayRow.losses += 1;
    } else if (match.winnerSide === "AWAY") {
      awayRow.wins += 1;
      awayRow.points += 3;
      homeRow.losses += 1;
    }
  }

  return Array.from(rows.values())
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        a.losses - b.losses ||
        a.name.localeCompare(b.name)
    )
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

export type WinnerRow = {
  eventName: string;
  eventSlug: string;
  sport: string;
  winner: string;
  runnerUp: string;
  score: string;
  completedAt: Date | null;
};

export async function getCompletedEventWinners(
  limit = 4,
  options?: { eventIds?: string[] }
): Promise<WinnerRow[]> {
  const events = await prisma.event.findMany({
    where: {
      status: "COMPLETED",
      ...(options?.eventIds ? { id: { in: options.eventIds } } : {}),
    },
    include: {
      matches: {
        where: { status: "COMPLETED", winnerSide: { not: null } },
        orderBy: [{ round: "desc" }, { matchNumber: "desc" }],
        take: 1,
        include: {
          participants: {
            include: {
              team: { select: { name: true } },
              student: { select: { fullName: true } },
            },
          },
        },
      },
    },
    orderBy: { endDate: "desc" },
    take: limit * 2,
  });

  const rows: WinnerRow[] = [];

  for (const event of events) {
    if (event.format === "ROUND_ROBIN") {
      const standings = await getEventStandings(event.id);
      if (standings.length === 0) continue;
      rows.push({
        eventName: event.name,
        eventSlug: event.slug,
        sport: event.sport,
        winner: standings[0].name,
        runnerUp: standings[1]?.name ?? "—",
        score: `${standings[0].points} pts`,
        completedAt: event.endDate,
      });
      continue;
    }

    const match = event.matches[0];
    if (!match) continue;
    const home = match.participants.find((p) => p.side === "HOME");
    const away = match.participants.find((p) => p.side === "AWAY");
    const homeName = home?.team?.name ?? home?.student?.fullName ?? "TBD";
    const awayName = away?.team?.name ?? away?.student?.fullName ?? "TBD";
    const winner =
      match.winnerSide === "HOME"
        ? homeName
        : match.winnerSide === "AWAY"
          ? awayName
          : "—";
    const runnerUp = match.winnerSide === "HOME" ? awayName : homeName;
    const score =
      match.homeScore != null && match.awayScore != null
        ? `${match.homeScore} – ${match.awayScore}`
        : "—";
    rows.push({
      eventName: event.name,
      eventSlug: event.slug,
      sport: event.sport,
      winner,
      runnerUp,
      score,
      completedAt: match.completedAt ?? event.endDate,
    });
  }

  return rows.slice(0, limit);
}

export type MatchWithSides = Awaited<ReturnType<typeof getMatchesForEvent>>[number];

export async function getMatchesForEvent(eventId: string) {
  return prisma.match.findMany({
    where: { eventId },
    orderBy: [{ round: "asc" }, { matchNumber: "asc" }],
    include: {
      venue: { select: { name: true } },
      participants: {
        include: {
          team: { select: { id: true, name: true, logoUrl: true } },
          student: { select: { id: true, fullName: true } },
        },
      },
    },
  });
}

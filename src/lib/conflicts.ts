import "server-only";

import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";

export type MatchSnapshot = {
  id: string;
  eventId: string;
  eventName: string;
  label: string;
  start: Date;
  end: Date;
  venueId: string | null;
  venueName: string | null;
  teamIds: string[];
  teamNames: string[];
  studentIds: string[];
  studentNames: string[];
};

export type ConflictFinding = {
  type:
    | "STUDENT_DOUBLE_BOOKING"
    | "TEAM_DOUBLE_BOOKING"
    | "VENUE_DOUBLE_BOOKING"
    | "STUDENT_BUFFER";
  severity: "HARD" | "WARNING";
  matchId: string;
  otherMatchId: string;
  message: string;
};

function overlaps(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
  bufferMinutes = 0
): boolean {
  const buffer = bufferMinutes * 60 * 1000;
  return (
    aStart.getTime() < bEnd.getTime() + buffer &&
    bStart.getTime() < aEnd.getTime() + buffer
  );
}

function intersection<T>(a: T[], b: T[]): T[] {
  const set = new Set(b);
  return a.filter((item) => set.has(item));
}

/**
 * Pure conflict analysis across match snapshots. Pairs are only reported when
 * at least one match belongs to the target event.
 */
export function findConflicts(
  matches: MatchSnapshot[],
  targetEventId: string,
  bufferMinutes = 30
): ConflictFinding[] {
  const findings: ConflictFinding[] = [];
  const seen = new Set<string>();

  const push = (finding: ConflictFinding) => {
    const key = `${finding.type}:${finding.matchId}:${finding.otherMatchId}:${finding.message}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push(finding);
  };

  for (let i = 0; i < matches.length; i += 1) {
    for (let j = i + 1; j < matches.length; j += 1) {
      const a = matches[i];
      const b = matches[j];
      if (a.id === b.id) continue;
      if (a.eventId !== targetEventId && b.eventId !== targetEventId) continue;

      // Attach the finding to the match that belongs to the target event.
      const primary = a.eventId === targetEventId ? a : b;
      const other = primary === a ? b : a;

      const rawOverlap = overlaps(a.start, a.end, b.start, b.end);
      const bufferedOverlap = overlaps(
        a.start,
        a.end,
        b.start,
        b.end,
        bufferMinutes
      );
      if (!bufferedOverlap) continue;

      if (a.venueId && b.venueId && a.venueId === b.venueId && rawOverlap) {
        push({
          type: "VENUE_DOUBLE_BOOKING",
          severity: "HARD",
          matchId: primary.id,
          otherMatchId: other.id,
          message: `${primary.venueName ?? "Venue"} is double-booked on ${formatDateTime(
            primary.start
          )} for “${primary.label}” and “${other.label}”.`,
        });
      }

      const sharedTeams = intersection(a.teamIds, b.teamIds);
      if (sharedTeams.length > 0) {
        const teamName =
          a.teamNames[a.teamIds.indexOf(sharedTeams[0])] ??
          b.teamNames[b.teamIds.indexOf(sharedTeams[0])] ??
          "A team";
        if (rawOverlap) {
          push({
            type: "TEAM_DOUBLE_BOOKING",
            severity: "HARD",
            matchId: primary.id,
            otherMatchId: other.id,
            message: `${teamName} is scheduled in two overlapping matches: “${primary.label}” and “${other.label}” (${formatDateTime(
              primary.start
            )}).`,
          });
        } else {
          push({
            type: "TEAM_DOUBLE_BOOKING",
            severity: "WARNING",
            matchId: primary.id,
            otherMatchId: other.id,
            message: `${teamName} has less than ${bufferMinutes} minutes between “${primary.label}” and “${other.label}”.`,
          });
        }
      }

      const sharedStudents = intersection(a.studentIds, b.studentIds);
      if (sharedStudents.length > 0) {
        const studentId = sharedStudents[0];
        const studentName =
          a.studentNames[a.studentIds.indexOf(studentId)] ??
          b.studentNames[b.studentIds.indexOf(studentId)] ??
          "A student";
        if (rawOverlap) {
          push({
            type: "STUDENT_DOUBLE_BOOKING",
            severity: "HARD",
            matchId: primary.id,
            otherMatchId: other.id,
            message: `${studentName} is scheduled in two overlapping matches: “${primary.label}” and “${other.label}” (${formatDateTime(
              primary.start
            )}).`,
          });
        } else {
          push({
            type: "STUDENT_BUFFER",
            severity: "WARNING",
            matchId: primary.id,
            otherMatchId: other.id,
            message: `${studentName} has less than ${bufferMinutes} minutes of travel/setup time between “${primary.label}” and “${other.label}”.`,
          });
        }
      }
    }
  }

  return findings;
}

const matchInclude = {
  event: { select: { id: true, name: true, matchDuration: true } },
  venue: { select: { id: true, name: true } },
  participants: {
    include: {
      team: {
        select: {
          id: true,
          name: true,
          members: { select: { studentId: true, student: { select: { fullName: true } } } },
        },
      },
      student: { select: { id: true, fullName: true } },
    },
  },
} as const;

type MatchWithRelations = {
  id: string;
  eventId: string;
  round: number;
  matchNumber: number;
  scheduledAt: Date | null;
  event: { id: string; name: string; matchDuration: number };
  venue: { id: string; name: string } | null;
  participants: Array<{
    side: string;
    team: {
      id: string;
      name: string;
      members: Array<{ studentId: string; student: { fullName: string } }>;
    } | null;
    student: { id: string; fullName: string } | null;
  }>;
};

function toSnapshot(match: MatchWithRelations): MatchSnapshot | null {
  if (!match.scheduledAt) return null;

  const teamIds: string[] = [];
  const teamNames: string[] = [];
  const studentIds: string[] = [];
  const studentNames: string[] = [];
  const sideLabels: string[] = [];

  for (const participant of match.participants) {
    if (participant.team) {
      teamIds.push(participant.team.id);
      teamNames.push(participant.team.name);
      sideLabels.push(participant.team.name);
      for (const member of participant.team.members) {
        studentIds.push(member.studentId);
        studentNames.push(member.student.fullName);
      }
    } else if (participant.student) {
      studentIds.push(participant.student.id);
      studentNames.push(participant.student.fullName);
      sideLabels.push(participant.student.fullName);
    } else {
      sideLabels.push("TBD");
    }
  }

  const start = match.scheduledAt;
  const end = new Date(
    start.getTime() + (match.event.matchDuration || 60) * 60 * 1000
  );

  return {
    id: match.id,
    eventId: match.eventId,
    eventName: match.event.name,
    label: `${match.event.name} · R${match.round} M${match.matchNumber}${
      sideLabels.length ? ` (${sideLabels.join(" vs ")})` : ""
    }`,
    start,
    end,
    venueId: match.venue?.id ?? null,
    venueName: match.venue?.name ?? null,
    teamIds,
    teamNames,
    studentIds,
    studentNames,
  };
}

export async function runConflictCheck(
  eventId: string,
  bufferMinutes = 30
): Promise<ConflictFinding[]> {
  const matches = (await prisma.match.findMany({
    where: { scheduledAt: { not: null }, status: { not: "CANCELLED" } },
    include: matchInclude,
  })) as unknown as MatchWithRelations[];

  const snapshots = matches
    .map(toSnapshot)
    .filter((snapshot): snapshot is MatchSnapshot => snapshot !== null);

  const findings = findConflicts(snapshots, eventId, bufferMinutes);

  await prisma.$transaction([
    prisma.conflictRecord.deleteMany({
      where: { eventId, resolved: false },
    }),
    ...(findings.length > 0
      ? [
          prisma.conflictRecord.createMany({
            data: findings.map((finding) => ({
              eventId,
              matchId: finding.matchId,
              otherMatchId: finding.otherMatchId,
              type: finding.type,
              severity: finding.severity,
              message: finding.message,
            })),
          }),
        ]
      : []),
  ]);

  return findings;
}

export async function countUnresolvedConflicts(eventId: string): Promise<number> {
  return prisma.conflictRecord.count({
    where: { eventId, resolved: false, severity: "HARD" },
  });
}

/**
 * Scans forward from the event start for a free slot for a match. Used by the
 * conflict resolution interface to suggest and apply reschedules.
 */
export async function findAvailableSlots(
  matchId: string,
  count = 3
): Promise<Date[]> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      event: true,
      participants: {
        include: {
          team: { include: { members: { select: { studentId: true } } } },
        },
      },
    },
  });
  if (!match) return [];

  const duration = match.event.matchDuration || 60;
  const buffers = 15;

  const teamIds = match.participants
    .map((p) => p.teamId)
    .filter((id): id is string => Boolean(id));
  const studentIds = new Set<string>();
  for (const participant of match.participants) {
    if (participant.studentId) studentIds.add(participant.studentId);
    for (const member of participant.team?.members ?? []) {
      studentIds.add(member.studentId);
    }
  }

  const others = await prisma.match.findMany({
    where: {
      id: { not: matchId },
      scheduledAt: { not: null },
      status: { not: "CANCELLED" },
    },
    include: {
      event: { select: { matchDuration: true } },
      participants: {
        include: {
          team: { include: { members: { select: { studentId: true } } } },
        },
      },
    },
  });

  const blocked = others.map((other) => {
    const start = other.scheduledAt as Date;
    const end = new Date(
      start.getTime() + (other.event.matchDuration || 60) * 60 * 1000
    );
    const otherTeams = other.participants
      .map((p) => p.teamId)
      .filter((id): id is string => Boolean(id));
    const otherStudents = new Set<string>();
    for (const participant of other.participants) {
      if (participant.studentId) otherStudents.add(participant.studentId);
      for (const member of participant.team?.members ?? []) {
        otherStudents.add(member.studentId);
      }
    }
    return {
      start,
      end,
      venueId: other.venueId,
      teamIds: otherTeams,
      studentIds: otherStudents,
    };
  });

  const slots: Date[] = [];
  const startDay = new Date(match.event.startDate);
  startDay.setHours(9, 0, 0, 0);

  for (let day = 0; day < 14 && slots.length < count; day += 1) {
    const dayStart = new Date(startDay);
    dayStart.setDate(dayStart.getDate() + day);
    for (let minutes = 0; minutes <= 10 * 60 && slots.length < count; minutes += 30) {
      const candidate = new Date(dayStart.getTime() + minutes * 60 * 1000);
      const candidateEnd = new Date(
        candidate.getTime() + duration * 60 * 1000
      );
      if (candidate < new Date()) continue;

      const clash = blocked.some((other) => {
        const overlaps =
          candidate.getTime() <
            other.end.getTime() + buffers * 60 * 1000 &&
          other.start.getTime() <
            candidateEnd.getTime() + buffers * 60 * 1000;
        if (!overlaps) return false;
        if (match.venueId && other.venueId === match.venueId) return true;
        if (other.teamIds.some((id) => teamIds.includes(id))) return true;
        for (const id of other.studentIds) {
          if (studentIds.has(id)) return true;
        }
        return false;
      });

      if (!clash) slots.push(candidate);
    }
  }

  return slots;
}

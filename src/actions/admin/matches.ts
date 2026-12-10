"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";

import { logAudit, notifyUser } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import {
  hasPermission,
  requireMatchAccess,
  requirePermission,
} from "@/lib/permissions";
import { broadcast } from "@/lib/realtime";

const MAX_SCORE = 999;

function revalidateMatchSurfaces(eventId: string, matchId: string) {
  revalidatePath("/admin/matches");
  revalidatePath(`/admin/matches/${matchId}`);
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/schedule");
  revalidatePath("/live");
  revalidatePath("/schedule");
  revalidatePath("/results");
  revalidatePath("/leaderboard");
  revalidatePath("/");
}

function parseScore(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const score = Number(raw);
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return null;
  return score;
}

function winnerFor(
  homeScore: number,
  awayScore: number,
  allowDraw: boolean
): { winnerSide: "HOME" | "AWAY" | null; error?: string } {
  if (homeScore === awayScore) {
    if (allowDraw) return { winnerSide: null };
    return {
      winnerSide: null,
      error:
        "Knockout matches cannot end level. Decide the winner with a tie-breaker before confirming the result.",
    };
  }
  return { winnerSide: homeScore > awayScore ? "HOME" : "AWAY" };
}

async function replaceNextSlot(
  tx: Prisma.TransactionClient,
  match: {
    nextMatchId: string | null;
    nextSlot: string | null;
  },
  participant: { teamId: string | null; studentId: string | null } | null
) {
  if (!match.nextMatchId || !match.nextSlot) return;
  await tx.matchParticipant.deleteMany({
    where: { matchId: match.nextMatchId, side: match.nextSlot },
  });
  if (!participant) return;
  await tx.matchParticipant.create({
    data: {
      matchId: match.nextMatchId,
      side: match.nextSlot,
      teamId: participant.teamId,
      studentId: participant.studentId,
    },
  });
}

async function loadMatch(matchId: string) {
  return prisma.match.findUnique({
    where: { id: matchId },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          slug: true,
          format: true,
          participantType: true,
        },
      },
      participants: true,
    },
  });
}

export async function startMatchAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);

  if (!hasPermission(user, "scores.manage")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20start%20matches`);
  }

  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");
  if (match.status !== "SCHEDULED") {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "Only scheduled matches can be started."
      )}`
    );
  }
  if (match.participants.length < 2) {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "Both participants must be known before the match can start."
      )}`
    );
  }

  await prisma.match.update({
    where: { id: matchId },
    data: {
      status: "LIVE",
      homeScore: match.homeScore ?? 0,
      awayScore: match.awayScore ?? 0,
      scorekeeperId:
        user.role === ROLES.SCOREKEEPER ? user.id : match.scorekeeperId,
    },
  });

  await logAudit({
    userId: user.id,
    action: "match.start",
    entity: "Match",
    entityId: matchId,
    newValue: { status: "LIVE", eventId: match.eventId },
  });
  broadcast(["matches", "schedule", "results"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?started=1`);
}

export async function updateLiveScoreAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);
  if (!hasPermission(user, "scores.manage")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20update%20scores`);
  }

  const homeScore = parseScore(formData.get("homeScore"));
  const awayScore = parseScore(formData.get("awayScore"));
  if (homeScore === null || awayScore === null) {
    redirect(`/admin/matches/${matchId}?error=Scores%20must%20be%20whole%20numbers%20from%200–999`);
  }

  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");
  if (match.status !== "LIVE") {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "Scores can only be changed while a match is live."
      )}`
    );
  }
  const previousHome = match.homeScore;
  const previousAway = match.awayScore;
  if (previousHome === homeScore && previousAway === awayScore) {
    redirect(`/admin/matches/${matchId}`);
  }

  await prisma.$transaction([
    prisma.match.update({
      where: { id: matchId },
      data: { homeScore, awayScore },
    }),
    prisma.scoreHistory.create({
      data: {
        matchId,
        homeScore,
        awayScore,
        previousHome,
        previousAway,
        reason: "Live score update",
        changedById: user.id,
      },
    }),
  ]);

  await logAudit({
    userId: user.id,
    action: "score.update",
    entity: "Match",
    entityId: matchId,
    previousValue: { homeScore: previousHome, awayScore: previousAway },
    newValue: { homeScore, awayScore },
  });
  broadcast(["matches", "results"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?saved=1`);
}

export async function completeMatchAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);
  if (!hasPermission(user, "scores.manage")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20confirm%20results`);
  }

  const homeScore = parseScore(formData.get("homeScore"));
  const awayScore = parseScore(formData.get("awayScore"));
  if (homeScore === null || awayScore === null) {
    redirect(`/admin/matches/${matchId}?error=Scores%20must%20be%20whole%20numbers%20from%200–999`);
  }

  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");
  if (!["LIVE", "SCHEDULED"].includes(match.status)) {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "This match is already final or cancelled."
      )}`
    );
  }

  const allowDraw = match.event.format === "ROUND_ROBIN";
  const result = winnerFor(homeScore, awayScore, allowDraw);
  if (result.error) {
    redirect(`/admin/matches/${matchId}?error=${encodeURIComponent(result.error)}`);
  }
  const winnerSide = result.winnerSide;

  if (match.nextMatchId && winnerSide) {
    const next = await prisma.match.findUnique({
      where: { id: match.nextMatchId },
      select: { status: true },
    });
    if (next && ["COMPLETED", "LIVE"].includes(next.status)) {
      redirect(
        `/admin/matches/${matchId}?error=${encodeURIComponent(
          "The next round has already started. Correct that match before confirming this result."
        )}`
      );
    }
  }

  const winner = winnerSide
    ? match.participants.find((participant) => participant.side === winnerSide)
    : null;

  await prisma.$transaction(async (tx) => {
    await tx.match.update({
      where: { id: matchId },
      data: {
        homeScore,
        awayScore,
        winnerSide,
        status: "COMPLETED",
        completedAt: new Date(),
        scorekeeperId:
          user.role === ROLES.SCOREKEEPER && !match.scorekeeperId
            ? user.id
            : match.scorekeeperId,
      },
    });
    await tx.scoreHistory.create({
      data: {
        matchId,
        homeScore,
        awayScore,
        previousHome: match.homeScore,
        previousAway: match.awayScore,
        reason: "Result confirmed",
        changedById: user.id,
      },
    });
    if (match.nextMatchId && winner) {
      await replaceNextSlot(tx, match, {
        teamId: winner.teamId,
        studentId: winner.studentId,
      });
    }
  });

  await logAudit({
    userId: user.id,
    action: "match.complete",
    entity: "Match",
    entityId: matchId,
    previousValue: {
      status: match.status,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
    },
    newValue: { status: "COMPLETED", homeScore, awayScore, winnerSide },
  });
  broadcast(["matches", "results", "schedule"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?completed=1`);
}

export async function correctScoreAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);
  if (!hasPermission(user, "scores.correct")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20correct%20results`);
  }

  const homeScore = parseScore(formData.get("homeScore"));
  const awayScore = parseScore(formData.get("awayScore"));
  const reason = String(formData.get("reason") ?? "").trim();
  if (homeScore === null || awayScore === null) {
    redirect(`/admin/matches/${matchId}?error=Scores%20must%20be%20whole%20numbers%20from%200–999`);
  }
  if (reason.length < 3) {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "A correction reason is required for the audit trail."
      )}`
    );
  }

  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");
  if (match.status !== "COMPLETED") {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "Only completed matches can be corrected. Use live scoring instead."
      )}`
    );
  }

  const allowDraw = match.event.format === "ROUND_ROBIN";
  const result = winnerFor(homeScore, awayScore, allowDraw);
  if (result.error) {
    redirect(`/admin/matches/${matchId}?error=${encodeURIComponent(result.error)}`);
  }

  const winnerSide = result.winnerSide;
  const winnerChanged = winnerSide !== match.winnerSide;
  if (winnerChanged && match.nextMatchId) {
    const next = await prisma.match.findUnique({
      where: { id: match.nextMatchId },
      select: { status: true },
    });
    if (next && next.status !== "SCHEDULED") {
      redirect(
        `/admin/matches/${matchId}?error=${encodeURIComponent(
          "The next round is already underway. Reset or correct the downstream match first."
        )}`
      );
    }
  }

  const winner = winnerSide
    ? match.participants.find((participant) => participant.side === winnerSide)
    : null;

  await prisma.$transaction(async (tx) => {
    await tx.match.update({
      where: { id: matchId },
      data: { homeScore, awayScore, winnerSide },
    });
    await tx.scoreHistory.create({
      data: {
        matchId,
        homeScore,
        awayScore,
        previousHome: match.homeScore,
        previousAway: match.awayScore,
        reason,
        changedById: user.id,
      },
    });
    if (winnerChanged && match.nextMatchId) {
      await replaceNextSlot(tx, match, winner
        ? { teamId: winner.teamId, studentId: winner.studentId }
        : null);
    }
  });

  await logAudit({
    userId: user.id,
    action: "score.correct",
    entity: "Match",
    entityId: matchId,
    previousValue: {
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      winnerSide: match.winnerSide,
    },
    newValue: { homeScore, awayScore, winnerSide, reason },
  });
  broadcast(["matches", "results"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?corrected=1`);
}

export async function resetMatchAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);
  if (!hasPermission(user, "scores.correct")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20reset%20results`);
  }

  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");
  if (match.status === "BYE") {
    redirect(`/admin/matches/${matchId}?error=Bye%20matches%20cannot%20be%20reset`);
  }

  if (match.nextMatchId && match.winnerSide) {
    const next = await prisma.match.findUnique({
      where: { id: match.nextMatchId },
      select: { status: true },
    });
    if (next && next.status !== "SCHEDULED") {
      redirect(
        `/admin/matches/${matchId}?error=${encodeURIComponent(
          "The next round is already underway. Reset the downstream match first."
        )}`
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.match.update({
      where: { id: matchId },
      data: {
        status: "SCHEDULED",
        homeScore: null,
        awayScore: null,
        winnerSide: null,
        completedAt: null,
      },
    });
    if (match.homeScore !== null || match.awayScore !== null) {
      await tx.scoreHistory.create({
        data: {
          matchId,
          homeScore: null,
          awayScore: null,
          previousHome: match.homeScore,
          previousAway: match.awayScore,
          reason: "Result reset",
          changedById: user.id,
        },
      });
    }
    if (match.nextMatchId && match.winnerSide) {
      await replaceNextSlot(tx, match, null);
    }
  });

  await logAudit({
    userId: user.id,
    action: "match.reset",
    entity: "Match",
    entityId: matchId,
    previousValue: {
      status: match.status,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      winnerSide: match.winnerSide,
    },
    newValue: { status: "SCHEDULED" },
  });
  broadcast(["matches", "results", "schedule"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?reset=1`);
}

export async function cancelMatchAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);
  if (!hasPermission(user, "scores.correct")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20cancel%20matches`);
  }

  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");
  if (!["SCHEDULED", "LIVE"].includes(match.status)) {
    redirect(
      `/admin/matches/${matchId}?error=${encodeURIComponent(
        "Reset or correct the match before cancelling a final result."
      )}`
    );
  }

  await prisma.match.update({
    where: { id: matchId },
    data: { status: "CANCELLED", winnerSide: null, completedAt: null },
  });
  await logAudit({
    userId: user.id,
    action: "match.cancel",
    entity: "Match",
    entityId: matchId,
    previousValue: { status: match.status },
    newValue: { status: "CANCELLED" },
  });
  broadcast(["matches", "schedule", "results"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?cancelled=1`);
}

export async function assignMatchScorekeeperAction(formData: FormData) {
  const user = await requirePermission("schedule.manage");
  const matchId = String(formData.get("matchId") ?? "");
  const scorekeeperId = String(formData.get("scorekeeperId") ?? "");
  await requireMatchAccess(matchId);
  const match = await loadMatch(matchId);
  if (!match) redirect("/admin/matches?error=Match%20not%20found");

  if (scorekeeperId) {
    const scorekeeper = await prisma.user.findFirst({
      where: { id: scorekeeperId, role: "SCOREKEEPER", active: true },
      select: { id: true, name: true },
    });
    if (!scorekeeper) {
      redirect(`/admin/matches/${matchId}?error=Scorekeeper%20not%20found`);
    }
    await prisma.match.update({
      where: { id: matchId },
      data: { scorekeeperId },
    });
    await notifyUser({
      userId: scorekeeper.id,
      title: "Scoring assignment",
      message: `${user.name} assigned you to R${match.round} M${match.matchNumber}.`,
      link: `/admin/matches/${matchId}`,
    });
  } else {
    await prisma.match.update({
      where: { id: matchId },
      data: { scorekeeperId: null },
    });
  }

  await logAudit({
    userId: user.id,
    action: "match.scorekeeper",
    entity: "Match",
    entityId: matchId,
    newValue: { scorekeeperId: scorekeeperId || null },
  });
  broadcast(["matches", "schedule"]);
  revalidateMatchSurfaces(match.eventId, matchId);
  redirect(`/admin/matches/${matchId}?assigned=1`);
}

export async function saveMatchNotesAction(formData: FormData) {
  const matchId = String(formData.get("matchId") ?? "");
  const { user } = await requireMatchAccess(matchId);
  if (!hasPermission(user, "scores.manage")) {
    redirect(`/admin/matches/${matchId}?error=You%20cannot%20edit%20match%20notes`);
  }
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 2000);
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { eventId: true, notes: true },
  });
  if (!match) redirect("/admin/matches?error=Match%20not%20found");

  await prisma.match.update({ where: { id: matchId }, data: { notes } });
  await logAudit({
    userId: user.id,
    action: "match.notes",
    entity: "Match",
    entityId: matchId,
    previousValue: { notes: match.notes },
    newValue: { notes },
  });
  revalidatePath(`/admin/matches/${matchId}`);
  redirect(`/admin/matches/${matchId}?notes=1`);
}

export type MatchPermissionSet = {
  canScore: boolean;
  canCorrect: boolean;
  canSchedule: boolean;
};

export async function matchPermissions(user: SessionUser): Promise<MatchPermissionSet> {
  return {
    canScore: hasPermission(user, "scores.manage"),
    canCorrect: hasPermission(user, "scores.correct"),
    canSchedule: hasPermission(user, "schedule.manage"),
  };
}

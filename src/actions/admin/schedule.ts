"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logAudit, notifyUser } from "@/lib/audit";
import { findAvailableSlots, runConflictCheck } from "@/lib/conflicts";
import { prisma } from "@/lib/prisma";
import {
  canManageEvent,
  requireEventAccess,
  requirePermission,
} from "@/lib/permissions";
import { broadcast } from "@/lib/realtime";
import type { SessionUser } from "@/lib/auth";

function revalidateSchedule(eventId: string) {
  revalidatePath("/admin/schedule");
  revalidatePath("/admin/matches");
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/schedule");
  revalidatePath("/live");
  revalidatePath("/");
}

function parseOptionalDate(value: FormDataEntryValue | null): Date | null | undefined {
  if (value === null) return undefined;
  const raw = String(value).trim();
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

async function assertMatchEvent(user: SessionUser, matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      eventId: true,
      status: true,
      round: true,
      matchNumber: true,
      event: { select: { name: true, slug: true } },
    },
  });
  if (!match) redirect("/admin/schedule?error=Match%20not%20found");
  if (!(await canManageEvent(user, match.eventId))) {
    redirect("/admin/schedule?error=You%20are%20not%20assigned%20to%20that%20event");
  }
  return match;
}

export async function scheduleMatchAction(formData: FormData) {
  const user = await requirePermission("schedule.manage");
  const matchId = String(formData.get("matchId") ?? "");
  const match = await assertMatchEvent(user, matchId);

  const scheduledAt = parseOptionalDate(formData.get("scheduledAt"));
  if (scheduledAt === undefined) {
    redirect(`/admin/schedule?event=${match.eventId}&error=Invalid%20date%20or%20time`);
  }

  const venueId = String(formData.get("venueId") ?? "") || null;
  const scorekeeperId = String(formData.get("scorekeeperId") ?? "") || null;

  if (scheduledAt) {
    const event = await prisma.event.findUnique({
      where: { id: match.eventId },
      select: { startDate: true, endDate: true },
    });
    const day = new Date(scheduledAt);
    day.setHours(0, 0, 0, 0);
    if (event) {
      const start = new Date(event.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(event.endDate);
      end.setHours(23, 59, 59, 999);
      if (day < start || day > end) {
        redirect(
          `/admin/schedule?event=${match.eventId}&error=${encodeURIComponent(
            "That time falls outside the event dates."
          )}`
        );
      }
    }
  }

  await prisma.match.update({
    where: { id: matchId },
    data: { scheduledAt, venueId, scorekeeperId },
  });

  if (scorekeeperId) {
    const scorekeeper = await prisma.user.findFirst({
      where: { id: scorekeeperId, role: "SCOREKEEPER", active: true },
      select: { id: true, name: true },
    });
    if (scorekeeper) {
      await notifyUser({
        userId: scorekeeper.id,
        title: `Match assigned: ${match.event.name}`,
        message: `You are scoring R${match.round} M${match.matchNumber}. Check the scoring desk for the time and venue.`,
        link: `/admin/matches/${matchId}`,
      });
    }
  }

  const findings = await runConflictCheck(match.eventId).catch(() => []);
  await logAudit({
    userId: user.id,
    action: "match.schedule",
    entity: "Match",
    entityId: matchId,
    newValue: {
      scheduledAt: scheduledAt?.toISOString() ?? null,
      venueId,
      scorekeeperId,
      hardConflicts: findings.filter((finding) => finding.severity === "HARD").length,
    },
  });
  broadcast(["schedule", "matches"]);
  revalidateSchedule(match.eventId);
  redirect(`/admin/schedule?event=${match.eventId}&assigned=${matchId}`);
}

export async function bulkScheduleAction(formData: FormData) {
  const user = await requirePermission("schedule.manage");
  const eventId = String(formData.get("eventId") ?? "");
  const { event } = await requireEventAccess(eventId);

  const dateRaw = String(formData.get("date") ?? "");
  const startTime = String(formData.get("startTime") ?? "09:00");
  const interval = Number(formData.get("interval") ?? 0);
  const venueId = String(formData.get("venueId") ?? "") || null;
  const scorekeeperId = String(formData.get("scorekeeperId") ?? "") || null;

  const date = new Date(`${dateRaw}T${startTime || "09:00"}:00`);
  if (Number.isNaN(date.getTime())) {
    redirect(`/admin/schedule?event=${eventId}&error=Invalid%20bulk%20schedule%20date`);
  }
  if (!Number.isFinite(interval) || interval < 10 || interval > 600) {
    redirect(`/admin/schedule?event=${eventId}&error=Slot%20interval%20must%20be%2010–600%20minutes`);
  }

  const unscheduled = await prisma.match.findMany({
    where: {
      eventId,
      scheduledAt: null,
      status: { in: ["SCHEDULED", "LIVE"] },
    },
    select: { id: true, round: true, matchNumber: true },
    orderBy: [{ round: "asc" }, { matchNumber: "asc" }],
  });
  if (unscheduled.length === 0) {
    redirect(`/admin/schedule?event=${eventId}&error=No%20unscheduled%20fixtures%20remain`);
  }

  await prisma.$transaction(
    unscheduled.map((match, index) =>
      prisma.match.update({
        where: { id: match.id },
        data: {
          scheduledAt: new Date(date.getTime() + index * interval * 60_000),
          venueId,
          scorekeeperId,
        },
      })
    )
  );

  const findings = await runConflictCheck(eventId).catch(() => []);
  await logAudit({
    userId: user.id,
    action: "schedule.bulk",
    entity: "Event",
    entityId: eventId,
    newValue: {
      event: event.name,
      matches: unscheduled.length,
      start: date.toISOString(),
      interval,
      venueId,
      hardConflicts: findings.filter((finding) => finding.severity === "HARD").length,
    },
  });
  broadcast(["schedule", "matches"]);
  revalidateSchedule(eventId);
  redirect(
    `/admin/schedule?event=${eventId}&bulk=${unscheduled.length}${
      findings.some((finding) => finding.severity === "HARD") ? "&conflicts=1" : ""
    }`
  );
}

export async function publishScheduleAction(formData: FormData) {
  const user = await requirePermission("schedule.manage");
  const eventId = String(formData.get("eventId") ?? "");
  await requireEventAccess(eventId);

  const current = await prisma.event.findUnique({
    where: { id: eventId },
    select: { status: true, schedulePublishedAt: true, name: true },
  });
  if (!current) redirect("/admin/schedule?error=Event%20not%20found");
  if (current.status === "DRAFT") {
    redirect(
      `/admin/schedule?event=${eventId}&error=${encodeURIComponent(
        "Publish the event before publishing its schedule."
      )}`
    );
  }

  const unscheduled = await prisma.match.count({
    where: { eventId, scheduledAt: null, status: { in: ["SCHEDULED", "LIVE"] } },
  });
  const hardConflicts = await prisma.conflictRecord.count({
    where: { eventId, resolved: false, severity: "HARD" },
  });
  if (unscheduled > 0) {
    redirect(
      `/admin/schedule?event=${eventId}&error=${encodeURIComponent(
        `${unscheduled} fixtures still have no time. Schedule every match before publishing.`
      )}`
    );
  }
  if (hardConflicts > 0) {
    redirect(
      `/admin/schedule?event=${eventId}&conflicts=1&error=${encodeURIComponent(
        `${hardConflicts} hard conflicts must be resolved before publishing.`
      )}`
    );
  }

  await prisma.event.update({
    where: { id: eventId },
    data: { schedulePublishedAt: new Date() },
  });
  await logAudit({
    userId: user.id,
    action: "schedule.publish",
    entity: "Event",
    entityId: eventId,
    previousValue: {
      schedulePublishedAt: current.schedulePublishedAt?.toISOString() ?? null,
    },
    newValue: { schedulePublishedAt: new Date().toISOString() },
  });
  broadcast(["schedule", "events"]);
  revalidateSchedule(eventId);
  redirect(`/admin/schedule?event=${eventId}&published=1`);
}

export async function autoResolveConflictAction(formData: FormData) {
  const user = await requirePermission("schedule.manage");
  const conflictId = String(formData.get("conflictId") ?? "");
  const conflict = await prisma.conflictRecord.findUnique({
    where: { id: conflictId },
    include: {
      event: { select: { id: true, name: true } },
      match: { select: { id: true, matchNumber: true, round: true } },
    },
  });
  if (!conflict) redirect("/admin/schedule?error=Conflict%20not%20found");
  if (!(await canManageEvent(user, conflict.eventId))) {
    redirect("/admin/schedule?error=You%20are%20not%20assigned%20to%20that%20event");
  }
  if (!conflict.matchId) {
    redirect(
      `/admin/schedule?event=${conflict.eventId}&error=${encodeURIComponent(
        "This conflict has no match attached. Dismiss or edit the schedule manually."
      )}`
    );
  }

  const slots = await findAvailableSlots(conflict.matchId, 1);
  if (slots.length === 0) {
    redirect(
      `/admin/schedule?event=${conflict.eventId}&error=${encodeURIComponent(
        "No conflict-free slot was found in the next 14 days. Reschedule manually."
      )}`
    );
  }

  const slot = slots[0];
  await prisma.$transaction([
    prisma.match.update({
      where: { id: conflict.matchId },
      data: { scheduledAt: slot },
    }),
    prisma.conflictRecord.update({
      where: { id: conflictId },
      data: {
        resolved: true,
        resolvedById: user.id,
        resolvedAt: new Date(),
        resolutionNote: `Auto-rescheduled to ${slot.toLocaleString("en-IN")}.`,
      },
    }),
  ]);

  await runConflictCheck(conflict.eventId).catch(() => []);
  await logAudit({
    userId: user.id,
    action: "conflict.auto_resolve",
    entity: "ConflictRecord",
    entityId: conflictId,
    newValue: {
      matchId: conflict.matchId,
      scheduledAt: slot.toISOString(),
      eventId: conflict.eventId,
    },
  });
  broadcast(["schedule", "matches"]);
  revalidateSchedule(conflict.eventId);
  redirect(`/admin/schedule?event=${conflict.eventId}&resolved=1`);
}

export async function dismissConflictAction(formData: FormData) {
  const user = await requirePermission("conflicts.override");
  const conflictId = String(formData.get("conflictId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  const conflict = await prisma.conflictRecord.findUnique({
    where: { id: conflictId },
    include: { event: { select: { id: true } } },
  });
  if (!conflict) redirect("/admin/schedule?error=Conflict%20not%20found");

  await prisma.conflictRecord.update({
    where: { id: conflictId },
    data: {
      resolved: true,
      resolvedById: user.id,
      resolvedAt: new Date(),
      resolutionNote: note || "Overridden by an administrator.",
    },
  });
  await logAudit({
    userId: user.id,
    action: "conflict.override",
    entity: "ConflictRecord",
    entityId: conflictId,
    previousValue: { message: conflict.message, severity: conflict.severity },
    newValue: { note: note || null },
  });
  broadcast(["schedule"]);
  revalidateSchedule(conflict.eventId);
  redirect(`/admin/schedule?event=${conflict.eventId}&dismissed=1`);
}

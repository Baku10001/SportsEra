"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { logAudit, notifyUser } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { broadcast } from "@/lib/realtime";
import {
  requireEventAccess,
  requirePermission,
} from "@/lib/permissions";
import {
  generateRoundRobin,
  generateSingleElimination,
  type Fixture,
  type FixtureParticipant,
} from "@/lib/fixtures";
import { slugify } from "@/lib/format";
import { runConflictCheck } from "@/lib/conflicts";

export type EventActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
};

const eventSchema = z
  .object({
    name: z.string().trim().min(3, "Event name must be at least 3 characters").max(80),
    slug: z.string().trim().optional(),
    description: z.string().trim().max(4000).optional(),
    category: z.enum(["SPORT", "ESPORTS"]),
    sport: z.string().trim().min(2, "Choose a sport"),
    format: z.enum(["SINGLE_ELIMINATION", "ROUND_ROBIN"]),
    participantType: z.enum(["TEAM", "INDIVIDUAL"]),
    teamMinSize: z.coerce.number().int().min(1).max(40).optional(),
    teamMaxSize: z.coerce.number().int().min(1).max(40).optional(),
    maxCapacity: z.coerce.number().int().min(2).max(512).optional(),
    imageUrl: z.string().trim().optional(),
    venueId: z.string().trim().optional(),
    registrationOpen: z.coerce.date(),
    registrationClose: z.coerce.date(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    matchDuration: z.coerce.number().int().min(5).max(600),
    status: z.enum([
      "DRAFT",
      "PUBLISHED",
      "ONGOING",
      "COMPLETED",
      "CANCELLED",
      "ARCHIVED",
    ]),
    featured: z.coerce.boolean().optional(),
    rules: z.string().trim().max(8000).optional(),
    eligibility: z.string().trim().max(4000).optional(),
    tieBreakRules: z.string().trim().max(4000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.registrationOpen >= data.registrationClose) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationClose"],
        message: "Registration must close after it opens",
      });
    }
    if (data.startDate > data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "The event cannot end before it starts",
      });
    }
    if (
      data.participantType === "TEAM" &&
      data.teamMinSize &&
      data.teamMaxSize &&
      data.teamMinSize > data.teamMaxSize
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["teamMaxSize"],
        message: "Maximum roster size must be at least the minimum",
      });
    }
  });

function flatten(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

function readEventForm(formData: FormData) {
  const raw = {
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    description: formData.get("description") || undefined,
    category: formData.get("category"),
    sport: formData.get("sport"),
    format: formData.get("format"),
    participantType: formData.get("participantType"),
    teamMinSize: formData.get("teamMinSize") || undefined,
    teamMaxSize: formData.get("teamMaxSize") || undefined,
    maxCapacity: formData.get("maxCapacity") || undefined,
    imageUrl: formData.get("imageUrl") || undefined,
    venueId: formData.get("venueId") || undefined,
    registrationOpen: formData.get("registrationOpen"),
    registrationClose: formData.get("registrationClose"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    matchDuration: formData.get("matchDuration") || 60,
    status: formData.get("status") || "DRAFT",
    featured: formData.get("featured") === "on",
    rules: formData.get("rules") || undefined,
    eligibility: formData.get("eligibility") || undefined,
    tieBreakRules: formData.get("tieBreakRules") || undefined,
  };
  return eventSchema.safeParse(raw);
}

async function uniqueSlug(base: string, excludeId?: string) {
  const seed = slugify(base) || `event-${Date.now()}`;
  let candidate = seed;
  let counter = 2;
  while (true) {
    const existing = await prisma.event.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${seed}-${counter}`;
    counter += 1;
  }
}

export async function createEventAction(
  _prev: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const user = await requirePermission("events.manage");
  const parsed = readEventForm(formData);
  if (!parsed.success) {
    return { fieldErrors: flatten(parsed.error), error: "Check the highlighted fields." };
  }
  const data = parsed.data;

  let createdEventId: string | null = null;
  try {
    const slug = await uniqueSlug(data.slug || data.name);
    const event = await prisma.event.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
        category: data.category,
        sport: data.sport,
        format: data.format,
        participantType: data.participantType,
        teamMinSize: data.participantType === "TEAM" ? data.teamMinSize ?? 1 : null,
        teamMaxSize: data.participantType === "TEAM" ? data.teamMaxSize ?? null : null,
        maxCapacity: data.maxCapacity ?? null,
        imageUrl: data.imageUrl ?? null,
        venueId: data.venueId ?? null,
        registrationOpen: data.registrationOpen,
        registrationClose: data.registrationClose,
        startDate: data.startDate,
        endDate: data.endDate,
        matchDuration: data.matchDuration,
        status: data.status,
        featured: Boolean(data.featured),
        rules: data.rules,
        eligibility: data.eligibility,
        tieBreakRules: data.tieBreakRules,
        schedulePublishedAt: data.status === "PUBLISHED" ? new Date() : null,
      },
    });

    await logAudit({
      userId: user.id,
      action: "event.create",
      entity: "Event",
      entityId: event.id,
      newValue: { name: event.name, status: event.status },
    });
    broadcast(["events", "schedule"]);
    revalidatePath("/admin/events");
    revalidatePath("/events");
    revalidatePath("/");
    createdEventId = event.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { fieldErrors: { name: "An event with that name or slug already exists." } };
    }
    console.error("createEventAction", error);
    return { error: "The event could not be created. Please try again." };
  }

  redirect(`/admin/events/${createdEventId}?created=1`);
}

export async function updateEventAction(
  _prev: EventActionState,
  formData: FormData
): Promise<EventActionState> {
  const eventId = String(formData.get("eventId") ?? "");
  const { user } = await requireEventAccess(eventId);
  const parsed = readEventForm(formData);
  if (!parsed.success) {
    return { fieldErrors: flatten(parsed.error), error: "Check the highlighted fields." };
  }
  const data = parsed.data;
  const previous = await prisma.event.findUnique({ where: { id: eventId } });

  try {
    const slug = await uniqueSlug(data.slug || data.name, eventId);
    await prisma.event.update({
      where: { id: eventId },
      data: {
        name: data.name,
        slug,
        description: data.description,
        category: data.category,
        sport: data.sport,
        format: data.format,
        participantType: data.participantType,
        teamMinSize: data.participantType === "TEAM" ? data.teamMinSize ?? 1 : null,
        teamMaxSize: data.participantType === "TEAM" ? data.teamMaxSize ?? null : null,
        maxCapacity: data.maxCapacity ?? null,
        imageUrl: data.imageUrl ?? null,
        venueId: data.venueId ?? null,
        registrationOpen: data.registrationOpen,
        registrationClose: data.registrationClose,
        startDate: data.startDate,
        endDate: data.endDate,
        matchDuration: data.matchDuration,
        status: data.status,
        featured: Boolean(data.featured),
        rules: data.rules,
        eligibility: data.eligibility,
        tieBreakRules: data.tieBreakRules,
        schedulePublishedAt:
          data.status === "PUBLISHED" && previous?.schedulePublishedAt === null
            ? new Date()
            : previous?.schedulePublishedAt,
      },
    });

    await logAudit({
      userId: user.id,
      action: "event.update",
      entity: "Event",
      entityId: eventId,
      previousValue: previous
        ? { name: previous.name, status: previous.status, startDate: previous.startDate }
        : undefined,
      newValue: { name: data.name, status: data.status, startDate: data.startDate },
    });

    if (previous) {
      const affected = await prisma.match.findMany({
        where: { eventId },
        select: { id: true, participants: { select: { teamId: true, studentId: true } } },
      });
      void affected;
      await runConflictCheck(eventId).catch(() => undefined);
    }

    broadcast(["events", "schedule"]);
    revalidatePath(`/admin/events/${eventId}`);
    revalidatePath("/admin/events");
    revalidatePath(`/events/${slug}`);
    revalidatePath("/events");
    revalidatePath("/");
    return { ok: true, message: "Event settings saved." };
  } catch (error) {
    console.error("updateEventAction", error);
    return { error: "The event could not be saved. Please try again." };
  }
}

export async function setEventStatusAction(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const status = String(formData.get("status") ?? "");
  const { user } = await requireEventAccess(eventId);
  const allowed = [
    "DRAFT",
    "PUBLISHED",
    "ONGOING",
    "COMPLETED",
    "CANCELLED",
    "ARCHIVED",
  ];
  if (!allowed.includes(status)) redirect(`/admin/events/${eventId}?error=Invalid%20status`);

  await prisma.event.update({
    where: { id: eventId },
    data: {
      status,
      schedulePublishedAt:
        status === "PUBLISHED" || status === "ONGOING" ? new Date() : undefined,
    },
  });

  await logAudit({
    userId: user.id,
    action: "event.status",
    entity: "Event",
    entityId: eventId,
    newValue: { status },
  });
  broadcast(["events", "schedule", "matches"]);
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/events");
  revalidatePath("/");
  redirect(`/admin/events/${eventId}?status=${status}`);
}

export async function toggleFeaturedAction(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const { user } = await requireEventAccess(eventId);
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return;
  await prisma.event.update({
    where: { id: eventId },
    data: { featured: !event.featured },
  });
  await logAudit({
    userId: user.id,
    action: "event.featured",
    entity: "Event",
    entityId: eventId,
    newValue: { featured: !event.featured },
  });
  broadcast(["events"]);
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/");
}

export async function archiveEventAction(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const { user } = await requireEventAccess(eventId);
  const event = await prisma.event.update({
    where: { id: eventId },
    data: { status: "ARCHIVED" },
  });
  await logAudit({
    userId: user.id,
    action: "event.archive",
    entity: "Event",
    entityId: eventId,
    newValue: { status: "ARCHIVED" },
  });
  broadcast(["events", "schedule"]);
  revalidatePath("/admin/events");
  revalidatePath("/");
  redirect(`/admin/events?archived=${encodeURIComponent(event.name)}`);
}

export async function assignCoordinatorAction(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const { user, event } = await requireEventAccess(eventId);
  if (!["SUPER_ADMIN", "ORGANIZER"].includes(user.role)) {
    redirect(`/admin/events/${eventId}?error=Only%20admins%20can%20assign%20coordinators`);
  }

  const existing = await prisma.eventCoordinator.findUnique({
    where: { eventId_userId: { eventId, userId } },
  });
  if (existing) {
    await prisma.eventCoordinator.delete({
      where: { eventId_userId: { eventId, userId } },
    });
  } else {
    const coordinator = await prisma.user.findFirst({
      where: { id: userId, role: "COORDINATOR", active: true },
    });
    if (!coordinator) {
      redirect(`/admin/events/${eventId}?error=Coordinator%20not%20found`);
    }
    await prisma.eventCoordinator.create({ data: { eventId, userId } });
    await notifyUser({
      userId,
      title: `You were assigned to ${event.name}`,
      message: `${user.name} added you as a coordinator for ${event.name}.`,
      link: `/admin/events/${eventId}`,
    });
  }

  await logAudit({
    userId: user.id,
    action: existing ? "event.coordinator.remove" : "event.coordinator.add",
    entity: "Event",
    entityId: eventId,
    newValue: { coordinatorId: userId },
  });
  revalidatePath(`/admin/events/${eventId}`);
}

type ParticipantRow = {
  kind: "team" | "student";
  id: string;
  displayName: string;
};

async function loadParticipants(event: {
  id: string;
  participantType: string;
}): Promise<ParticipantRow[]> {
  if (event.participantType === "TEAM") {
    const teams = await prisma.team.findMany({
      where: {
        eventId: event.id,
        status: { in: ["CONFIRMED", "REGISTERED"] },
      },
      select: { id: true, name: true },
      orderBy: { createdAt: "asc" },
    });
    return teams.map((team) => ({
      kind: "team",
      id: team.id,
      displayName: team.name,
    }));
  }

  const registrations = await prisma.registration.findMany({
    where: {
      eventId: event.id,
      status: "CONFIRMED",
      studentId: { not: null },
    },
    include: { student: { select: { id: true, fullName: true } } },
    orderBy: { registeredAt: "asc" },
  });
  return registrations
    .filter((registration) => registration.student)
    .map((registration) => ({
      kind: "student",
      id: registration.student!.id,
      displayName: registration.student!.fullName,
    }));
}

function participantCreate(row: ParticipantRow) {
  return row.kind === "team"
    ? { teamId: row.id }
    : { studentId: row.id };
}

export async function generateFixturesAction(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const replace = formData.get("replace") === "on";
  const { user } = await requireEventAccess(eventId);
  await requirePermission("fixtures.manage");

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      name: true,
      format: true,
      participantType: true,
      startDate: true,
      matchDuration: true,
    },
  });
  if (!event) redirect("/admin/events?error=Event%20not%20found");

  const existing = await prisma.match.findMany({
    where: { eventId },
    select: { id: true, status: true },
  });
  const completed = existing.filter((match) => match.status === "COMPLETED");
  if (existing.length > 0 && !replace) {
    redirect(
      `/admin/events/${eventId}?error=${encodeURIComponent(
        "Fixtures already exist. Tick â€œreplace existing fixturesâ€ to regenerate."
      )}`
    );
  }
  if (completed.length > 0) {
    redirect(
      `/admin/events/${eventId}?error=${encodeURIComponent(
        "This event already has confirmed results. Regenerating would destroy the record. Archive and duplicate the event instead."
      )}`
    );
  }

  const participants = await loadParticipants(event);
  if (participants.length < 2) {
    redirect(
      `/admin/events/${eventId}?error=${encodeURIComponent(
        `At least two confirmed participants are required. ${event.participantType === "TEAM" ? "Confirm more teams" : "Confirm more individual entries"} first.`
      )}`
    );
  }

  const fixtureInput: FixtureParticipant[] = participants.map((participant) => ({
    kind: participant.kind,
    id: participant.id,
    name: participant.displayName,
  }));

  let fixtures: Fixture[];
  try {
    fixtures =
      event.format === "ROUND_ROBIN"
        ? generateRoundRobin(fixtureInput)
        : generateSingleElimination(fixtureInput);
  } catch (error) {
    redirect(
      `/admin/events/${eventId}?error=${encodeURIComponent(
        error instanceof Error ? error.message : "Fixture generation failed."
      )}`
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (existing.length > 0) {
        await tx.match.deleteMany({ where: { eventId } });
      }

      const byNumber = new Map<number, string>();

      for (const fixture of fixtures) {
        const status =
          fixture.bye && (fixture.home || fixture.away) ? "BYE" : "SCHEDULED";
        const participantSides: Array<{
          side: "HOME" | "AWAY";
          data: ReturnType<typeof participantCreate>;
        }> = [];
        if (fixture.home) {
          participantSides.push({
            side: "HOME",
            data: participantCreate({
              kind: fixture.home.kind,
              id: fixture.home.id,
              displayName: fixture.home.name ?? "",
            }),
          });
        }
        if (fixture.away) {
          participantSides.push({
            side: "AWAY",
            data: participantCreate({
              kind: fixture.away.kind,
              id: fixture.away.id,
              displayName: fixture.away.name ?? "",
            }),
          });
        }

        const created = await tx.match.create({
          data: {
            eventId,
            round: fixture.round,
            matchNumber: fixture.matchNumber,
            status,
            winnerSide:
              status === "BYE" ? (fixture.home ? "HOME" : "AWAY") : null,
            completedAt: status === "BYE" ? new Date() : null,
            participants: {
              create: participantSides.map((side) => ({
                side: side.side,
                ...side.data,
              })),
            },
          },
        });
        byNumber.set(fixture.matchNumber, created.id);
      }

      for (const fixture of fixtures) {
        if (fixture.nextMatchNumber == null) continue;
        const id = byNumber.get(fixture.matchNumber);
        const nextId = byNumber.get(fixture.nextMatchNumber);
        if (!id || !nextId) continue;
        await tx.match.update({
          where: { id },
          data: { nextMatchId: nextId, nextSlot: fixture.nextSlot ?? null },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "fixtures.generate",
          entity: "Event",
          entityId: eventId,
          newValue: JSON.stringify({
            format: event.format,
            participants: participants.length,
            matches: fixtures.length,
          }),
        },
      });
    });
  } catch (error) {
    console.error("generateFixturesAction", error);
    redirect(
      `/admin/events/${eventId}?error=${encodeURIComponent(
        "Fixture generation failed. No data was changed."
      )}`
    );
  }

  await runConflictCheck(eventId).catch(() => undefined);
  broadcast(["matches", "schedule", "events"]);
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/schedule");
  revalidatePath("/admin/matches");
  revalidatePath(`/events`);
  revalidatePath("/");
  redirect(
    `/admin/events/${eventId}?fixtures=${fixtures.length}`
  );
}

export async function deleteDraftEventAction(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const { user } = await requireEventAccess(eventId);
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return;
  if (event.status !== "DRAFT") {
    redirect(
      `/admin/events/${eventId}?error=${encodeURIComponent(
        "Only draft events can be permanently deleted. Archive a published event instead."
      )}`
    );
  }
  await prisma.event.delete({ where: { id: eventId } });
  await logAudit({
    userId: user.id,
    action: "event.delete",
    entity: "Event",
    entityId: eventId,
    previousValue: { name: event.name, status: event.status },
  });
  broadcast(["events"]);
  revalidatePath("/admin/events");
  redirect("/admin/events?deleted=1");
}

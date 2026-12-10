"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { broadcast } from "@/lib/realtime";
import { registrationState } from "@/lib/utils";

export type RegistrationState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const individualSchema = z.object({
  eventId: z.string().min(1),
  studentId: z.string().trim().min(1, "Student ID is required"),
  email: z.string().trim().email("Enter a valid email address"),
});

const teamSchema = z.object({
  eventId: z.string().min(1),
  teamName: z.string().trim().min(2, "Team name must be at least 2 characters").max(60),
  captainStudentId: z.string().trim().min(1, "Captain student ID is required"),
  captainEmail: z.string().trim().email("Enter a valid captain email"),
  memberIds: z.string().trim().min(1, "Add at least one roster member"),
});

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    result[String(issue.path[0])] = issue.message;
  }
  return result;
}

function normalizeStudentId(value: string) {
  return value.replace(/\s+/g, "").toUpperCase();
}

function parseRoster(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\n,;]+/)
        .map(normalizeStudentId)
        .filter(Boolean)
    )
  );
}

async function loadPublicEvent(eventId: string) {
  return prisma.event.findUnique({
    where: { id: eventId },
    include: {
      venue: { select: { name: true } },
      _count: { select: { teams: true, registrations: true } },
    },
  });
}

function assertRegistrationWindow(event: {
  status: string;
  registrationOpen: Date;
  registrationClose: Date;
  participantType: string;
}): string | null {
  const state = registrationState(event);
  if (!state.open) {
    return `Registration is not open. ${state.label}.`;
  }
  if (event.participantType !== "INDIVIDUAL" && event.participantType !== "TEAM") {
    return "This event has an invalid participant format. Contact the tournament desk.";
  }
  return null;
}

async function notifyOrganizers(
  tx: Prisma.TransactionClient,
  title: string,
  message: string,
  link: string
) {
  const staff = await tx.user.findMany({
    where: { role: { in: ["SUPER_ADMIN", "ORGANIZER"] }, active: true },
    select: { id: true },
  });
  if (staff.length === 0) return;
  await tx.notification.createMany({
    data: staff.map((member) => ({
      userId: member.id,
      title,
      message,
      link,
    })),
  });
}

export async function registerIndividualAction(
  _prev: RegistrationState,
  formData: FormData
): Promise<RegistrationState> {
  const parsed = individualSchema.safeParse({
    eventId: formData.get("eventId"),
    studentId: formData.get("studentId"),
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error) };
  }

  const event = await loadPublicEvent(parsed.data.eventId);
  if (!event) return { error: "This event could not be found." };
  if (event.participantType !== "INDIVIDUAL") {
    return { error: "This is a team event. Register with your squad instead." };
  }
  const windowError = assertRegistrationWindow(event);
  if (windowError) return { error: windowError };

  if (event.maxCapacity && event._count.registrations >= event.maxCapacity) {
    return {
      error: "This event is at full capacity. Registration is closed for new entries.",
    };
  }

  const studentId = normalizeStudentId(parsed.data.studentId);
  const student = await prisma.student.findFirst({
    where: {
      OR: [{ studentId }, { studentId: parsed.data.studentId.trim() }],
    },
  });

  if (
    !student ||
    !student.active ||
    student.eligibility !== "ELIGIBLE" ||
    student.email.toLowerCase() !== parsed.data.email.toLowerCase()
  ) {
    return {
      error:
        "We could not verify an eligible student with that ID and email. Check your details or contact the tournament desk.",
    };
  }

  const existing = await prisma.registration.findUnique({
    where: { eventId_studentId: { eventId: event.id, studentId: student.id } },
  });
  if (existing) {
    return {
      error:
        existing.status === "WITHDRAWN" || existing.status === "REJECTED"
          ? "A previous registration exists for this event. Contact the organizer to re-enter."
          : "You are already registered for this event.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.registration.create({
        data: {
          eventId: event.id,
          studentId: student.id,
          status: "CONFIRMED",
        },
      });
      await tx.auditLog.create({
        data: {
          action: "registration.create",
          entity: "Registration",
          entityId: event.id,
          newValue: JSON.stringify({
            event: event.name,
            student: student.studentId,
            mode: "public-individual",
          }),
        },
      });
      await notifyOrganizers(
        tx,
        "New individual registration",
        `${student.fullName} (${student.studentId}) registered for ${event.name}.`,
        `/admin/events/${event.id}`
      );
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "You are already registered for this event." };
    }
    console.error("registerIndividualAction", error);
    return { error: "Registration could not be completed. Please try again." };
  }

  revalidatePath(`/events/${event.slug}`);
  revalidatePath("/events");
  revalidatePath("/");
  broadcast(["registrations", "events"]);

  return {
    ok: true,
    message: `You're in. ${student.fullName} is registered for ${event.name}. Your event pass and schedule will appear here.`,
  };
}

export async function registerTeamAction(
  _prev: RegistrationState,
  formData: FormData
): Promise<RegistrationState> {
  const parsed = teamSchema.safeParse({
    eventId: formData.get("eventId"),
    teamName: formData.get("teamName"),
    captainStudentId: formData.get("captainStudentId"),
    captainEmail: formData.get("captainEmail"),
    memberIds: formData.get("memberIds"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error) };
  }

  const event = await loadPublicEvent(parsed.data.eventId);
  if (!event) return { error: "This event could not be found." };
  if (event.participantType !== "TEAM") {
    return { error: "This is an individual event. Register as a player instead." };
  }
  const windowError = assertRegistrationWindow(event);
  if (windowError) return { error: windowError };

  if (event.maxCapacity && event._count.teams >= event.maxCapacity) {
    return {
      error: "The team draw is full. Registration is closed for new squads.",
    };
  }

  const captainId = normalizeStudentId(parsed.data.captainStudentId);
  const rosterIds = parseRoster(`${parsed.data.memberIds},${captainId}`);

  if (event.teamMinSize && rosterIds.length < event.teamMinSize) {
    return {
      error: `${event.name} requires at least ${event.teamMinSize} players. Your roster has ${rosterIds.length}.`,
    };
  }
  if (event.teamMaxSize && rosterIds.length > event.teamMaxSize) {
    return {
      error: `${event.name} allows at most ${event.teamMaxSize} players. Your roster has ${rosterIds.length}.`,
    };
  }

  const students = await prisma.student.findMany({
    where: { studentId: { in: rosterIds } },
  });
  const byStudentId = new Map(students.map((student) => [student.studentId, student]));

  const missing = rosterIds.filter((id) => !byStudentId.has(id));
  if (missing.length) {
    return {
      error: `These student IDs could not be found: ${missing.join(", ")}. Check every ID and try again.`,
    };
  }

  const ineligible = rosterIds.filter((id) => {
    const student = byStudentId.get(id);
    return !student || !student.active || student.eligibility !== "ELIGIBLE";
  });
  if (ineligible.length) {
    return {
      error: `These athletes are not eligible for competition: ${ineligible.join(", ")}.`,
    };
  }

  const captain = byStudentId.get(captainId);
  if (!captain || captain.email.toLowerCase() !== parsed.data.captainEmail.toLowerCase()) {
    return {
      error:
        "The captain's student ID and email do not match. Use the captain's registered college email.",
    };
  }

  const rosterStudentIds = rosterIds
    .map((id) => byStudentId.get(id)?.id)
    .filter((id): id is string => Boolean(id));

  const [existingRosters, existingIndividuals, duplicateName] = await Promise.all([
    prisma.teamMember.findMany({
      where: {
        studentId: { in: rosterStudentIds },
        team: {
          eventId: event.id,
          status: { in: ["REGISTERED", "CONFIRMED"] },
        },
      },
      include: {
        student: { select: { studentId: true, fullName: true } },
        team: { select: { name: true } },
      },
    }),
    prisma.registration.findMany({
      where: {
        eventId: event.id,
        studentId: { in: rosterStudentIds },
        status: { in: ["CONFIRMED", "PENDING"] },
      },
      include: { student: { select: { studentId: true, fullName: true } } },
    }),
    prisma.team.findFirst({
      where: { eventId: event.id, name: { equals: parsed.data.teamName } },
      select: { id: true },
    }),
  ]);

  if (duplicateName) {
    return { error: "That team name is already taken in this event. Choose another." };
  }

  if (existingRosters.length || existingIndividuals.length) {
    const conflicts = new Set<string>();
    for (const row of existingRosters) {
      conflicts.add(`${row.student.fullName} is already on ${row.team.name}`);
    }
    for (const row of existingIndividuals) {
      if (row.student) {
        conflicts.add(`${row.student.fullName} is already registered individually`);
      }
    }
    return {
      error: `Roster conflict: ${Array.from(conflicts).join("; ")}. A player can only represent one team in an event.`,
    };
  }

  try {
    const team = await prisma.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: {
          name: parsed.data.teamName,
          eventId: event.id,
          captainId: captain.id,
          status: "CONFIRMED",
          members: {
            create: rosterIds.map((studentId) => {
              const student = byStudentId.get(studentId)!;
              return {
                studentId: student.id,
                role: student.id === captain.id ? "CAPTAIN" : "MEMBER",
              };
            }),
          },
        },
      });

      await tx.registration.create({
        data: {
          eventId: event.id,
          teamId: created.id,
          status: "CONFIRMED",
        },
      });

      await tx.auditLog.create({
        data: {
          action: "registration.team.create",
          entity: "Team",
          entityId: created.id,
          newValue: JSON.stringify({
            event: event.name,
            team: created.name,
            rosterSize: rosterIds.length,
            mode: "public-team",
          }),
        },
      });

      await notifyOrganizers(
        tx,
        "New team registration",
        `${created.name} entered ${event.name} with ${rosterIds.length} players.`,
        `/admin/teams/${created.id}`
      );

      return created;
    });

    revalidatePath(`/events/${event.slug}`);
    revalidatePath("/events");
    revalidatePath("/");
    broadcast(["registrations", "events", "matches"]);

    return {
      ok: true,
      message: `${team.name} is officially entered in ${event.name}. Roster of ${rosterIds.length} submitted. Keep every player's schedule clear — the fixture desk checks all members.`,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return {
          error:
            "That team name or one of the roster players is already registered for this event.",
        };
      }
    }
    console.error("registerTeamAction", error);
    return { error: "Team registration could not be completed. Please try again." };
  }
}

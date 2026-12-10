"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { logAudit, notifyUser } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  canManageEvent,
  requireEventAccess,
  requirePermission,
} from "@/lib/permissions";
import { broadcast } from "@/lib/realtime";

export type RegistrationActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
};

const REGISTRATION_STATUSES = ["PENDING", "CONFIRMED", "REJECTED", "WITHDRAWN"];

function revalidateRegistrationSurfaces(eventId?: string) {
  revalidatePath("/admin/registrations");
  revalidatePath("/admin/teams");
  revalidatePath("/admin/students");
  revalidatePath("/admin");
  if (eventId) {
    revalidatePath(`/admin/events/${eventId}`);
    revalidatePath("/events");
  }
}

async function applyRegistrationStatus(
  registrationId: string,
  status: string,
  user: SessionUser
): Promise<{ error?: string }> {
  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          participantType: true,
          maxCapacity: true,
          teamMinSize: true,
          teamMaxSize: true,
          status: true,
        },
      },
      student: {
        select: { id: true, fullName: true, active: true, eligibility: true },
      },
      team: {
        select: {
          id: true,
          name: true,
          status: true,
          _count: { select: { members: true } },
        },
      },
    },
  });
  if (!registration) return { error: "Registration not found." };
  if (!(await canManageEvent(user, registration.eventId))) {
    return { error: "You are not assigned to this event." };
  }

  if (status === "CONFIRMED") {
    if (registration.event.status === "COMPLETED" || registration.event.status === "ARCHIVED") {
      return { error: "This event is closed and can no longer accept entries." };
    }
    if (registration.student) {
      if (!registration.student.active) {
        return { error: `${registration.student.fullName} is inactive and cannot be confirmed.` };
      }
      if (registration.student.eligibility !== "ELIGIBLE") {
        return {
          error: `${registration.student.fullName} is not eligible. Update the student record first.`,
        };
      }
    }
    if (registration.team) {
      if (registration.team.status === "DISQUALIFIED") {
        return { error: "A disqualified team cannot be confirmed." };
      }
      const roster = registration.team._count.members;
      if (registration.event.teamMinSize && roster < registration.event.teamMinSize) {
        return {
          error: `${registration.team.name} has ${roster} players; this event needs at least ${registration.event.teamMinSize}.`,
        };
      }
      if (registration.event.teamMaxSize && roster > registration.event.teamMaxSize) {
        return {
          error: `${registration.team.name} has ${roster} players; the maximum roster is ${registration.event.teamMaxSize}.`,
        };
      }
    }
    if (registration.event.maxCapacity) {
      const confirmed = await prisma.registration.count({
        where: {
          eventId: registration.eventId,
          status: "CONFIRMED",
          id: { not: registration.id },
        },
      });
      if (confirmed >= registration.event.maxCapacity) {
        return {
          error: `This event is full (${registration.event.maxCapacity} confirmed entries).`,
        };
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.registration.update({
      where: { id: registration.id },
      data: { status },
    });

    if (registration.teamId) {
      const teamStatus =
        status === "CONFIRMED"
          ? "CONFIRMED"
          : status === "WITHDRAWN"
            ? "WITHDRAWN"
            : status === "REJECTED"
              ? "DISQUALIFIED"
              : "REGISTERED";
      await tx.team.update({
        where: { id: registration.teamId },
        data: { status: teamStatus },
      });
    }
  });

  return {};
}

export async function setRegistrationStatusAction(formData: FormData) {
  const user = await requirePermission("registrations.manage");
  const registrationId = String(formData.get("registrationId") ?? "");
  const status = String(formData.get("status") ?? "");
  const eventId = String(formData.get("eventId") ?? "");
  if (!REGISTRATION_STATUSES.includes(status)) {
    redirect(`/admin/registrations?error=Invalid%20registration%20status`);
  }

  const result = await applyRegistrationStatus(registrationId, status, user);
  if (result.error) {
    redirect(
      `/admin/registrations?event=${eventId}&error=${encodeURIComponent(result.error)}`
    );
  }

  await logAudit({
    userId: user.id,
    action: `registration.${status.toLowerCase()}`,
    entity: "Registration",
    entityId: registrationId,
    newValue: { status },
  });
  broadcast(["registrations", "events"]);
  revalidateRegistrationSurfaces(eventId);
  redirect(
    `/admin/registrations?event=${eventId}&status=${status}&updated=${registrationId}`
  );
}

export async function bulkConfirmPendingAction(formData: FormData) {
  const user = await requirePermission("registrations.manage");
  const eventId = String(formData.get("eventId") ?? "");
  if (!eventId) redirect("/admin/registrations?error=Choose%20an%20event%20first");
  await requireEventAccess(eventId);

  const pending = await prisma.registration.findMany({
    where: { eventId, status: "PENDING" },
    select: { id: true, student: { select: { fullName: true } } },
  });

  let confirmed = 0;
  const failures: string[] = [];
  for (const registration of pending) {
    const result = await applyRegistrationStatus(registration.id, "CONFIRMED", user);
    if (result.error) {
      failures.push(`${registration.student?.fullName ?? "Entry"}: ${result.error}`);
    } else {
      confirmed += 1;
    }
  }

  await logAudit({
    userId: user.id,
    action: "registration.bulk_confirm",
    entity: "Event",
    entityId: eventId,
    newValue: { confirmed, skipped: failures.length },
  });
  broadcast(["registrations", "events"]);
  revalidateRegistrationSurfaces(eventId);
  redirect(
    `/admin/registrations?event=${eventId}&confirmed=${confirmed}${
      failures.length ? `&skipped=${failures.length}` : ""
    }`
  );
}

const manualSchema = z.object({
  eventId: z.string().trim().min(1, "Choose an event"),
  studentId: z.string().trim().optional(),
  teamId: z.string().trim().optional(),
  seed: z.coerce.number().int().min(1).max(512).optional(),
});

export async function createRegistrationAction(
  _prev: RegistrationActionState,
  formData: FormData
): Promise<RegistrationActionState> {
  const parsed = manualSchema.safeParse({
    eventId: formData.get("eventId"),
    studentId: formData.get("studentId") || undefined,
    teamId: formData.get("teamId") || undefined,
    seed: formData.get("seed") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { fieldErrors, error: "Check the highlighted fields." };
  }

  const { user } = await requireEventAccess(parsed.data.eventId);
  const event = await prisma.event.findUnique({
    where: { id: parsed.data.eventId },
    select: {
      id: true,
      name: true,
      participantType: true,
      maxCapacity: true,
      status: true,
    },
  });
  if (!event) return { error: "Event not found." };
  if (["COMPLETED", "ARCHIVED", "CANCELLED"].includes(event.status)) {
    return { error: "This event is closed and cannot accept new entries." };
  }

  const isTeam = event.participantType === "TEAM";
  if (isTeam) {
    if (!parsed.data.teamId) return { fieldErrors: { teamId: "Choose a team" } };
    const team = await prisma.team.findUnique({
      where: { id: parsed.data.teamId },
      include: {
        event: { select: { id: true } },
        registrations: { select: { id: true } },
        _count: { select: { members: true } },
      },
    });
    if (!team) return { fieldErrors: { teamId: "Team not found" } };
    if (team.eventId !== event.id) {
      return { fieldErrors: { teamId: "That team belongs to a different event" } };
    }
    if (team.registrations.length > 0) {
      return { error: `${team.name} already has a registration for this event.` };
    }
    if (team._count.members === 0) {
      return { error: "That team has no players. Build the roster first." };
    }
  } else {
    if (!parsed.data.studentId) {
      return { fieldErrors: { studentId: "Choose a student" } };
    }
    const student = await prisma.student.findUnique({
      where: { id: parsed.data.studentId },
      select: { id: true, fullName: true, active: true, eligibility: true },
    });
    if (!student) return { fieldErrors: { studentId: "Student not found" } };
    if (!student.active || student.eligibility !== "ELIGIBLE") {
      return { error: `${student.fullName} is not eligible to compete.` };
    }
    const existing = await prisma.registration.findFirst({
      where: { eventId: event.id, studentId: student.id },
      select: { id: true },
    });
    if (existing) return { error: `${student.fullName} is already registered.` };
  }

  if (event.maxCapacity) {
    const count = await prisma.registration.count({
      where: { eventId: event.id, status: { in: ["CONFIRMED", "PENDING"] } },
    });
    if (count >= event.maxCapacity) {
      return { error: `This event is full (${event.maxCapacity} entries).` };
    }
  }

  try {
    const registration = await prisma.registration.create({
      data: {
        eventId: event.id,
        studentId: isTeam ? null : parsed.data.studentId,
        teamId: isTeam ? parsed.data.teamId : null,
        seed: parsed.data.seed ?? null,
        status: "CONFIRMED",
      },
    });

    if (isTeam && parsed.data.teamId) {
      await prisma.team.update({
        where: { id: parsed.data.teamId },
        data: { status: "CONFIRMED" },
      });
    }

    await logAudit({
      userId: user.id,
      action: "registration.create",
      entity: "Registration",
      entityId: registration.id,
      newValue: {
        eventId: event.id,
        studentId: registration.studentId,
        teamId: registration.teamId,
        status: registration.status,
      },
    });

    if (registration.studentId) {
      await notifyUser({
        userId: user.id,
        title: "Manual entry confirmed",
        message: `An entry was added to ${event.name}.`,
        link: `/admin/registrations?event=${event.id}`,
      });
    }

    broadcast(["registrations", "events"]);
    revalidateRegistrationSurfaces(event.id);
    return { ok: true, message: "Registration added and confirmed." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "That entry already exists for this event." };
    }
    console.error("createRegistrationAction", error);
    return { error: "The registration could not be created. Please try again." };
  }
}

export async function setRegistrationSeedAction(formData: FormData) {
  const user = await requirePermission("registrations.manage");
  const registrationId = String(formData.get("registrationId") ?? "");
  const raw = String(formData.get("seed") ?? "").trim();
  const seed = raw ? Number(raw) : null;
  if (seed !== null && (!Number.isInteger(seed) || seed < 1 || seed > 512)) {
    redirect("/admin/registrations?error=Seed%20must%20be%20between%201%20and%20512");
  }

  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: { id: true, eventId: true, seed: true },
  });
  if (!registration) redirect("/admin/registrations?error=Registration%20not%20found");
  await requireEventAccess(registration.eventId);

  await prisma.registration.update({
    where: { id: registrationId },
    data: { seed },
  });
  await logAudit({
    userId: user.id,
    action: "registration.seed",
    entity: "Registration",
    entityId: registrationId,
    previousValue: { seed: registration.seed },
    newValue: { seed },
  });
  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/events/${registration.eventId}`);
  redirect(`/admin/registrations?event=${registration.eventId}&seeded=1`);
}

export async function deleteRegistrationAction(formData: FormData) {
  const user = await requirePermission("registrations.manage");
  const registrationId = String(formData.get("registrationId") ?? "");
  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    include: {
      event: { select: { id: true, name: true } },
      student: { select: { id: true, fullName: true } },
      team: { select: { id: true, name: true } },
    },
  });
  if (!registration) redirect("/admin/registrations?error=Registration%20not%20found");
  await requireEventAccess(registration.eventId);

  if (registration.teamId) {
    redirect(
      `/admin/registrations?event=${registration.eventId}&error=${encodeURIComponent(
        "Team entries cannot be deleted from here. Use the team workspace to withdraw the squad."
      )}`
    );
  }

  if (registration.studentId) {
    const used = await prisma.matchParticipant.count({
      where: {
        studentId: registration.studentId,
        match: { eventId: registration.eventId },
      },
    });
    if (used > 0) {
      redirect(
        `/admin/registrations?event=${registration.eventId}&error=${encodeURIComponent(
          "This athlete already appears in the draw. Withdraw the entry instead of deleting it."
        )}`
      );
    }
  }

  await prisma.registration.delete({ where: { id: registrationId } });
  await logAudit({
    userId: user.id,
    action: "registration.delete",
    entity: "Registration",
    entityId: registrationId,
    previousValue: {
      eventId: registration.eventId,
      studentId: registration.studentId,
      status: registration.status,
    },
  });
  broadcast(["registrations", "events"]);
  revalidateRegistrationSurfaces(registration.eventId);
  redirect(`/admin/registrations?event=${registration.eventId}&deleted=1`);
}

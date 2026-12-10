"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { broadcast } from "@/lib/realtime";

export type TeamActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
};

const TEAM_STATUSES = ["REGISTERED", "CONFIRMED", "WITHDRAWN", "DISQUALIFIED"];

const teamSchema = z.object({
  name: z.string().trim().min(2, "Team name is required").max(60),
  eventId: z.string().trim().min(1, "Choose an event"),
  captainId: z.string().trim().optional(),
  status: z.enum(["REGISTERED", "CONFIRMED", "WITHDRAWN", "DISQUALIFIED"]),
});

function flatten(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

function memberIdsFrom(formData: FormData): string[] {
  return Array.from(
    new Set(
      formData
        .getAll("memberIds")
        .map((value) => String(value))
        .filter(Boolean)
    )
  );
}

async function validateRoster({
  eventId,
  memberIds,
  captainId,
  excludeTeamId,
}: {
  eventId: string;
  memberIds: string[];
  captainId?: string;
  excludeTeamId?: string;
}): Promise<{ error?: string; members?: string[] }> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      name: true,
      participantType: true,
      teamMinSize: true,
      teamMaxSize: true,
      maxCapacity: true,
    },
  });
  if (!event) return { error: "Event not found." };
  if (event.participantType !== "TEAM") {
    return { error: "This event does not accept team entries." };
  }

  const members = Array.from(
    new Set([...memberIds, ...(captainId ? [captainId] : [])])
  );
  if (members.length === 0) {
    return { error: "Select at least one player for the roster." };
  }
  if (event.teamMinSize && members.length < event.teamMinSize) {
    return {
      error: `This event requires a minimum roster of ${event.teamMinSize} players.`,
    };
  }
  if (event.teamMaxSize && members.length > event.teamMaxSize) {
    return {
      error: `This event allows a maximum roster of ${event.teamMaxSize} players.`,
    };
  }

  const students = await prisma.student.findMany({
    where: { id: { in: members } },
    select: { id: true, fullName: true, active: true, eligibility: true },
  });
  if (students.length !== members.length) {
    return { error: "One or more selected students no longer exist." };
  }
  const blocked = students.filter(
    (student) => !student.active || student.eligibility !== "ELIGIBLE"
  );
  if (blocked.length > 0) {
    return {
      error: `${blocked
        .map((student) => student.fullName)
        .join(", ")} ${blocked.length === 1 ? "is" : "are"} not eligible for competition.`,
    };
  }

  const duplicateMemberships = await prisma.teamMember.findMany({
    where: {
      studentId: { in: members },
      team: {
        eventId,
        ...(excludeTeamId ? { id: { not: excludeTeamId } } : {}),
      },
    },
    include: {
      student: { select: { fullName: true } },
      team: { select: { name: true } },
    },
  });
  if (duplicateMemberships.length > 0) {
    const detail = duplicateMemberships
      .map(
        (membership) =>
          `${membership.student.fullName} is already on ${membership.team.name}`
      )
      .join("; ");
    return { error: `${detail}. A student can only represent one team per event.` };
  }

  return { members };
}

async function assertCapacity(eventId: string, excludeTeamId?: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { maxCapacity: true },
  });
  if (!event?.maxCapacity) return null;
  const confirmed = await prisma.team.count({
    where: {
      eventId,
      status: { in: ["CONFIRMED", "REGISTERED"] },
      ...(excludeTeamId ? { id: { not: excludeTeamId } } : {}),
    },
  });
  if (confirmed >= event.maxCapacity) {
    return `This event has reached its capacity of ${event.maxCapacity} teams.`;
  }
  return null;
}

function readTeamForm(formData: FormData) {
  return teamSchema.safeParse({
    name: formData.get("name"),
    eventId: formData.get("eventId"),
    captainId: formData.get("captainId") || undefined,
    status: formData.get("status") || "CONFIRMED",
  });
}

export async function createTeamAction(
  _prev: TeamActionState,
  formData: FormData
): Promise<TeamActionState> {
  const user = await requirePermission("teams.manage");
  const parsed = readTeamForm(formData);
  if (!parsed.success) {
    return { fieldErrors: flatten(parsed.error), error: "Check the highlighted fields." };
  }

  const memberIds = memberIdsFrom(formData);
  const roster = await validateRoster({
    eventId: parsed.data.eventId,
    memberIds,
    captainId: parsed.data.captainId,
  });
  if (roster.error) return { error: roster.error };

  if (parsed.data.status === "CONFIRMED" || parsed.data.status === "REGISTERED") {
    const capacityError = await assertCapacity(parsed.data.eventId);
    if (capacityError) return { error: capacityError };
  }

  let createdTeamId = "";
  try {
    const team = await prisma.team.create({
      data: {
        eventId: parsed.data.eventId,
        name: parsed.data.name,
        captainId: parsed.data.captainId ?? null,
        status: parsed.data.status,
        members: {
          create: (roster.members ?? []).map((studentId) => ({
            studentId,
            role: studentId === parsed.data.captainId ? "CAPTAIN" : "MEMBER",
          })),
        },
      },
    });
    createdTeamId = team.id;

    if (parsed.data.status === "CONFIRMED" || parsed.data.status === "REGISTERED") {
      await prisma.registration.create({
        data: {
          eventId: parsed.data.eventId,
          teamId: team.id,
          status: parsed.data.status === "CONFIRMED" ? "CONFIRMED" : "PENDING",
        },
      });
    }

    await logAudit({
      userId: user.id,
      action: "team.create",
      entity: "Team",
      entityId: team.id,
      newValue: {
        name: team.name,
        eventId: team.eventId,
        members: roster.members?.length ?? 0,
        status: team.status,
      },
    });
    broadcast(["registrations", "events"]);
    revalidatePath("/admin/teams");
    revalidatePath(`/admin/events/${parsed.data.eventId}`);
    revalidatePath("/admin/registrations");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "A team with that name already exists in this event." };
    }
    console.error("createTeamAction", error);
    return { error: "The team could not be created. Please try again." };
  }

  redirect(`/admin/teams/${createdTeamId}?created=1`);
}

export async function updateTeamAction(
  _prev: TeamActionState,
  formData: FormData
): Promise<TeamActionState> {
  const user = await requirePermission("teams.manage");
  const teamId = String(formData.get("teamId") ?? "");
  const parsed = readTeamForm(formData);
  if (!parsed.success) {
    return { fieldErrors: flatten(parsed.error), error: "Check the highlighted fields." };
  }

  const previous = await prisma.team.findUnique({
    where: { id: teamId },
    include: { members: true, registrations: true },
  });
  if (!previous) return { error: "Team not found." };

  const memberIds = memberIdsFrom(formData);
  const roster = await validateRoster({
    eventId: previous.eventId,
    memberIds,
    captainId: parsed.data.captainId,
    excludeTeamId: teamId,
  });
  if (roster.error) return { error: roster.error };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.teamMember.deleteMany({ where: { teamId } });
      await tx.team.update({
        where: { id: teamId },
        data: {
          name: parsed.data.name,
          captainId: parsed.data.captainId ?? null,
          status: parsed.data.status,
          members: {
            create: (roster.members ?? []).map((studentId) => ({
              studentId,
              role: studentId === parsed.data.captainId ? "CAPTAIN" : "MEMBER",
            })),
          },
        },
      });

      const nextRegistrationStatus =
        parsed.data.status === "CONFIRMED"
          ? "CONFIRMED"
          : parsed.data.status === "WITHDRAWN"
            ? "WITHDRAWN"
            : parsed.data.status === "DISQUALIFIED"
              ? "REJECTED"
              : "PENDING";

      if (previous.registrations[0]) {
        await tx.registration.update({
          where: { id: previous.registrations[0].id },
          data: { status: nextRegistrationStatus },
        });
      } else if (parsed.data.status !== "WITHDRAWN" && parsed.data.status !== "DISQUALIFIED") {
        await tx.registration.create({
          data: {
            eventId: previous.eventId,
            teamId,
            status: nextRegistrationStatus,
          },
        });
      }
    });

    await logAudit({
      userId: user.id,
      action: "team.update",
      entity: "Team",
      entityId: teamId,
      previousValue: {
        name: previous.name,
        status: previous.status,
        members: previous.members.length,
      },
      newValue: {
        name: parsed.data.name,
        status: parsed.data.status,
        members: roster.members?.length ?? 0,
      },
    });
    broadcast(["registrations", "events"]);
    revalidatePath("/admin/teams");
    revalidatePath(`/admin/teams/${teamId}`);
    revalidatePath(`/admin/events/${previous.eventId}`);
    revalidatePath("/admin/registrations");
    return { ok: true, message: "Team roster saved." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "A team with that name already exists in this event." };
    }
    console.error("updateTeamAction", error);
    return { error: "The team could not be saved. Please try again." };
  }
}

export async function setTeamStatusAction(formData: FormData) {
  const user = await requirePermission("teams.manage");
  const teamId = String(formData.get("teamId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!TEAM_STATUSES.includes(status)) {
    redirect(`/admin/teams/${teamId}?error=Invalid%20team%20status`);
  }

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { registrations: true },
  });
  if (!team) redirect("/admin/teams?error=Team%20not%20found");

  const registrationStatus =
    status === "CONFIRMED"
      ? "CONFIRMED"
      : status === "WITHDRAWN"
        ? "WITHDRAWN"
        : status === "DISQUALIFIED"
          ? "REJECTED"
          : "PENDING";

  await prisma.$transaction(async (tx) => {
    await tx.team.update({ where: { id: teamId }, data: { status } });
    if (team.registrations[0]) {
      await tx.registration.update({
        where: { id: team.registrations[0].id },
        data: { status: registrationStatus },
      });
    } else if (status === "CONFIRMED" || status === "REGISTERED") {
      await tx.registration.create({
        data: {
          eventId: team.eventId,
          teamId,
          status: registrationStatus,
        },
      });
    }
  });

  await logAudit({
    userId: user.id,
    action: "team.status",
    entity: "Team",
    entityId: teamId,
    previousValue: { status: team.status },
    newValue: { status },
  });
  broadcast(["registrations", "events"]);
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/teams/${teamId}`);
  revalidatePath(`/admin/events/${team.eventId}`);
  redirect(`/admin/teams/${teamId}?status=${status}`);
}

export async function deleteTeamAction(formData: FormData) {
  const user = await requirePermission("teams.manage");
  const teamId = String(formData.get("teamId") ?? "");
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { _count: { select: { matchSides: true } } },
  });
  if (!team) redirect("/admin/teams?error=Team%20not%20found");

  if (team._count.matchSides > 0) {
    redirect(
      `/admin/teams/${teamId}?error=${encodeURIComponent(
        "This team already appears in the draw and cannot be deleted. Withdraw or disqualify it instead."
      )}`
    );
  }

  await prisma.team.delete({ where: { id: teamId } });
  await logAudit({
    userId: user.id,
    action: "team.delete",
    entity: "Team",
    entityId: teamId,
    previousValue: { name: team.name, eventId: team.eventId, status: team.status },
  });
  broadcast(["registrations", "events"]);
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/events/${team.eventId}`);
  redirect("/admin/teams?deleted=1");
}

export async function addTeamMemberAction(formData: FormData) {
  const user = await requirePermission("teams.manage");
  const teamId = String(formData.get("teamId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  if (!studentId) redirect(`/admin/teams/${teamId}?error=Choose%20a%20student`);

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { event: { select: { id: true, name: true } }, members: true },
  });
  if (!team) redirect("/admin/teams?error=Team%20not%20found");

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, fullName: true, eligibility: true, active: true },
  });
  if (!student) redirect(`/admin/teams/${teamId}?error=Student%20not%20found`);
  if (!student.active || student.eligibility !== "ELIGIBLE") {
    redirect(`/admin/teams/${teamId}?error=Student%20is%20not%20eligible`);
  }
  const other = await prisma.teamMember.findFirst({
    where: {
      studentId,
      team: { eventId: team.eventId, id: { not: teamId } },
    },
    include: { team: { select: { name: true } } },
  });
  if (other) {
    redirect(
      `/admin/teams/${teamId}?error=${encodeURIComponent(
        `${student.fullName} is already registered with ${other.team.name}.`
      )}`
    );
  }

  const exists = team.members.some((member) => member.studentId === studentId);
  if (exists) redirect(`/admin/teams/${teamId}?error=Student%20is%20already%20on%20the%20roster`);

  await prisma.teamMember.create({
    data: { teamId, studentId, role: "MEMBER" },
  });
  await logAudit({
    userId: user.id,
    action: "team.member.add",
    entity: "Team",
    entityId: teamId,
    newValue: { studentId, fullName: student.fullName },
  });
  revalidatePath(`/admin/teams/${teamId}`);
  redirect(`/admin/teams/${teamId}?added=1`);
}

export async function removeTeamMemberAction(formData: FormData) {
  const user = await requirePermission("teams.manage");
  const teamId = String(formData.get("teamId") ?? "");
  const memberId = String(formData.get("memberId") ?? "");
  const member = await prisma.teamMember.findUnique({
    where: { id: memberId },
    include: {
      student: { select: { fullName: true } },
      team: { select: { eventId: true, captainId: true } },
    },
  });
  if (!member || member.teamId !== teamId) {
    redirect(`/admin/teams/${teamId}?error=Team%20member%20not%20found`);
  }
  if (member.team.captainId === member.studentId) {
    redirect(
      `/admin/teams/${teamId}?error=${encodeURIComponent(
        "Change the team captain before removing them from the roster."
      )}`
    );
  }

  await prisma.teamMember.delete({ where: { id: memberId } });
  await logAudit({
    userId: user.id,
    action: "team.member.remove",
    entity: "Team",
    entityId: teamId,
    previousValue: { studentId: member.studentId, fullName: member.student.fullName },
  });
  revalidatePath(`/admin/teams/${teamId}`);
  redirect(`/admin/teams/${teamId}?removed=1`);
}

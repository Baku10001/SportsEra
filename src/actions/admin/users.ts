"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

const roleSchema = z.enum([
  ROLES.SUPER_ADMIN,
  ROLES.ORGANIZER,
  ROLES.COORDINATOR,
  ROLES.SCOREKEEPER,
]);

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(120),
  role: roleSchema,
});

const updateUserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: roleSchema,
});

const passwordSchema = z
  .object({
    userId: z.string().min(1),
    password: z.string().min(8, "Password must be at least 8 characters").max(120),
    confirmPassword: z.string().min(8),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function fail(message: string): never {
  redirect(`/admin/users?error=${encodeURIComponent(message)}`);
}

async function otherActiveSuperAdmins(userId: string): Promise<number> {
  return prisma.user.count({
    where: {
      id: { not: userId },
      role: ROLES.SUPER_ADMIN,
      active: true,
    },
  });
}

export async function createUserAction(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const parsed = createUserSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: String(formData.get("role") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check the staff details.");
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existing) {
    fail("A staff account with that email already exists.");
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const created = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: parsed.data.role,
    },
  });

  await logAudit({
    userId: actor.id,
    action: "users.create",
    entity: "User",
    entityId: created.id,
    newValue: {
      name: created.name,
      email: created.email,
      role: created.role,
    },
  });
  revalidatePath("/admin/users");
  redirect(
    `/admin/users?created=${encodeURIComponent(
      `${created.name} added as ${created.role.toLowerCase().replaceAll("_", " ")}.`
    )}`
  );
}

export async function updateUserAction(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const parsed = updateUserSchema.safeParse({
    userId: String(formData.get("userId") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    role: String(formData.get("role") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check the staff details.");
  }

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
  });
  if (!target) fail("Staff account not found.");

  if (target.id === actor.id && parsed.data.role !== target.role) {
    fail("You cannot change your own role.");
  }
  if (
    target.role === ROLES.SUPER_ADMIN &&
    parsed.data.role !== ROLES.SUPER_ADMIN &&
    (await otherActiveSuperAdmins(target.id)) === 0
  ) {
    fail("At least one active Super Admin must remain.");
  }

  const emailOwner = await prisma.user.findFirst({
    where: { email: parsed.data.email, id: { not: target.id } },
    select: { id: true },
  });
  if (emailOwner) fail("That email is already used by another account.");

  await prisma.user.update({
    where: { id: target.id },
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
    },
  });

  await logAudit({
    userId: actor.id,
    action: "users.update",
    entity: "User",
    entityId: target.id,
    previousValue: {
      name: target.name,
      email: target.email,
      role: target.role,
    },
    newValue: {
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
    },
  });
  revalidatePath("/admin/users");
  redirect(`/admin/users?updated=${encodeURIComponent(parsed.data.name)}`);
}

export async function toggleUserActiveAction(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const userId = String(formData.get("userId") ?? "");
  const nextActive = String(formData.get("active") ?? "") === "true";

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) fail("Staff account not found.");
  if (target.id === actor.id && !nextActive) {
    fail("You cannot deactivate your own account.");
  }
  if (
    target.role === ROLES.SUPER_ADMIN &&
    target.active &&
    !nextActive &&
    (await otherActiveSuperAdmins(target.id)) === 0
  ) {
    fail("At least one active Super Admin must remain.");
  }

  await prisma.user.update({
    where: { id: target.id },
    data: { active: nextActive },
  });

  await logAudit({
    userId: actor.id,
    action: nextActive ? "users.activate" : "users.deactivate",
    entity: "User",
    entityId: target.id,
    previousValue: { active: target.active },
    newValue: { active: nextActive },
  });
  revalidatePath("/admin/users");
  redirect(
    `/admin/users?updated=${encodeURIComponent(
      `${target.name} ${nextActive ? "reactivated" : "deactivated"}.`
    )}`
  );
}

export async function resetUserPasswordAction(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const parsed = passwordSchema.safeParse({
    userId: String(formData.get("userId") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check the new password.");
  }

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, name: true },
  });
  if (!target) fail("Staff account not found.");

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash },
  });

  await logAudit({
    userId: actor.id,
    action: "users.password_reset",
    entity: "User",
    entityId: target.id,
    newValue: { resetBy: actor.name },
  });
  revalidatePath("/admin/users");
  redirect(
    `/admin/users?updated=${encodeURIComponent(
      `Password reset for ${target.name}.`
    )}`
  );
}

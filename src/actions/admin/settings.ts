"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/permissions";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(120),
    confirmPassword: z.string().min(8),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

const venueSchema = z.object({
  name: z.string().trim().min(2, "Venue name is required").max(80),
  location: z.string().trim().max(160).optional(),
  capacity: z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const parsed = Number(value);
      return Number.isInteger(parsed) && parsed > 0 && parsed <= 200000
        ? parsed
        : null;
    }),
});

function fail(message: string): never {
  redirect(`/admin/settings?error=${encodeURIComponent(message)}`);
}

export async function updateProfileAction(formData: FormData) {
  const user = await requireUser("/admin/settings");
  const parsed = profileSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check your profile details.");
  }

  const owner = await prisma.user.findFirst({
    where: { email: parsed.data.email, id: { not: user.id } },
    select: { id: true },
  });
  if (owner) fail("That email is already used by another account.");

  await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, email: parsed.data.email },
  });
  await logAudit({
    userId: user.id,
    action: "profile.update",
    entity: "User",
    entityId: user.id,
    previousValue: { name: user.name, email: user.email },
    newValue: parsed.data,
  });
  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  redirect("/admin/settings?saved=profile");
}

export async function changeProfilePasswordAction(formData: FormData) {
  const user = await requireUser("/admin/settings");
  const parsed = passwordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check the password fields.");
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!account) fail("Account not found.");
  const matches = await bcrypt.compare(
    parsed.data.currentPassword,
    account.passwordHash
  );
  if (!matches) fail("Your current password is incorrect.");

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.newPassword, 12) },
  });
  await logAudit({
    userId: user.id,
    action: "profile.password",
    entity: "User",
    entityId: user.id,
    newValue: { changedAt: new Date().toISOString() },
  });
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=password");
}

export async function createVenueAction(formData: FormData) {
  const user = await requirePermission("settings.manage");
  const parsed = venueSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    location: String(formData.get("location") ?? ""),
    capacity: String(formData.get("capacity") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check the venue details.");
  }

  const existing = await prisma.venue.findUnique({
    where: { name: parsed.data.name },
    select: { id: true },
  });
  if (existing) fail("A venue with that name already exists.");

  const venue = await prisma.venue.create({
    data: {
      name: parsed.data.name,
      location: parsed.data.location || null,
      capacity: parsed.data.capacity,
    },
  });
  await logAudit({
    userId: user.id,
    action: "venue.create",
    entity: "Venue",
    entityId: venue.id,
    newValue: {
      name: venue.name,
      location: venue.location,
      capacity: venue.capacity,
    },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/admin/schedule");
  redirect(`/admin/settings?saved=venue&venue=${venue.id}`);
}

export async function updateVenueAction(formData: FormData) {
  const user = await requirePermission("settings.manage");
  const venueId = String(formData.get("venueId") ?? "");
  const parsed = venueSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    location: String(formData.get("location") ?? ""),
    capacity: String(formData.get("capacity") ?? ""),
  });
  if (!parsed.success) {
    fail(parsed.error.issues[0]?.message ?? "Check the venue details.");
  }

  const venue = await prisma.venue.findUnique({ where: { id: venueId } });
  if (!venue) fail("Venue not found.");

  const owner = await prisma.venue.findFirst({
    where: { name: parsed.data.name, id: { not: venue.id } },
    select: { id: true },
  });
  if (owner) fail("Another venue already uses that name.");

  await prisma.venue.update({
    where: { id: venue.id },
    data: {
      name: parsed.data.name,
      location: parsed.data.location || null,
      capacity: parsed.data.capacity,
    },
  });
  await logAudit({
    userId: user.id,
    action: "venue.update",
    entity: "Venue",
    entityId: venue.id,
    previousValue: {
      name: venue.name,
      location: venue.location,
      capacity: venue.capacity,
    },
    newValue: parsed.data,
  });
  revalidatePath("/admin/settings");
  revalidatePath("/admin/schedule");
  redirect(`/admin/settings?saved=venue&venue=${venue.id}`);
}

export async function deleteVenueAction(formData: FormData) {
  const user = await requirePermission("settings.manage");
  const venueId = String(formData.get("venueId") ?? "");
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: {
      id: true,
      name: true,
      _count: { select: { matches: true, events: true } },
    },
  });
  if (!venue) fail("Venue not found.");
  if (venue._count.matches > 0 || venue._count.events > 0) {
    fail(
      `${venue.name} is linked to ${venue._count.events} events and ${venue._count.matches} matches. Reassign them before deleting.`
    );
  }

  await prisma.venue.delete({ where: { id: venue.id } });
  await logAudit({
    userId: user.id,
    action: "venue.delete",
    entity: "Venue",
    entityId: venue.id,
    previousValue: { name: venue.name },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/admin/schedule");
  redirect("/admin/settings?saved=venue-deleted");
}

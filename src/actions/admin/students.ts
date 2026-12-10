"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { broadcast } from "@/lib/realtime";

export type StudentActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
};

const studentSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(3, "Student ID is required")
    .max(30)
    .transform((value) => value.replace(/\s+/g, "").toUpperCase()),
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().max(20).optional(),
  course: z.string().trim().max(60).optional(),
  semester: z.string().trim().max(10).optional(),
  department: z.string().trim().max(80).optional(),
  eligibility: z.enum(["ELIGIBLE", "PENDING", "INELIGIBLE"]),
  active: z.coerce.boolean().optional(),
});

function flatten(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

function readForm(formData: FormData) {
  return studentSchema.safeParse({
    studentId: formData.get("studentId"),
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    course: formData.get("course") || undefined,
    semester: formData.get("semester") || undefined,
    department: formData.get("department") || undefined,
    eligibility: formData.get("eligibility") || "ELIGIBLE",
    active: formData.get("active") === "on",
  });
}

export async function createStudentAction(
  _prev: StudentActionState,
  formData: FormData
): Promise<StudentActionState> {
  const user = await requirePermission("students.manage");
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { fieldErrors: flatten(parsed.error), error: "Check the highlighted fields." };
  }

  const existingId = await prisma.student.findUnique({
    where: { studentId: parsed.data.studentId },
    select: { id: true, fullName: true },
  });
  if (existingId) {
    return {
      fieldErrors: {
        studentId: `Student ID already belongs to ${existingId.fullName}.`,
      },
    };
  }
  const existingEmail = await prisma.student.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existingEmail) {
    return { fieldErrors: { email: "That email is already registered to another student." } };
  }

  let createdStudentId = "";  try {
    const student = await prisma.student.create({ data: parsed.data });
    await logAudit({
      userId: user.id,
      action: "student.create",
      entity: "Student",
      entityId: student.id,
      newValue: {
        studentId: student.studentId,
        fullName: student.fullName,
        eligibility: student.eligibility,
      },
    });
    broadcast(["registrations", "events"]);
    revalidatePath("/admin/students");
    createdStudentId = student.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "A student with that ID or email already exists." };
    }
    console.error("createStudentAction", error);
    return { error: "The student could not be created. Please try again." };
  }

  redirect(`/admin/students/${createdStudentId}?created=1`);
}

export async function updateStudentAction(
  _prev: StudentActionState,
  formData: FormData
): Promise<StudentActionState> {
  const user = await requirePermission("students.manage");
  const id = String(formData.get("id") ?? "");
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { fieldErrors: flatten(parsed.error), error: "Check the highlighted fields." };
  }

  const previous = await prisma.student.findUnique({ where: { id } });
  if (!previous) return { error: "Student not found." };

  const duplicateId = await prisma.student.findFirst({
    where: { studentId: parsed.data.studentId, id: { not: id } },
    select: { fullName: true },
  });
  if (duplicateId) {
    return {
      fieldErrors: { studentId: `Student ID already belongs to ${duplicateId.fullName}.` },
    };
  }
  const duplicateEmail = await prisma.student.findFirst({
    where: { email: parsed.data.email, id: { not: id } },
    select: { id: true },
  });
  if (duplicateEmail) {
    return { fieldErrors: { email: "That email is already registered to another student." } };
  }

  try {
    await prisma.student.update({
      where: { id },
      data: {
        ...parsed.data,
        active: Boolean(parsed.data.active),
        phone: parsed.data.phone ?? null,
        course: parsed.data.course ?? null,
        semester: parsed.data.semester ?? null,
        department: parsed.data.department ?? null,
      },
    });
    await logAudit({
      userId: user.id,
      action: "student.update",
      entity: "Student",
      entityId: id,
      previousValue: {
        studentId: previous.studentId,
        fullName: previous.fullName,
        eligibility: previous.eligibility,
        active: previous.active,
      },
      newValue: {
        studentId: parsed.data.studentId,
        fullName: parsed.data.fullName,
        eligibility: parsed.data.eligibility,
        active: parsed.data.active,
      },
    });
    broadcast(["registrations"]);
    revalidatePath("/admin/students");
    revalidatePath(`/admin/students/${id}`);
    return { ok: true, message: "Student record saved." };
  } catch (error) {
    console.error("updateStudentAction", error);
    return { error: "The student could not be saved. Please try again." };
  }
}

export async function toggleStudentActiveAction(formData: FormData) {
  const user = await requirePermission("students.manage");
  const id = String(formData.get("id") ?? "");
  const student = await prisma.student.findUnique({ where: { id } });
  if (!student) redirect("/admin/students?error=Student%20not%20found");

  await prisma.student.update({
    where: { id },
    data: { active: !student.active },
  });
  await logAudit({
    userId: user.id,
    action: student.active ? "student.deactivate" : "student.activate",
    entity: "Student",
    entityId: id,
    newValue: { active: !student.active },
  });
  broadcast(["registrations"]);
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${id}`);
}

export async function setStudentEligibilityAction(formData: FormData) {
  const user = await requirePermission("students.manage");
  const id = String(formData.get("id") ?? "");
  const eligibility = String(formData.get("eligibility") ?? "");
  if (!["ELIGIBLE", "PENDING", "INELIGIBLE"].includes(eligibility)) {
    redirect(`/admin/students/${id}?error=Invalid%20eligibility%20status`);
  }
  await prisma.student.update({
    where: { id },
    data: { eligibility },
  });
  await logAudit({
    userId: user.id,
    action: "student.eligibility",
    entity: "Student",
    entityId: id,
    newValue: { eligibility },
  });
  broadcast(["registrations"]);
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${id}`);
  redirect(`/admin/students/${id}?eligibility=${eligibility}`);
}

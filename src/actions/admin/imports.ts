"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  requireEventAccess,
  requirePermission,
} from "@/lib/permissions";
import { broadcast } from "@/lib/realtime";

const MAX_ROWS = 1000;

export type ImportRowStatus = "ready" | "duplicate" | "invalid";

export type StudentImportData = {
  studentId: string;
  fullName: string;
  email: string;
  phone: string | null;
  course: string | null;
  semester: string | null;
  department: string | null;
  eligibility: "ELIGIBLE" | "PENDING" | "INELIGIBLE";
  active: boolean;
};

export type TeamImportData = {
  teamName: string;
  captainStudentId: string | null;
  memberStudentIds: string[];
  status: "REGISTERED" | "CONFIRMED";
};

export type ImportPreviewRow = {
  row: number;
  status: ImportRowStatus;
  message?: string;
  display: Record<string, string>;
  student?: StudentImportData;
  team?: TeamImportData;
};

export type ImportState = {
  stage?: "preview" | "done";
  template?: "students" | "teams";
  fileName?: string;
  rows?: ImportPreviewRow[];
  summary?: { total: number; ready: number; duplicate: number; invalid: number };
  created?: number;
  skipped?: number;
  error?: string;
};

// ---------------------------------------------------------------
// CSV / XLSX parsing
// ---------------------------------------------------------------

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  const input = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field.trim());
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

async function readWorkbookRows(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    return parseCsv(await file.text());
  }
  if (!name.endsWith(".xlsx") && !name.endsWith(".xlsm")) {
    throw new Error("Upload a .csv or .xlsx file.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("The workbook has no worksheets.");

  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      const raw = cell.text;
      cells[column - 1] = String(raw ?? "").trim();
    });
    if (cells.some((cell) => cell && cell.length > 0)) rows.push(cells);
  });
  return rows;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function headerIndex(header: string[], aliases: string[]): number {
  const normalized = header.map(normalizeHeader);
  for (const alias of aliases) {
    const index = normalized.indexOf(normalizeHeader(alias));
    if (index !== -1) return index;
  }
  return -1;
}

function valueAt(row: string[], index: number): string {
  if (index < 0) return "";
  return String(row[index] ?? "").trim();
}

function normalizeEligibility(value: string): "ELIGIBLE" | "PENDING" | "INELIGIBLE" {
  const normalized = value.trim().toUpperCase();
  if (normalized === "PENDING") return "PENDING";
  if (normalized === "INELIGIBLE") return "INELIGIBLE";
  return "ELIGIBLE";
}

function normalizeActive(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;
  return !["false", "no", "0", "inactive", "disabled"].includes(normalized);
}

function normalizeTeamStatus(value: string): "REGISTERED" | "CONFIRMED" {
  return value.trim().toLowerCase() === "registered" ? "REGISTERED" : "CONFIRMED";
}

function emptyToNull(value: string): string | null {
  return value ? value : null;
}

// ---------------------------------------------------------------
// Student preview and commit
// ---------------------------------------------------------------

const studentRowSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(3, "Student ID is required")
    .max(30)
    .transform((value) => value.replace(/\s+/g, "").toUpperCase()),
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().toLowerCase().email("Email is invalid"),
  phone: z.string().trim().max(20).nullable(),
  course: z.string().trim().max(60).nullable(),
  semester: z.string().trim().max(10).nullable(),
  department: z.string().trim().max(80).nullable(),
  eligibility: z.enum(["ELIGIBLE", "PENDING", "INELIGIBLE"]),
  active: z.boolean(),
});

export async function previewStudentImportAction(
  _prev: ImportState,
  formData: FormData
): Promise<ImportState> {
  await requirePermission("imports.run");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV or XLSX file to import." };
  }
  if (file.size > 8 * 1024 * 1024) {
    return { error: "That file is larger than 8 MB. Split it into smaller batches." };
  }

  let rows: string[][];
  try {
    rows = await readWorkbookRows(file);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "The file could not be read.",
    };
  }
  if (rows.length < 2) {
    return {
      error: "The file needs a header row and at least one student row.",
      template: "students",
    };
  }

  const header = rows[0];
  const indexes = {
    studentId: headerIndex(header, ["studentId", "student id", "id", "roll no"]),
    fullName: headerIndex(header, ["fullName", "full name", "name", "student name"]),
    email: headerIndex(header, ["email", "email address", "college email"]),
    phone: headerIndex(header, ["phone", "mobile", "contact"]),
    course: headerIndex(header, ["course", "program"]),
    semester: headerIndex(header, ["semester", "sem"]),
    department: headerIndex(header, ["department", "dept", "branch"]),
    eligibility: headerIndex(header, ["eligibility", "status"]),
    active: headerIndex(header, ["active", "is active"]),
  };
  if (indexes.studentId === -1 || indexes.fullName === -1 || indexes.email === -1) {
    return {
      template: "students",
      error:
        "The header must include studentId, fullName and email. Download the template for the exact columns.",
    };
  }
  if (rows.length - 1 > MAX_ROWS) {
    return { error: `Imports are limited to ${MAX_ROWS} rows per file.` };
  }

  const dataRows = rows.slice(1);
  const existing = await prisma.student.findMany({
    select: { studentId: true, email: true },
  });
  const existingIds = new Set(existing.map((student) => student.studentId.toUpperCase()));
  const existingEmails = new Set(existing.map((student) => student.email.toLowerCase()));

  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();
  const preview: ImportPreviewRow[] = [];

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const raw = {
      studentId: valueAt(row, indexes.studentId),
      fullName: valueAt(row, indexes.fullName),
      email: valueAt(row, indexes.email),
      phone: emptyToNull(valueAt(row, indexes.phone)),
      course: emptyToNull(valueAt(row, indexes.course)),
      semester: emptyToNull(valueAt(row, indexes.semester)),
      department: emptyToNull(valueAt(row, indexes.department)),
      eligibility: normalizeEligibility(valueAt(row, indexes.eligibility)),
      active: normalizeActive(valueAt(row, indexes.active)),
    };
    const display = {
      studentId: raw.studentId,
      fullName: raw.fullName,
      email: raw.email,
      department: raw.department ?? "—",
      eligibility: raw.eligibility,
    };

    const parsed = studentRowSchema.safeParse(raw);
    if (!parsed.success) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: parsed.error.issues[0]?.message ?? "Invalid row",
        display,
      });
      return;
    }
    const student = parsed.data;
    if (existingIds.has(student.studentId) || existingEmails.has(student.email)) {
      preview.push({
        row: rowNumber,
        status: "duplicate",
        message: existingIds.has(student.studentId)
          ? "Student ID already exists in the registry"
          : "Email already exists in the registry",
        display,
      });
      return;
    }
    if (seenIds.has(student.studentId)) {
      preview.push({
        row: rowNumber,
        status: "duplicate",
        message: "Duplicate student ID earlier in this file",
        display,
      });
      return;
    }
    if (seenEmails.has(student.email)) {
      preview.push({
        row: rowNumber,
        status: "duplicate",
        message: "Duplicate email earlier in this file",
        display,
      });
      return;
    }
    seenIds.add(student.studentId);
    seenEmails.add(student.email);
    preview.push({ row: rowNumber, status: "ready", display, student });
  });

  const summary = {
    total: preview.length,
    ready: preview.filter((row) => row.status === "ready").length,
    duplicate: preview.filter((row) => row.status === "duplicate").length,
    invalid: preview.filter((row) => row.status === "invalid").length,
  };

  return {
    stage: "preview",
    template: "students",
    fileName: file.name,
    rows: preview,
    summary,
  };
}

export async function commitStudentImportAction(
  _prev: ImportState,
  formData: FormData
): Promise<ImportState> {
  const user = await requirePermission("imports.run");
  const payload = String(formData.get("payload") ?? "");
  if (!payload) return { error: "There is nothing to import. Upload a file again." };

  let rows: StudentImportData[];
  try {
    rows = z.array(studentRowSchema).parse(JSON.parse(payload));
  } catch {
    return { error: "The import preview expired. Upload the file again." };
  }
  if (rows.length === 0) return { error: "No valid rows were selected." };
  if (rows.length > MAX_ROWS) return { error: `Imports are limited to ${MAX_ROWS} rows.` };

  let created = 0;
  let skipped = 0;
  for (const row of rows) {
    try {
      await prisma.student.create({ data: row });
      created += 1;
    } catch (error) {
      skipped += 1;
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2002"
      ) {
        console.error("student import row failed", error);
      }
    }
  }

  await logAudit({
    userId: user.id,
    action: "imports.students",
    entity: "Student",
    newValue: { created, skipped, rows: rows.length },
  });
  broadcast(["registrations", "events"]);
  revalidatePath("/admin/students");
  revalidatePath("/admin/imports");
  revalidatePath("/admin");
  return {
    stage: "done",
    template: "students",
    created,
    skipped,
  };
}

// ---------------------------------------------------------------
// Team preview and commit
// ---------------------------------------------------------------

export async function previewTeamImportAction(
  _prev: ImportState,
  formData: FormData
): Promise<ImportState> {
  await requirePermission("imports.run");
  const eventId = String(formData.get("eventId") ?? "");
  if (!eventId) return { error: "Choose the team event first." };
  const { event } = await requireEventAccess(eventId);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV or XLSX file to import." };
  }

  let rows: string[][];
  try {
    rows = await readWorkbookRows(file);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "The file could not be read.",
    };
  }
  if (rows.length < 2) {
    return {
      error: "The file needs a header row and at least one team row.",
      template: "teams",
    };
  }

  const header = rows[0];
  const indexes = {
    teamName: headerIndex(header, ["teamName", "team name", "team"]),
    captain: headerIndex(header, ["captainStudentId", "captain id", "captain"]),
    members: headerIndex(header, ["memberStudentIds", "members", "student ids", "roster"]),
    status: headerIndex(header, ["status", "team status"]),
  };
  if (indexes.teamName === -1 || indexes.members === -1) {
    return {
      template: "teams",
      error:
        "The header must include teamName and memberStudentIds. Download the template for the exact columns.",
    };
  }
  if (rows.length - 1 > MAX_ROWS) {
    return { error: `Imports are limited to ${MAX_ROWS} rows per file.` };
  }

  const fullEvent = await prisma.event.findUnique({
    where: { id: event.id },
    select: {
      id: true,
      name: true,
      participantType: true,
      teamMinSize: true,
      teamMaxSize: true,
      maxCapacity: true,
    },
  });
  if (!fullEvent || fullEvent.participantType !== "TEAM") {
    return { error: `${event.name} is not a team event.` };
  }

  const [students, existingTeams, existingMemberships] = await Promise.all([
    prisma.student.findMany({
      select: {
        id: true,
        studentId: true,
        fullName: true,
        active: true,
        eligibility: true,
      },
    }),
    prisma.team.findMany({
      where: { eventId },
      select: { name: true, _count: { select: { members: true } } },
    }),
    prisma.teamMember.findMany({
      where: { team: { eventId } },
      select: {
        studentId: true,
        team: { select: { name: true } },
        student: { select: { studentId: true } },
      },
    }),
  ]);

  const studentByCode = new Map(
    students.map((student) => [student.studentId.toUpperCase(), student])
  );
  const existingNames = new Set(
    existingTeams.map((team) => team.name.trim().toLowerCase())
  );
  const membershipByCode = new Map(
    existingMemberships.map((membership) => [
      membership.student.studentId.toUpperCase(),
      membership.team.name,
    ])
  );
  const existingCount = existingTeams.length;

  const seenNames = new Set<string>();
  const seenStudents = new Map<string, string>();
  const preview: ImportPreviewRow[] = [];
  let readyTeams = 0;

  rows.slice(1).forEach((row, index) => {
    const rowNumber = index + 2;
    const teamName = valueAt(row, indexes.teamName);
    const captainCode = valueAt(row, indexes.captain).toUpperCase();
    const memberCodes = valueAt(row, indexes.members)
      .split(/[;,|]/)
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean);
    const rosterCodes = Array.from(new Set([...memberCodes, captainCode].filter(Boolean)));
    const status = normalizeTeamStatus(valueAt(row, indexes.status));

    const display = {
      teamName: teamName || "—",
      captain: captainCode || "—",
      roster: String(rosterCodes.length),
      status,
    };

    if (!teamName) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: "Team name is required",
        display,
      });
      return;
    }
    if (rosterCodes.length === 0) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: "At least one member student ID is required",
        display,
      });
      return;
    }
    if (fullEvent.teamMinSize && rosterCodes.length < fullEvent.teamMinSize) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: `Roster needs at least ${fullEvent.teamMinSize} players`,
        display,
      });
      return;
    }
    if (fullEvent.teamMaxSize && rosterCodes.length > fullEvent.teamMaxSize) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: `Roster allows at most ${fullEvent.teamMaxSize} players`,
        display,
      });
      return;
    }
    if (captainCode && !studentByCode.has(captainCode)) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: `Captain ${captainCode} is not in the student registry`,
        display,
      });
      return;
    }

    const memberIds: string[] = [];
    let invalidMember: string | null = null;
    let duplicateMember: string | null = null;
    let takenMember: string | null = null;

    for (const code of rosterCodes) {
      const student = studentByCode.get(code);
      if (!student) {
        invalidMember = code;
        break;
      }
      if (!student.active || student.eligibility !== "ELIGIBLE") {
        invalidMember = `${code} (${student.fullName}) is not eligible`;
        break;
      }
      const existingTeam = membershipByCode.get(code);
      if (existingTeam) {
        takenMember = `${student.fullName} is already on ${existingTeam}`;
        break;
      }
      const seenTeam = seenStudents.get(code);
      if (seenTeam) {
        duplicateMember = `${student.fullName} already appears in ${seenTeam} in this file`;
        break;
      }
      memberIds.push(student.id);
    }

    if (invalidMember) {
      preview.push({ row: rowNumber, status: "invalid", message: invalidMember, display });
      return;
    }
    if (takenMember) {
      preview.push({ row: rowNumber, status: "duplicate", message: takenMember, display });
      return;
    }
    if (duplicateMember) {
      preview.push({ row: rowNumber, status: "duplicate", message: duplicateMember, display });
      return;
    }

    const normalizedName = teamName.trim().toLowerCase();
    if (existingNames.has(normalizedName) || seenNames.has(normalizedName)) {
      preview.push({
        row: rowNumber,
        status: "duplicate",
        message: existingNames.has(normalizedName)
          ? "A team with that name already exists in this event"
          : "Duplicate team name earlier in this file",
        display,
      });
      return;
    }

    if (fullEvent.maxCapacity && existingCount + readyTeams >= fullEvent.maxCapacity) {
      preview.push({
        row: rowNumber,
        status: "invalid",
        message: `Event capacity of ${fullEvent.maxCapacity} teams reached`,
        display,
      });
      return;
    }

    seenNames.add(normalizedName);
    for (const code of rosterCodes) seenStudents.set(code, teamName);
    readyTeams += 1;

    const captainStudent = captainCode ? studentByCode.get(captainCode) : null;
    preview.push({
      row: rowNumber,
      status: "ready",
      display: {
        ...display,
        captain: captainStudent?.fullName ?? (captainCode || "—"),
      },
      team: {
        teamName: teamName.trim(),
        captainStudentId: captainStudent?.id ?? null,
        memberStudentIds: memberIds,
        status,
      },
    });
  });

  const summary = {
    total: preview.length,
    ready: preview.filter((row) => row.status === "ready").length,
    duplicate: preview.filter((row) => row.status === "duplicate").length,
    invalid: preview.filter((row) => row.status === "invalid").length,
  };

  return {
    stage: "preview",
    template: "teams",
    fileName: file.name,
    rows: preview,
    summary,
  };
}

const teamCommitSchema = z.object({
  teamName: z.string().trim().min(2).max(60),
  captainStudentId: z.string().nullable(),
  memberStudentIds: z.array(z.string()).min(1),
  status: z.enum(["REGISTERED", "CONFIRMED"]),
});

export async function commitTeamImportAction(
  _prev: ImportState,
  formData: FormData
): Promise<ImportState> {
  const user = await requirePermission("imports.run");
  const eventId = String(formData.get("eventId") ?? "");
  if (!eventId) return { error: "Choose the event before committing the import." };
  const { event } = await requireEventAccess(eventId);

  const payload = String(formData.get("payload") ?? "");
  if (!payload) return { error: "There is nothing to import. Upload a file again." };

  let rows: TeamImportData[];
  try {
    rows = z.array(teamCommitSchema).parse(JSON.parse(payload));
  } catch {
    return { error: "The import preview expired. Upload the file again." };
  }
  if (rows.length > MAX_ROWS) return { error: `Imports are limited to ${MAX_ROWS} rows.` };

  const eventRow = await prisma.event.findUnique({
    where: { id: eventId },
    select: { participantType: true, teamMinSize: true, teamMaxSize: true },
  });
  if (!eventRow || eventRow.participantType !== "TEAM") {
    return { error: `${event.name} is not a team event.` };
  }

  let created = 0;
  let skipped = 0;
  for (const row of rows) {
    try {
      await prisma.$transaction(async (tx) => {
        const team = await tx.team.create({
          data: {
            eventId,
            name: row.teamName,
            captainId: row.captainStudentId,
            status: row.status,
            members: {
              create: row.memberStudentIds.map((studentId) => ({
                studentId,
                role: studentId === row.captainStudentId ? "CAPTAIN" : "MEMBER",
              })),
            },
          },
        });
        await tx.registration.create({
          data: {
            eventId,
            teamId: team.id,
            status: row.status === "CONFIRMED" ? "CONFIRMED" : "PENDING",
          },
        });
      });
      created += 1;
    } catch (error) {
      skipped += 1;
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2002"
      ) {
        console.error("team import row failed", error);
      }
    }
  }

  await logAudit({
    userId: user.id,
    action: "imports.teams",
    entity: "Event",
    entityId: eventId,
    newValue: { created, skipped, rows: rows.length, event: event.name },
  });
  broadcast(["registrations", "events"]);
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/registrations");
  revalidatePath("/admin/imports");
  return {
    stage: "done",
    template: "teams",
    created,
    skipped,
  };
}

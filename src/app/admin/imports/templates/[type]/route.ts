import ExcelJS from "exceljs";

import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export const runtime = "nodejs";

const STUDENT_HEADERS = [
  ["studentId", 16],
  ["fullName", 24],
  ["email", 30],
  ["phone", 16],
  ["course", 22],
  ["semester", 10],
  ["department", 22],
  ["eligibility", 12],
  ["active", 8],
] as const;

const TEAM_HEADERS = [
  ["teamName", 26],
  ["captainStudentId", 18],
  ["memberStudentIds", 40],
  ["status", 14],
] as const;

export async function GET(
  _request: Request,
  context: { params: Promise<{ type: string }> }
) {
  const user = await getSession();
  if (!user || !hasPermission(user, "imports.run")) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { type } = await context.params;
  if (type !== "students" && type !== "teams") {
    return new Response("Unknown template", { status: 404 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ASTRA ARENA";
  workbook.created = new Date();

  if (type === "students") {
    const sheet = workbook.addWorksheet("Students");
    sheet.columns = STUDENT_HEADERS.map(([header, width]) => ({
      header,
      key: header,
      width,
    }));
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF101116" },
    };
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.addRow({
      studentId: "STU-2026-001",
      fullName: "Aarav Mehta",
      email: "aarav.mehta@astra.edu",
      phone: "9876543210",
      course: "B.Tech Computer Science",
      semester: "6",
      department: "Engineering",
      eligibility: "ELIGIBLE",
      active: "TRUE",
    });
    sheet.addRow({
      studentId: "STU-2026-002",
      fullName: "Diya Sharma",
      email: "diya.sharma@astra.edu",
      phone: "",
      course: "BBA",
      semester: "4",
      department: "Management",
      eligibility: "ELIGIBLE",
      active: "TRUE",
    });
  } else {
    const sheet = workbook.addWorksheet("Teams");
    sheet.columns = TEAM_HEADERS.map(([header, width]) => ({
      header,
      key: header,
      width,
    }));
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF101116" },
    };
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.addRow({
      teamName: "Northwood Knights",
      captainStudentId: "STU-2026-001",
      memberStudentIds: "STU-2026-001;STU-2026-002;STU-2026-003",
      status: "CONFIRMED",
    });
    sheet.addRow({
      teamName: "Riverside Ravens",
      captainStudentId: "STU-2026-004",
      memberStudentIds: "STU-2026-004;STU-2026-005",
      status: "REGISTERED",
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = `astra-arena-${type}-template.xlsx`;

  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}

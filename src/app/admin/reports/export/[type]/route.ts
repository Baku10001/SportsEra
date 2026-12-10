import { getSession } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXPORT_TYPES = [
  "registrations",
  "teams",
  "students",
  "results",
  "schedule",
] as const;

type ExportType = (typeof EXPORT_TYPES)[number];

function csv(rows: string[][]): string {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`)
          .join(",")
      )
      .join("\r\n")
  );
}

function participantName(participants: Array<{
  side: string;
  team: { name: string } | null;
  student: { fullName: string } | null;
}>, side: "HOME" | "AWAY") {
  const participant = participants.find((entry) => entry.side === side);
  return (
    participant?.team?.name ??
    participant?.student?.fullName ??
    "TBD"
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ type: string }> }
) {
  const user = await getSession();
  if (!user || !hasPermission(user, "reports.view")) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { type } = await context.params;
  if (!EXPORT_TYPES.includes(type as ExportType)) {
    return new Response("Unknown export", { status: 404 });
  }

  const url = new URL(request.url);
  const eventId = url.searchParams.get("eventId") || undefined;

  let eventScope: { eventId?: string | { in: string[] } } = eventId
    ? { eventId }
    : {};

  if (user.role === ROLES.COORDINATOR) {
    const assigned = await prisma.eventCoordinator.findMany({
      where: { userId: user.id },
      select: { eventId: true },
    });
    const allowed = assigned.map((entry) => entry.eventId);
    if (eventId && !allowed.includes(eventId)) {
      return new Response("Forbidden", { status: 403 });
    }
    eventScope = { eventId: { in: eventId ? [eventId] : allowed } };
  }

  let rows: string[][];

  if (type === "registrations") {
    const registrations = await prisma.registration.findMany({
      where: eventScope,
      include: {
        event: { select: { name: true } },
        student: {
          select: { studentId: true, fullName: true, department: true },
        },
        team: { select: { name: true, _count: { select: { members: true } } } },
      },
      orderBy: [{ event: { startDate: "desc" } }, { registeredAt: "asc" }],
    });
    rows = [
      [
        "Event",
        "Entry type",
        "Entry",
        "Student ID",
        "Department",
        "Roster size",
        "Status",
        "Seed",
        "Registered at",
      ],
      ...registrations.map((registration) => [
        registration.event.name,
        registration.team ? "Team" : "Individual",
        registration.team?.name ?? registration.student?.fullName ?? "",
        registration.student?.studentId ?? "",
        registration.student?.department ?? "",
        registration.team ? String(registration.team._count.members) : "",
        registration.status,
        registration.seed != null ? String(registration.seed) : "",
        formatDateTime(registration.registeredAt),
      ]),
    ];
  } else if (type === "teams") {
    const teams = await prisma.team.findMany({
      where: eventScope,
      include: {
        event: { select: { name: true } },
        captain: { select: { fullName: true, studentId: true } },
        _count: { select: { members: true } },
      },
      orderBy: [{ event: { name: "asc" } }, { name: "asc" }],
    });
    rows = [
      ["Event", "Team", "Captain", "Captain ID", "Players", "Status"],
      ...teams.map((team) => [
        team.event.name,
        team.name,
        team.captain?.fullName ?? "",
        team.captain?.studentId ?? "",
        String(team._count.members),
        team.status,
      ]),
    ];
  } else if (type === "students") {
    const students = await prisma.student.findMany({
      orderBy: [{ fullName: "asc" }],
    });
    rows = [
      [
        "Student ID",
        "Full name",
        "Email",
        "Phone",
        "Course",
        "Semester",
        "Department",
        "Eligibility",
        "Active",
      ],
      ...students.map((student) => [
        student.studentId,
        student.fullName,
        student.email,
        student.phone ?? "",
        student.course ?? "",
        student.semester ?? "",
        student.department ?? "",
        student.eligibility,
        student.active ? "TRUE" : "FALSE",
      ]),
    ];
  } else if (type === "results") {
    const matches = await prisma.match.findMany({
      where: {
        ...eventScope,
        status: { in: ["COMPLETED", "BYE", "CANCELLED", "DISPUTED"] },
      },
      include: {
        event: { select: { name: true, sport: true } },
        venue: { select: { name: true } },
        participants: {
          include: {
            team: { select: { name: true } },
            student: { select: { fullName: true } },
          },
        },
      },
      orderBy: [
        { event: { startDate: "desc" } },
        { round: "asc" },
        { matchNumber: "asc" },
      ],
    });
    rows = [
      [
        "Event",
        "Sport",
        "Round",
        "Match",
        "Home",
        "Away",
        "Home score",
        "Away score",
        "Winner",
        "Status",
        "Venue",
        "Completed at",
      ],
      ...matches.map((match) => {
        const home = participantName(match.participants, "HOME");
        const away = participantName(match.participants, "AWAY");
        return [
          match.event.name,
          match.event.sport,
          String(match.round),
          String(match.matchNumber),
          home,
          away,
          match.homeScore != null ? String(match.homeScore) : "",
          match.awayScore != null ? String(match.awayScore) : "",
          match.winnerSide === "HOME"
            ? home
            : match.winnerSide === "AWAY"
              ? away
              : "",
          match.status,
          match.venue?.name ?? "",
          match.completedAt ? formatDateTime(match.completedAt) : "",
        ];
      }),
    ];
  } else {
    const matches = await prisma.match.findMany({
      where: eventScope,
      include: {
        event: { select: { name: true, sport: true } },
        venue: { select: { name: true } },
        scorekeeper: { select: { name: true } },
        participants: {
          include: {
            team: { select: { name: true } },
            student: { select: { fullName: true } },
          },
        },
      },
      orderBy: [
        { event: { startDate: "desc" } },
        { scheduledAt: "asc" },
        { round: "asc" },
      ],
    });
    rows = [
      [
        "Event",
        "Sport",
        "Round",
        "Match",
        "Home",
        "Away",
        "Scheduled at",
        "Venue",
        "Scorekeeper",
        "Status",
      ],
      ...matches.map((match) => [
        match.event.name,
        match.event.sport,
        String(match.round),
        String(match.matchNumber),
        participantName(match.participants, "HOME"),
        participantName(match.participants, "AWAY"),
        match.scheduledAt ? formatDateTime(match.scheduledAt) : "",
        match.venue?.name ?? "",
        match.scorekeeper?.name ?? "",
        match.status,
      ]),
    ];
  }

  const stamp = formatDate(new Date()).replaceAll(" ", "-");
  const fileName = `astra-arena-${type}-${stamp}.csv`;

  return new Response(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}

import { TeamForm } from "@/components/admin/team-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { EmptyState } from "@/components/ui/surface";
import { ButtonLink } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function NewTeamPage() {
  await requirePermission("teams.manage", "/admin/teams/new");

  const [events, students] = await Promise.all([
    prisma.event.findMany({
      where: {
        participantType: "TEAM",
        status: { notIn: ["ARCHIVED", "CANCELLED"] },
      },
      select: { id: true, name: true },
      orderBy: [{ status: "asc" }, { startDate: "desc" }],
    }),
    prisma.student.findMany({
      where: { active: true, eligibility: "ELIGIBLE" },
      select: {
        id: true,
        fullName: true,
        studentId: true,
        department: true,
        eligibility: true,
      },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return (
    <>
      <AdminPageHeader
        eyebrow="Squad registry"
        title="New team"
        description="Create a squad, assign a captain and build the roster from eligible students."
        backHref="/admin/teams"
        backLabel="All teams"
      />
      {events.length === 0 ? (
        <EmptyState
          title="No team events available"
          description="Create a team event with participant type “Team” before registering squads."
          action={
            <ButtonLink href="/admin/events/new" size="sm">
              Create event
            </ButtonLink>
          }
        />
      ) : (
        <TeamForm mode="create" events={events} students={students} />
      )}
    </>
  );
}

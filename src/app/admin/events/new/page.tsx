import { EventForm } from "@/components/admin/event-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  await requirePermission("events.manage", "/admin/events/new");
  const venues = await prisma.venue.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <AdminPageHeader
        eyebrow="Create competition"
        title="New event"
        description="Set up the competition identity, registration window, roster rules and publishing state. Fixtures are generated after entries are confirmed."
        backHref="/admin/events"
        backLabel="All events"
      />
      <EventForm mode="create" venues={venues} />
    </>
  );
}

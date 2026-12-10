import { AdminPageHeader } from "@/components/admin/page-header";
import { StudentForm } from "@/components/admin/student-form";
import { requirePermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function NewStudentPage() {
  await requirePermission("students.manage", "/admin/students/new");
  return (
    <>
      <AdminPageHeader
        eyebrow="Athlete registry"
        title="Add student"
        description="Create an official student record. Eligibility can be set now or verified later from the student profile."
        backHref="/admin/students"
        backLabel="All students"
      />
      <StudentForm mode="create" />
    </>
  );
}

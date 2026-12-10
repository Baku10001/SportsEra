import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  Download,
  Filter,
  GraduationCap,
  Plus,
  Search,
  Upload,
  UserRoundCheck,
  UserRoundX,
  X,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { DEPARTMENTS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { cn, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

type StudentSearch = {
  q?: string;
  eligibility?: string;
  active?: string;
  department?: string;
  created?: string;
};

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<StudentSearch>;
}) {
  await requirePermission("students.manage", "/admin/students");
  const params = await searchParams;
  const q = params.q?.trim();

  const [students, total, activeCount, eligibleCount, pendingCount, departments] =
    await Promise.all([
      prisma.student.findMany({
        where: {
          ...(params.eligibility ? { eligibility: params.eligibility } : {}),
          ...(params.active === "1" ? { active: true } : {}),
          ...(params.active === "0" ? { active: false } : {}),
          ...(params.department ? { department: params.department } : {}),
          ...(q
            ? {
                OR: [
                  { fullName: { contains: q } },
                  { studentId: { contains: q } },
                  { email: { contains: q } },
                  { department: { contains: q } },
                  { course: { contains: q } },
                ],
              }
            : {}),
        },
        include: {
          _count: {
            select: { registrations: true, memberships: true, captaincies: true },
          },
          memberships: {
            include: { team: { select: { name: true, event: { select: { name: true } } } } },
            take: 3,
          },
        },
        orderBy: [{ active: "desc" }, { fullName: "asc" }],
        take: 200,
      }),
      prisma.student.count(),
      prisma.student.count({ where: { active: true } }),
      prisma.student.count({ where: { eligibility: "ELIGIBLE" } }),
      prisma.student.count({ where: { eligibility: "PENDING" } }),
      prisma.student.groupBy({
        by: ["department"],
        _count: { _all: true },
        orderBy: { department: "asc" },
      }),
    ]);

  return (
    <>
      <AdminPageHeader
        eyebrow="Athlete registry"
        title="Students"
        description="The official student database behind every entry. Verify eligibility, manage academic records and audit participation."
        actions={
          <>
            <ButtonLink href="/admin/imports" size="sm" variant="outline">
              <Upload className="size-3.5" /> Import
            </ButtonLink>
            <ButtonLink href="/admin/students/new" size="sm">
              <Plus className="size-3.5" /> Add student
            </ButtonLink>
          </>
        }
      />

      {params.created && (
        <div className="mb-4 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-xs font-semibold text-green">
          Student created and added to the athlete registry.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total students", value: total, icon: GraduationCap, accent: "#8B5CF6", detail: "All records" },
          { label: "Active", value: activeCount, icon: UserRoundCheck, accent: "#159B60", detail: "Eligible to be listed" },
          { label: "Eligible", value: eligibleCount, icon: BadgeCheck, accent: "#F47727", detail: "Cleared to compete" },
          { label: "Pending checks", value: pendingCount, icon: UserRoundX, accent: "#92929B", detail: "Awaiting verification" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-center justify-between">
              <span
                className="flex size-8 items-center justify-center rounded-lg"
                style={{ background: `${stat.accent}12`, color: stat.accent }}
              >
                <stat.icon className="size-4" />
              </span>
              <span className="numeric text-xl font-bold text-ink">{stat.value}</span>
            </div>
            <p className="mt-3 text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
              {stat.label}
            </p>
            <p className="mt-0.5 text-[0.6rem] text-muted/80">{stat.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[14px] border border-ink/8 bg-white p-4">
        <form className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search students</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Name, student ID, email, department…"
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper pl-9 pr-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            />
          </label>
          <label>
            <span className="sr-only">Eligibility</span>
            <select
              name="eligibility"
              defaultValue={params.eligibility ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All eligibility</option>
              <option value="ELIGIBLE">Eligible</option>
              <option value="PENDING">Pending</option>
              <option value="INELIGIBLE">Ineligible</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select
              name="active"
              defaultValue={params.active ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All statuses</option>
              <option value="1">Active only</option>
              <option value="0">Inactive only</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Department</span>
            <select
              name="department"
              defaultValue={params.department ?? ""}
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            >
              <option value="">All departments</option>
              {departments
                .filter((row) => row.department)
                .map((row) => (
                  <option key={row.department} value={row.department!}>
                    {row.department} ({row._count._all})
                  </option>
                ))}
              {DEPARTMENTS.filter(
                (department) =>
                  !departments.some((row) => row.department === department)
              ).map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
            >
              <Filter className="size-3" /> Filter
            </button>
            {(params.q || params.eligibility || params.active || params.department) && (
              <Link
                href="/admin/students"
                aria-label="Clear filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 text-muted hover:border-ink/30 hover:text-ink"
              >
                <X className="size-3.5" />
              </Link>
            )}
          </div>
        </form>
      </div>

      <div className="mt-4 overflow-hidden rounded-[14px] border border-ink/8 bg-white">
        <div className="hidden grid-cols-[2fr_1.3fr_1.1fr_0.7fr_0.7fr_60px] gap-4 border-b border-ink/8 bg-paper px-4 py-2.5 text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted lg:grid">
          <span>Student</span>
          <span>Academics</span>
          <span>Participation</span>
          <span>Eligibility</span>
          <span>Status</span>
          <span />
        </div>

        {students.length > 0 ? (
          students.map((student) => (
            <div
              key={student.id}
              className="group grid gap-2 border-b border-ink/6 px-4 py-3 last:border-0 hover:bg-paper/70 lg:grid-cols-[2fr_1.3fr_1.1fr_0.7fr_0.7fr_60px] lg:items-center lg:gap-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-purple/8 text-[0.6rem] font-extrabold text-purple">
                  {initials(student.fullName)}
                </span>
                <div className="min-w-0">
                  <Link
                    href={`/admin/students/${student.id}`}
                    className="block truncate text-sm font-extrabold text-ink hover:underline"
                  >
                    {student.fullName}
                  </Link>
                  <p className="truncate font-mono text-[0.56rem] text-muted">
                    {student.studentId} · {student.email}
                  </p>
                </div>
              </div>

              <div className="text-[0.62rem] text-muted">
                <p className="font-bold text-ink/70">{student.course ?? "Course not set"}</p>
                <p className="truncate">
                  {student.department ?? "Department not set"}
                  {student.semester ? ` · Sem ${student.semester}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="muted">
                  {student._count.registrations} entries
                </Badge>
                <Badge tone="muted">
                  {student._count.memberships} teams
                </Badge>
                {student._count.captaincies > 0 && (
                  <Badge tone="orange">
                    {student._count.captaincies} captain
                  </Badge>
                )}
              </div>

              <div>
                <Badge
                  tone={
                    student.eligibility === "ELIGIBLE"
                      ? "green"
                      : student.eligibility === "PENDING"
                        ? "orange"
                        : "red"
                  }
                >
                  {student.eligibility === "ELIGIBLE"
                    ? "Eligible"
                    : student.eligibility === "PENDING"
                      ? "Pending"
                      : "Ineligible"}
                </Badge>
              </div>

              <div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-[0.58rem] font-extrabold uppercase tracking-[0.08em]",
                    student.active ? "text-green" : "text-muted"
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      student.active ? "bg-green" : "bg-muted"
                    )}
                  />
                  {student.active ? "Active" : "Inactive"}
                </span>
              </div>

              <Link
                href={`/admin/students/${student.id}`}
                aria-label={`Manage ${student.fullName}`}
                className="hidden size-8 items-center justify-center rounded-full border border-ink/10 text-muted transition group-hover:border-purple group-hover:bg-purple group-hover:text-white lg:inline-flex"
              >
                <ArrowUpRight className="size-3.5" />
              </Link>

              <Link
                href={`/admin/students/${student.id}`}
                className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full border border-ink/12 px-3 text-[0.6rem] font-extrabold text-ink lg:hidden"
              >
                Manage <ArrowUpRight className="size-3" />
              </Link>
            </div>
          ))
        ) : (
          <div className="p-4">
            <EmptyState
              title="No students match that filter"
              description="Reset the filters or add a student manually. Bulk imports support CSV and XLSX."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <ButtonLink href="/admin/students/new" size="sm">
                    <Plus className="size-3.5" /> Add student
                  </ButtonLink>
                  <ButtonLink href="/admin/imports" size="sm" variant="outline">
                    <Download className="size-3.5" /> Import
                  </ButtonLink>
                </div>
              }
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/8 bg-paper px-4 py-3 text-[0.58rem] font-semibold text-muted">
          <span>
            Showing {students.length} of {total} students
          </span>
          <span>Inactive records are preserved for historical results</span>
        </div>
      </div>
    </>
  );
}

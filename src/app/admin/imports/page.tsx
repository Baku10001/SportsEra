import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  History,
  Info,
  ShieldCheck,
  UploadCloud,
  Users,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ImportWizard } from "@/components/admin/import-wizard";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/surface";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

type ImportSearch = { error?: string };

type ImportAudit = {
  id: string;
  action: string;
  createdAt: Date;
  user: { name: string } | null;
  newValue: string | null;
};

function parseSummary(value: string | null): {
  created?: number;
  skipped?: number;
  event?: string;
} {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return {
      created: typeof parsed.created === "number" ? parsed.created : undefined,
      skipped: typeof parsed.skipped === "number" ? parsed.skipped : undefined,
      event: typeof parsed.event === "string" ? parsed.event : undefined,
    };
  } catch {
    return {};
  }
}

export default async function AdminImportsPage({
  searchParams,
}: {
  searchParams: Promise<ImportSearch>;
}) {
  await requirePermission("imports.run", "/admin/imports");
  const params = await searchParams;

  const [studentCount, teamCount, teamEvents, recentImports] = await Promise.all([
    prisma.student.count(),
    prisma.team.count(),
    prisma.event.findMany({
      where: {
        participantType: "TEAM",
        status: { in: ["DRAFT", "PUBLISHED", "ONGOING"] },
      },
      select: { id: true, name: true },
      orderBy: { startDate: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { action: { in: ["imports.students", "imports.teams"] } },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const imports = recentImports as ImportAudit[];

  return (
    <>
      <AdminPageHeader
        eyebrow="Data operations"
        title="Bulk imports"
        description="Load students and team rosters from CSV or XLSX with a validation preview before anything touches the live registry."
        actions={
          <>
            <ButtonLink href="/admin/students" size="sm" variant="outline">
              <GraduationCap className="size-3.5" /> Students
            </ButtonLink>
            <ButtonLink href="/admin/teams" size="sm" variant="outline">
              <Users className="size-3.5" /> Teams
            </ButtonLink>
          </>
        }
      />

      {params.error && (
        <div className="mb-4 rounded-xl border border-red/20 bg-red/5 px-4 py-3 text-xs font-semibold text-red">
          {params.error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Students on file",
            value: studentCount,
            detail: "Registry records",
            icon: GraduationCap,
            accent: "#8B5CF6",
          },
          {
            label: "Teams built",
            value: teamCount,
            detail: "Across all events",
            icon: Users,
            accent: "#F47727",
          },
          {
            label: "Team events open",
            value: teamEvents.length,
            detail: "Accepting squad imports",
            icon: Building2,
            accent: "#159B60",
          },
          {
            label: "Recent imports",
            value: imports.length,
            detail: "Latest audited runs",
            icon: History,
            accent: "#0EA5A4",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-[14px] border border-ink/8 bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span
                className="flex size-8 items-center justify-center rounded-lg"
                style={{ background: `${stat.accent}12`, color: stat.accent }}
              >
                <stat.icon className="size-4" />
              </span>
              <span className="numeric text-xl font-bold text-ink">
                {stat.value}
              </span>
            </div>
            <p className="mt-3 text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
              {stat.label}
            </p>
            <p className="mt-0.5 text-[0.6rem] text-muted/80">{stat.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <ImportWizard teamEvents={teamEvents} />

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="How validation works"
              description="Nothing imports until the preview passes."
            />
            <div className="space-y-3 p-4">
              {[
                {
                  icon: UploadCloud,
                  title: "1 · Read",
                  body: "The first sheet of an XLSX or a standard CSV is parsed. Header aliases like 'student id' or 'name' are accepted.",
                },
                {
                  icon: ShieldCheck,
                  title: "2 · Validate",
                  body: "Student IDs and emails are checked for duplicates. Team rosters are checked against size limits, eligibility and existing memberships.",
                },
                {
                  icon: CheckCircle2,
                  title: "3 · Commit",
                  body: "Only rows marked ready are created. Each import writes an audit entry with counts and the acting staff account.",
                },
              ].map((step) => (
                <div key={step.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-purple/8 text-purple">
                    <step.icon className="size-3.5" />
                  </span>
                  <div>
                    <p className="text-[0.65rem] font-extrabold text-ink">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[0.6rem] leading-relaxed text-muted">
                      {step.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Templates"
              description="Exact column headers, ready to fill."
            />
            <div className="divide-y divide-ink/6">
              {[
                {
                  type: "students",
                  label: "Student registry",
                  detail: "studentId · fullName · email · eligibility",
                },
                {
                  type: "teams",
                  label: "Team roster",
                  detail: "teamName · captainStudentId · memberStudentIds",
                },
              ].map((template) => (
                <a
                  key={template.type}
                  href={`/admin/imports/templates/${template.type}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-paper/60"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-green/10 text-green">
                      <FileSpreadsheet className="size-4" />
                    </span>
                    <div>
                      <p className="text-[0.65rem] font-extrabold text-ink">
                        {template.label}
                      </p>
                      <p className="text-[0.55rem] text-muted">{template.detail}</p>
                    </div>
                  </div>
                  <Download className="size-3.5 text-muted" />
                </a>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Recent imports"
              description="Audited batch runs."
              action={
                <Link
                  href="/admin/audit?action=imports"
                  className="inline-flex items-center gap-1 text-[0.58rem] font-extrabold uppercase tracking-[0.1em] text-purple hover:underline"
                >
                  Audit log <ArrowUpRight className="size-2.5" />
                </Link>
              }
            />
            <div className="divide-y divide-ink/6">
              {imports.map((entry) => {
                const summary = parseSummary(entry.newValue);
                const isTeam = entry.action === "imports.teams";
                return (
                  <div key={entry.id} className="px-4 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-[0.62rem] font-extrabold text-ink">
                        <Badge tone={isTeam ? "orange" : "purple"}>
                          {isTeam ? "Teams" : "Students"}
                        </Badge>
                        {summary.event ?? "Registry"}
                      </p>
                      <span className="font-mono text-[0.5rem] text-muted">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-[0.56rem] text-muted">
                      {summary.created ?? 0} created · {summary.skipped ?? 0} skipped
                      {entry.user ? ` · ${entry.user.name}` : ""}
                    </p>
                  </div>
                );
              })}
              {imports.length === 0 && (
                <div className="flex items-start gap-2 px-4 py-5 text-[0.62rem] leading-relaxed text-muted">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  No imports have run yet. Upload a template above to create your
                  first batch.
                </div>
              )}
            </div>
          </Panel>

          <div className="rounded-[14px] border border-orange/20 bg-orange/5 p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-orange" />
              <div>
                <p className="text-[0.65rem] font-extrabold text-[#9a4a10]">
                  Duplicate policy
                </p>
                <p className="mt-0.5 text-[0.6rem] leading-relaxed text-[#9a4a10]/80">
                  Existing student IDs and emails are never overwritten. Update an
                  existing record from its profile page instead.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

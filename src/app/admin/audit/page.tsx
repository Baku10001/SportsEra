import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Filter,
  History,
  Search,
  ScrollText,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Panel } from "@/components/ui/surface";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 30;

type AuditSearch = {
  q?: string;
  action?: string;
  entity?: string;
  user?: string;
  page?: string;
};

function actionTone(action: string) {
  if (action.startsWith("score") || action.startsWith("match.complete")) {
    return { tone: "green" as const, label: "Scoring" };
  }
  if (action.startsWith("conflict") || action.includes("cancel")) {
    return { tone: "red" as const, label: "Integrity" };
  }
  if (action.startsWith("schedule") || action.startsWith("fixtures")) {
    return { tone: "orange" as const, label: "Scheduling" };
  }
  if (action.startsWith("registration") || action.startsWith("imports")) {
    return { tone: "purple" as const, label: "Data" };
  }
  return { tone: "muted" as const, label: "System" };
}

function parseJson(value: string | null): Record<string, unknown> | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return { value: parsed };
  } catch {
    return { value };
  }
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<AuditSearch>;
}) {
  await requirePermission("audit.view", "/admin/audit");
  const params = await searchParams;
  const q = params.q?.trim();
  const page = Math.max(1, Number(params.page ?? 1) || 1);

  const where = {
    ...(params.action ? { action: params.action } : {}),
    ...(params.entity ? { entity: params.entity } : {}),
    ...(params.user ? { userId: params.user } : {}),
    ...(q
      ? {
          OR: [
            { action: { contains: q } },
            { entity: { contains: q } },
            { entityId: { contains: q } },
            { user: { name: { contains: q } } },
          ],
        }
      : {}),
  };

  const [entries, total, actions, entities, staff] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
    prisma.auditLog.findMany({
      distinct: ["entity"],
      select: { entity: true },
      orderBy: { entity: "asc" },
    }),
    prisma.user.findMany({
      where: { auditLogs: { some: {} } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(q || params.action || params.entity || params.user);

  const queryString = (nextPage: number) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (params.action) search.set("action", params.action);
    if (params.entity) search.set("entity", params.entity);
    if (params.user) search.set("user", params.user);
    if (nextPage > 1) search.set("page", String(nextPage));
    const value = search.toString();
    return value ? `/admin/audit?${value}` : "/admin/audit";
  };

  return (
    <>
      <AdminPageHeader
        eyebrow="Immutable record"
        title="Audit log"
        description="Every administrative change — scheduling, scoring, registrations, imports and access — with the staff account and before/after values."
        actions={
          <Link
            href="/admin/notifications"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-ink/12 px-4 text-xs font-extrabold text-ink"
          >
            <Activity className="size-3.5" /> Notifications
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Recorded events",
            value: total,
            detail: filtered ? "Matching current filters" : "All time",
            icon: ScrollText,
            accent: "#8B5CF6",
          },
          {
            label: "Distinct actions",
            value: actions.length,
            detail: "Across the tournament",
            icon: History,
            accent: "#0EA5A4",
          },
          {
            label: "Staff involved",
            value: staff.length,
            detail: "Accounts in the record",
            icon: ShieldCheck,
            accent: "#159B60",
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

      <div className="mt-4 rounded-[14px] border border-ink/8 bg-white p-4">
        <form className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search audit log</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search action, entity, ID or staff…"
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper pl-9 pr-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            />
          </label>
          <select
            name="action"
            defaultValue={params.action ?? ""}
            aria-label="Action"
            className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
          >
            <option value="">All actions</option>
            {actions.map((entry) => (
              <option key={entry.action} value={entry.action}>
                {entry.action}
              </option>
            ))}
          </select>
          <select
            name="entity"
            defaultValue={params.entity ?? ""}
            aria-label="Entity"
            className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
          >
            <option value="">All entities</option>
            {entities.map((entry) => (
              <option key={entry.entity} value={entry.entity}>
                {entry.entity}
              </option>
            ))}
          </select>
          <select
            name="user"
            defaultValue={params.user ?? ""}
            aria-label="Staff account"
            className="h-10 w-full rounded-lg border border-ink/12 bg-paper px-2.5 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
          >
            <option value="">All staff</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
            >
              <Filter className="size-3" /> Filter
            </button>
            {filtered && (
              <Link
                href="/admin/audit"
                aria-label="Clear filters"
                className="inline-flex size-10 items-center justify-center rounded-full border border-ink/12 text-muted hover:text-ink"
              >
                <X className="size-3.5" />
              </Link>
            )}
          </div>
        </form>
      </div>

      <div className="mt-4 overflow-hidden rounded-[14px] border border-ink/8 bg-white">
        {entries.length > 0 ? (
          entries.map((entry) => {
            const tone = actionTone(entry.action);
            const previous = parseJson(entry.previousValue);
            const next = parseJson(entry.newValue);
            return (
              <div
                key={entry.id}
                className="border-b border-ink/6 px-4 py-3.5 last:border-0"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink/5 text-muted">
                    <ScrollText className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-ink/[0.04] px-1.5 py-0.5 font-mono text-[0.6rem] font-bold text-ink">
                        {entry.action}
                      </code>
                      <Badge tone={tone.tone}>{tone.label}</Badge>
                      <span className="text-[0.58rem] text-muted">
                        {entry.entity}
                        {entry.entityId ? ` · ${entry.entityId.slice(0, 10)}…` : ""}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.56rem] text-muted">
                      <span className="inline-flex items-center gap-1">
                        {entry.user ? (
                          <>
                            <span className="flex size-4 items-center justify-center rounded-full bg-purple/10 text-[0.42rem] font-bold text-purple">
                              {initials(entry.user.name)}
                            </span>
                            {entry.user.name}
                          </>
                        ) : (
                          <>
                            <UserRound className="size-2.5" /> System
                          </>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="size-2.5" />
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>

                    {(previous || next) && (
                      <details className="group mt-2">
                        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[0.56rem] font-extrabold text-purple hover:underline">
                          <ArrowRight className="size-2.5 transition group-open:rotate-90" />
                          {previous && next
                            ? "Before / after"
                            : previous
                              ? "Previous value"
                              : "Recorded value"}
                        </summary>
                        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                          {previous && (
                            <div className="rounded-lg border border-red/15 bg-red/[0.035] px-3 py-2">
                              <p className="text-[0.5rem] font-extrabold uppercase tracking-[0.1em] text-red">
                                Before
                              </p>
                              <dl className="mt-1 space-y-0.5">
                                {Object.entries(previous).map(([key, value]) => (
                                  <div key={key} className="flex gap-2 text-[0.56rem]">
                                    <dt className="shrink-0 font-mono text-muted">
                                      {key}:
                                    </dt>
                                    <dd className="min-w-0 truncate text-ink/70">
                                      {formatValue(value)}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}
                          {next && (
                            <div className="rounded-lg border border-green/15 bg-green/[0.035] px-3 py-2">
                              <p className="text-[0.5rem] font-extrabold uppercase tracking-[0.1em] text-green">
                                After
                              </p>
                              <dl className="mt-1 space-y-0.5">
                                {Object.entries(next).map(([key, value]) => (
                                  <div key={key} className="flex gap-2 text-[0.56rem]">
                                    <dt className="shrink-0 font-mono text-muted">
                                      {key}:
                                    </dt>
                                    <dd className="min-w-0 truncate text-ink/70">
                                      {formatValue(value)}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}
                        </div>
                      </details>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-4">
            <EmptyState
              title="No audit entries match"
              description="Clear the filters or perform an administrative change to start the record."
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/8 bg-paper px-4 py-3">
          <span className="text-[0.58rem] font-semibold text-muted">
            Page {page} of {pageCount} · {total} entries
          </span>
          <div className="flex items-center gap-1.5">
            {page > 1 ? (
              <Link
                href={queryString(page - 1)}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-ink/12 px-3 text-[0.58rem] font-extrabold text-ink hover:border-ink/30"
              >
                <ArrowLeft className="size-3" /> Newer
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-ink/6 px-3 text-[0.58rem] font-extrabold text-muted/50">
                <ArrowLeft className="size-3" /> Newer
              </span>
            )}
            {page < pageCount ? (
              <Link
                href={queryString(page + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-ink/12 px-3 text-[0.58rem] font-extrabold text-ink hover:border-ink/30"
              >
                Older <ArrowRight className="size-3" />
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-ink/6 px-3 text-[0.58rem] font-extrabold text-muted/50">
                Older <ArrowRight className="size-3" />
              </span>
            )}
          </div>
        </div>
      </div>

      <Panel className="mt-4">
        <div className="flex items-start gap-3 p-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-green/10 text-green">
            <ShieldCheck className="size-4" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-ink">Record policy</p>
            <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
              Audit entries are append-only. Score corrections keep their own
              version history on the match, and every administrative action records
              the staff account, timestamp and changed values.
            </p>
          </div>
        </div>
      </Panel>
    </>
  );
}

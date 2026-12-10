import Link from "next/link";
import {
  BadgeCheck,
  KeyRound,
  LockKeyhole,
  Mail,
  Pencil,
  Plus,
  ShieldCheck,
  ShieldOff,
  UserCog,
  UserRoundCheck,
  Users,
} from "lucide-react";

import {
  createUserAction,
  resetUserPasswordAction,
  toggleUserActiveAction,
  updateUserAction,
} from "@/actions/admin/users";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { ROLE_LABELS, ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { cn, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ROLE_STYLES: Record<string, string> = {
  SUPER_ADMIN: "bg-purple/10 text-purple border-purple/15",
  ORGANIZER: "bg-green/10 text-green border-green/15",
  COORDINATOR: "bg-orange/10 text-[#b3510f] border-orange/20",
  SCOREKEEPER: "bg-ink/[0.04] text-muted border-ink/8",
};

const ROLE_SCOPE: Record<string, string> = {
  SUPER_ADMIN: "Full platform control, staff, settings and every event.",
  ORGANIZER: "All events, scheduling, scoring, imports and reports.",
  COORDINATOR: "Only assigned events, with registration and scheduling access.",
  SCOREKEEPER: "Assigned or unclaimed matches; live scoring only.",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    updated?: string;
  }>;
}) {
  const currentUser = await requirePermission("users.manage", "/admin/users");
  const params = await searchParams;

  const staff = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      createdAt: true,
      _count: {
        select: {
          scorekeepingMatches: true,
          coordinatedEvents: true,
          auditLogs: true,
        },
      },
    },
  });

  const active = staff.filter((member) => member.active).length;
  const admins = staff.filter(
    (member) =>
      member.role === ROLES.SUPER_ADMIN || member.role === ROLES.ORGANIZER
  ).length;
  const scorekeepers = staff.filter(
    (member) => member.role === ROLES.SCOREKEEPER
  ).length;

  return (
    <>
      <AdminPageHeader
        eyebrow="Access control"
        title="Staff & users"
        description="Create staff accounts, scope roles and deactivate access without deleting the audit trail."
        actions={
          <Link
            href="/admin/audit"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-ink/12 px-4 text-xs font-extrabold text-ink"
          >
            <ShieldCheck className="size-3.5" /> Audit log
          </Link>
        }
      />

      {params.error && (
        <div className="mb-4 rounded-xl border border-red/20 bg-red/5 px-4 py-3 text-xs font-semibold text-red">
          {params.error}
        </div>
      )}
      {(params.created || params.updated) && (
        <div className="mb-4 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-xs font-semibold text-green">
          {params.created ?? `Updated ${params.updated}.`}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Staff accounts",
            value: staff.length,
            detail: `${active} active · ${staff.length - active} disabled`,
            icon: Users,
            accent: "#8B5CF6",
          },
          {
            label: "Admins & organizers",
            value: admins,
            detail: "Full event control",
            icon: ShieldCheck,
            accent: "#159B60",
          },
          {
            label: "Scorekeepers",
            value: scorekeepers,
            detail: "Match-level access",
            icon: UserRoundCheck,
            accent: "#F47727",
          },
          {
            label: "Your role",
            value: ROLE_LABELS[currentUser.role] ?? currentUser.role,
            detail: currentUser.email,
            icon: UserCog,
            accent: "#0EA5A4",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-[14px] border border-ink/8 bg-white p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                style={{ background: `${stat.accent}12`, color: stat.accent }}
              >
                <stat.icon className="size-4" />
              </span>
              <span
                className={cn(
                  "numeric font-bold text-ink",
                  typeof stat.value === "string" ? "text-sm" : "text-xl"
                )}
              >
                {stat.value}
              </span>
            </div>
            <p className="mt-3 text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
              {stat.label}
            </p>
            <p className="mt-0.5 truncate text-[0.6rem] text-muted/80">
              {stat.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel>
          <PanelHeader
            title="Staff directory"
            description={`${staff.length} accounts. Deactivated staff keep their historical audit record.`}
          />
          <div className="divide-y divide-ink/6">
            {staff.map((member) => {
              const isSelf = member.id === currentUser.id;
              return (
                <div key={member.id} className="px-4 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-full text-[0.62rem] font-extrabold",
                          member.active
                            ? "bg-purple/10 text-purple"
                            : "bg-ink/5 text-muted"
                        )}
                      >
                        {initials(member.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-ink">
                          {member.name}
                          {isSelf && (
                            <span className="rounded bg-ink/8 px-1.5 py-0.5 text-[0.45rem] font-extrabold uppercase tracking-[0.08em] text-muted">
                              You
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[0.6rem] text-muted">
                          {member.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-1 text-[0.52rem] font-extrabold uppercase tracking-[0.1em]",
                          ROLE_STYLES[member.role]
                        )}
                      >
                        {ROLE_LABELS[member.role] ?? member.role}
                      </span>
                      <Badge tone={member.active ? "green" : "muted"} dot={member.active}>
                        {member.active ? "active" : "disabled"}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 pl-12 text-[0.55rem] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="size-2.5" /> joined{" "}
                      {formatDate(member.createdAt)}
                    </span>
                    {member.role === ROLES.SCOREKEEPER && (
                      <span>{member._count.scorekeepingMatches} matches scored</span>
                    )}
                    {member.role === ROLES.COORDINATOR && (
                      <span>
                        {member._count.coordinatedEvents} event assignments
                      </span>
                    )}
                    <span>{member._count.auditLogs} audit entries</span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-12">
                    <details className="group">
                      <summary className="inline-flex h-7 cursor-pointer list-none items-center gap-1 rounded-full border border-ink/10 px-2.5 text-[0.55rem] font-extrabold text-muted transition hover:border-purple hover:text-purple">
                        <Pencil className="size-2.5" /> Edit
                      </summary>
                      <form
                        action={updateUserAction}
                        className="mt-2 grid gap-2 rounded-lg border border-ink/8 bg-paper p-3 sm:grid-cols-[1fr_1.2fr_0.9fr_auto]"
                      >
                        <input type="hidden" name="userId" value={member.id} />
                        <input
                          name="name"
                          defaultValue={member.name}
                          required
                          aria-label="Full name"
                          className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                        />
                        <input
                          name="email"
                          type="email"
                          defaultValue={member.email}
                          required
                          aria-label="Email"
                          className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                        />
                        <select
                          name="role"
                          defaultValue={member.role}
                          disabled={isSelf}
                          aria-label="Role"
                          className="h-8 rounded-md border border-ink/12 bg-white px-1.5 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple disabled:opacity-60"
                        >
                          {Object.entries(ROLE_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <SubmitButton
                          size="sm"
                          className="h-8 px-3 text-[0.55rem]"
                          pendingLabel="Saving…"
                        >
                          Save
                        </SubmitButton>
                        {isSelf && (
                          <input type="hidden" name="role" value={member.role} />
                        )}
                      </form>
                    </details>

                    <details className="group">
                      <summary className="inline-flex h-7 cursor-pointer list-none items-center gap-1 rounded-full border border-ink/10 px-2.5 text-[0.55rem] font-extrabold text-muted transition hover:border-orange hover:text-orange">
                        <KeyRound className="size-2.5" /> Reset password
                      </summary>
                      <form
                        action={resetUserPasswordAction}
                        className="mt-2 grid gap-2 rounded-lg border border-ink/8 bg-paper p-3 sm:grid-cols-[1fr_1fr_auto]"
                      >
                        <input type="hidden" name="userId" value={member.id} />
                        <input
                          name="password"
                          type="password"
                          minLength={8}
                          required
                          placeholder="New password (8+)"
                          aria-label="New password"
                          autoComplete="new-password"
                          className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                        />
                        <input
                          name="confirmPassword"
                          type="password"
                          minLength={8}
                          required
                          placeholder="Confirm password"
                          aria-label="Confirm password"
                          autoComplete="new-password"
                          className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                        />
                        <SubmitButton
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-[0.55rem]"
                          pendingLabel="Resetting…"
                        >
                          Reset
                        </SubmitButton>
                      </form>
                    </details>

                    {!isSelf && (
                      <form action={toggleUserActiveAction}>
                        <input type="hidden" name="userId" value={member.id} />
                        <input
                          type="hidden"
                          name="active"
                          value={member.active ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className={cn(
                            "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[0.55rem] font-extrabold transition",
                            member.active
                              ? "border-red/20 text-red hover:bg-red hover:text-white"
                              : "border-green/25 text-green hover:bg-green hover:text-white"
                          )}
                        >
                          {member.active ? (
                            <>
                              <ShieldOff className="size-2.5" /> Deactivate
                            </>
                          ) : (
                            <>
                              <BadgeCheck className="size-2.5" /> Reactivate
                            </>
                          )}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Add staff member"
              description="New accounts start active with the selected role."
            />
            <form action={createUserAction} className="space-y-3 p-4">
              <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                Full name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="e.g. Riya Kapoor"
                  className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                />
              </label>
              <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                Email
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="name@astra.arena"
                  className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Role
                  <select
                    name="role"
                    defaultValue={ROLES.SCOREKEEPER}
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-2 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  >
                    {Object.entries(ROLE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Temp password
                  <input
                    name="password"
                    type="password"
                    minLength={8}
                    required
                    autoComplete="new-password"
                    placeholder="8+ characters"
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  />
                </label>
              </div>
              <SubmitButton className="w-full" size="sm" pendingLabel="Creating…">
                <Plus className="size-3.5" /> Create staff account
              </SubmitButton>
              <p className="text-[0.56rem] leading-relaxed text-muted">
                Share the temporary password securely. Staff can change it from
                Settings after signing in.
              </p>
            </form>
          </Panel>

          <Panel>
            <PanelHeader
              title="Role scope"
              description="Server-enforced on every mutation."
            />
            <div className="divide-y divide-ink/6">
              {Object.entries(ROLE_SCOPE).map(([role, scope]) => (
                <div key={role} className="flex items-start gap-2.5 px-4 py-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border",
                      ROLE_STYLES[role]
                    )}
                  >
                    <LockKeyhole className="size-3.5" />
                  </span>
                  <div>
                    <p className="text-[0.64rem] font-extrabold text-ink">
                      {ROLE_LABELS[role]}
                    </p>
                    <p className="mt-0.5 text-[0.58rem] leading-relaxed text-muted">
                      {scope}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <div className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-red/10 text-red">
                <ShieldOff className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">Deactivate, never delete</p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                  Disabling an account immediately blocks sign-in and ends its
                  sessions on the next request. Historical scores, schedules and
                  audit entries remain intact.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

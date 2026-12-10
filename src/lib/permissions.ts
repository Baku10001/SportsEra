import "server-only";

import { redirect } from "next/navigation";

import { getSession, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";

export type Permission =
  | "users.manage"
  | "settings.manage"
  | "events.manage"
  | "events.read"
  | "students.manage"
  | "teams.manage"
  | "registrations.manage"
  | "imports.run"
  | "schedule.manage"
  | "conflicts.override"
  | "fixtures.manage"
  | "scores.manage"
  | "scores.correct"
  | "reports.view"
  | "audit.view";

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  [ROLES.SUPER_ADMIN]: [
    "users.manage",
    "settings.manage",
    "events.manage",
    "events.read",
    "students.manage",
    "teams.manage",
    "registrations.manage",
    "imports.run",
    "schedule.manage",
    "conflicts.override",
    "fixtures.manage",
    "scores.manage",
    "scores.correct",
    "reports.view",
    "audit.view",
  ],
  [ROLES.ORGANIZER]: [
    "events.manage",
    "events.read",
    "students.manage",
    "teams.manage",
    "registrations.manage",
    "imports.run",
    "schedule.manage",
    "conflicts.override",
    "fixtures.manage",
    "scores.manage",
    "scores.correct",
    "reports.view",
    "audit.view",
  ],
  [ROLES.COORDINATOR]: [
    "events.read",
    "students.manage",
    "teams.manage",
    "registrations.manage",
    "imports.run",
    "schedule.manage",
    "reports.view",
  ],
  [ROLES.SCOREKEEPER]: ["scores.manage"],
};

export function hasPermission(
  user: SessionUser | null,
  permission: Permission
): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role]?.includes(permission) ?? false;
}

export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  }
  return user;
}

export async function requireAdmin(nextPath?: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (user.role === ROLES.SCOREKEEPER) redirect("/admin/matches");
  return user;
}

export async function requirePermission(
  permission: Permission,
  nextPath?: string
): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!hasPermission(user, permission)) {
    redirect(
      `/admin${user.role === ROLES.SCOREKEEPER ? "/matches" : ""}?error=${encodeURIComponent(
        "You do not have permission to do that."
      )}`
    );
  }
  return user;
}

export async function requireRole(
  roles: string[],
  nextPath?: string
): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!roles.includes(user.role)) {
    redirect(
      `/admin${user.role === ROLES.SCOREKEEPER ? "/matches" : ""}?error=${encodeURIComponent(
        "You do not have permission to view that area."
      )}`
    );
  }
  return user;
}

export async function canManageEvent(
  user: SessionUser,
  eventId: string
): Promise<boolean> {
  if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.ORGANIZER) return true;
  if (user.role !== ROLES.COORDINATOR) return false;
  const assignment = await prisma.eventCoordinator.findUnique({
    where: { eventId_userId: { eventId, userId: user.id } },
  });
  return Boolean(assignment);
}

export async function requireEventAccess(eventId: string): Promise<{
  user: SessionUser;
  event: { id: string; name: string; slug: string };
}> {
  const user = await requireAdmin();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, name: true, slug: true },
  });
  if (!event) redirect("/admin/events?error=Event%20not%20found");
  if (!(await canManageEvent(user, eventId))) {
    redirect("/admin/events?error=You%20are%20not%20assigned%20to%20that%20event");
  }
  return { user, event };
}

export async function requireMatchAccess(matchId: string) {
  const user = await requireUser(`/admin/matches/${matchId}`);
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      eventId: true,
      scorekeeperId: true,
      event: { select: { name: true, slug: true } },
    },
  });
  if (!match) redirect("/admin/matches?error=Match%20not%20found");

  const isAdmin =
    user.role === ROLES.SUPER_ADMIN || user.role === ROLES.ORGANIZER;
  const isCoordinator = await canManageEvent(user, match.eventId);
  const isAssignedScorekeeper =
    user.role === ROLES.SCOREKEEPER && match.scorekeeperId === user.id;
  const isUnassignedScorekeeper =
    user.role === ROLES.SCOREKEEPER && match.scorekeeperId === null;

  if (!isAdmin && !isCoordinator && !isAssignedScorekeeper && !isUnassignedScorekeeper) {
    redirect("/admin/matches?error=You%20do%20not%20have%20access%20to%20that%20match");
  }

  return { user, match };
}

export function isSuperAdmin(user: SessionUser | null): boolean {
  return user?.role === ROLES.SUPER_ADMIN;
}

export function canManageUsers(user: SessionUser | null): boolean {
  return hasPermission(user, "users.manage");
}

export function canManagePlatform(user: SessionUser | null): boolean {
  return hasPermission(user, "events.manage");
}

export function canScore(user: SessionUser | null): boolean {
  return hasPermission(user, "scores.manage");
}

export function canEditMatches(user: SessionUser | null): boolean {
  return hasPermission(user, "schedule.manage");
}

export function isAdminRole(role: string): boolean {
  return role !== ROLES.SCOREKEEPER;
}

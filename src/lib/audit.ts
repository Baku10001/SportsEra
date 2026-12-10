import "server-only";

import { prisma } from "@/lib/prisma";

function safeJson(value: unknown): string | null {
  if (value === undefined) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export async function logAudit(input: {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        previousValue: safeJson(input.previousValue),
        newValue: safeJson(input.newValue),
      },
    });
  } catch (error) {
    console.error("audit log failed", error);
  }
}

export async function notifyUser(input: {
  userId?: string | null;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        userId: input.userId ?? null,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
      },
    });
  } catch (error) {
    console.error("notification failed", error);
  }
}

import Link from "next/link";
import {
  ArrowUpRight,
  CheckCheck,
  Megaphone,
  UserRound,
} from "lucide-react";

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/admin/notifications";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/surface";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; error?: string; read?: string }>;
}) {
  const user = await requireUser("/admin/notifications");
  const params = await searchParams;
  const unreadOnly = params.filter === "unread";

  const [notifications, unreadCount, totalCount] = await Promise.all([
    prisma.notification.findMany({
      where: {
        OR: [{ userId: user.id }, { userId: null }],
        ...(unreadOnly ? { read: false } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.notification.count({
      where: { read: false, OR: [{ userId: user.id }, { userId: null }] },
    }),
    prisma.notification.count({
      where: { OR: [{ userId: user.id }, { userId: null }] },
    }),
  ]);

  return (
    <>
      <AdminPageHeader
        eyebrow="Operations inbox"
        title="Notifications"
        description="Assignment alerts, schedule changes and tournament announcements addressed to you or the whole operations team."
        actions={
          unreadCount > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
              >
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            </form>
          ) : undefined
        }
      />

      {params.error && (
        <div className="mb-4 rounded-xl border border-red/20 bg-red/5 px-4 py-3 text-xs font-semibold text-red">
          {params.error}
        </div>
      )}
      {params.read && (
        <div className="mb-4 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-xs font-semibold text-green">
          All notifications marked as read.
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-ink/8 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Link
            href="/admin/notifications"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[0.62rem] font-extrabold transition",
              !unreadOnly
                ? "bg-ink text-white"
                : "border border-ink/10 text-muted hover:text-ink"
            )}
          >
            All
            <span className="numeric text-[0.55rem] opacity-70">{totalCount}</span>
          </Link>
          <Link
            href="/admin/notifications?filter=unread"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[0.62rem] font-extrabold transition",
              unreadOnly
                ? "bg-ink text-white"
                : "border border-ink/10 text-muted hover:text-ink"
            )}
          >
            Unread
            <span className="numeric text-[0.55rem] opacity-70">{unreadCount}</span>
          </Link>
        </div>
        <p className="text-[0.6rem] text-muted">
          Notifications are kept for the tournament record.
        </p>
      </div>

      <div className="overflow-hidden rounded-[14px] border border-ink/8 bg-white">
        {notifications.length > 0 ? (
          notifications.map((notification) => {
            const isGlobal = notification.userId === null;
            return (
              <div
                key={notification.id}
                className={cn(
                  "border-b border-ink/6 px-4 py-3.5 last:border-0",
                  !notification.read && "bg-purple/[0.025]"
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                      isGlobal
                        ? "bg-orange/10 text-orange"
                        : "bg-purple/10 text-purple"
                    )}
                  >
                    {isGlobal ? (
                      <Megaphone className="size-4" />
                    ) : (
                      <UserRound className="size-4" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          "text-xs font-extrabold",
                          notification.read ? "text-ink/65" : "text-ink"
                        )}
                      >
                        {notification.title}
                      </p>
                      {!notification.read && (
                        <span className="size-1.5 rounded-full bg-purple" />
                      )}
                      <Badge tone={isGlobal ? "orange" : "purple"}>
                        {isGlobal ? "Team broadcast" : "Personal"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[0.66rem] leading-relaxed text-muted">
                      {notification.message}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-mono text-[0.5rem] uppercase tracking-[0.1em] text-muted/70">
                        {formatDateTime(notification.createdAt)}
                      </span>
                      {notification.link && (
                        <Link
                          href={notification.link}
                          className="inline-flex items-center gap-1 text-[0.58rem] font-extrabold text-purple hover:underline"
                        >
                          Open <ArrowUpRight className="size-2.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {!notification.read && (
                    <form action={markNotificationReadAction}>
                      <input
                        type="hidden"
                        name="notificationId"
                        value={notification.id}
                      />
                      <button
                        type="submit"
                        aria-label={`Mark ${notification.title} as read`}
                        title="Mark as read"
                        className="flex size-8 items-center justify-center rounded-full border border-ink/10 text-muted transition hover:border-green hover:text-green"
                      >
                        <CheckCheck className="size-3.5" />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-4">
            <EmptyState
              title={
                unreadOnly ? "You're all caught up" : "No notifications yet"
              }
              description={
                unreadOnly
                  ? "Every notification addressed to you has been read."
                  : "Assignment alerts and tournament announcements will appear here."
              }
            />
          </div>
        )}
      </div>
    </>
  );
}

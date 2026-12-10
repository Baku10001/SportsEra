import type { Metadata } from "next";

import { AdminShell } from "@/components/admin/shell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { navigationForRole } from "@/lib/navigation";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: {
    default: "Control Room",
    template: "%s · ASTRA ARENA Admin",
  },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSession();
  if (!user) redirect("/login?next=/admin");

  const unread = await prisma.notification.count({
    where: {
      read: false,
      OR: [{ userId: user.id }, { userId: null }],
    },
  });

  return (
    <AdminShell
      user={user}
      groups={navigationForRole(user.role)}
      notificationCount={unread}
    >
      {children}
    </AdminShell>
  );
}

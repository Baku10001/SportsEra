"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/permissions";

export async function markNotificationReadAction(formData: FormData) {
  const user = await requireUser("/admin/notifications");
  const notificationId = String(formData.get("notificationId") ?? "");
  if (!notificationId) {
    redirect("/admin/notifications?error=Notification%20not%20found");
  }

  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, userId: true },
  });
  if (!notification || (notification.userId && notification.userId !== user.id)) {
    redirect("/admin/notifications?error=Notification%20not%20found");
  }

  await prisma.notification.update({
    where: { id: notificationId },
    data: { read: true },
  });

  revalidatePath("/admin/notifications");
  revalidatePath("/admin", "layout");
}

export async function markAllNotificationsReadAction() {
  const user = await requireUser("/admin/notifications");
  await prisma.notification.updateMany({
    where: {
      read: false,
      OR: [{ userId: user.id }, { userId: null }],
    },
    data: { read: true },
  });
  revalidatePath("/admin/notifications");
  revalidatePath("/admin", "layout");
  redirect("/admin/notifications?read=1");
}

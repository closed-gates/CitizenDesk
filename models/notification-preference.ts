// MODEL: per-user notification preferences and push device rows.
import { prisma } from "@/lib/db";

export async function getNotificationPreference(userId: string) {
  return (
    (await prisma.notificationPreference.findUnique({ where: { userId } })) ?? {
      userId,
      pushEnabled: true,
      timezone: "Asia/Dhaka",
      sendHour: 9,
      quietStartMinute: null as number | null,
      quietEndMinute: null as number | null,
      emailExpiryFallback: false,
      updatedAt: new Date(0),
    }
  );
}

export async function upsertNotificationPreference(
  userId: string,
  input: {
    pushEnabled: boolean;
    timezone: string;
    sendHour: number;
    quietStartMinute: number | null;
    quietEndMinute: number | null;
    emailExpiryFallback: boolean;
  },
) {
  const sendHour = Math.min(23, Math.max(0, Math.trunc(input.sendHour)));
  const timezone = input.timezone.trim() || "Asia/Dhaka";
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...input, sendHour, timezone },
    update: { ...input, sendHour, timezone },
  });
}

export async function listPushSubscriptions(userId: string) {
  return prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, userAgent: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function savePushSubscription(input: {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string | null;
}) {
  return prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: {
      userId: input.userId,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      userAgent: input.userAgent ?? null,
    },
    update: {
      userId: input.userId,
      p256dh: input.p256dh,
      auth: input.auth,
      userAgent: input.userAgent ?? null,
    },
  });
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  return prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

export async function deleteAllPushSubscriptions(userId: string) {
  return prisma.pushSubscription.deleteMany({ where: { userId } });
}

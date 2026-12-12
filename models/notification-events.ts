// MODEL: enqueue helpers for domain events after a successful DB commit.
import { cancelInAppScheduledForSource } from "./in-app-notification";
import { enqueueNotification, cancelOutboxForCycle } from "./notification-outbox";
import { appointmentInstant, appointmentReminderDue, allowsChannel } from "./notification-rules";
import { prisma } from "@/lib/db";

async function recipientName(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { name: true, email: true } });
  return { name: profile?.name ?? "Citizen", email: profile?.email ?? "" };
}

export async function notifyFormAccepted(input: {
  userId: string;
  applicationId: string;
  serviceName: string;
  formSlug: string;
}) {
  const user = await recipientName(input.userId);
  return enqueueNotification({
    userId: input.userId,
    channel: "EMAIL",
    notificationType: "FORM_ACCEPTED",
    sourceKind: "application",
    sourceId: input.applicationId,
    dueAt: new Date(),
    payload: {
      user_name: user.name,
      service_name: input.serviceName,
      form_slug: input.formSlug,
      application_status: "Approved",
      email: user.email,
    },
    templateKey: "FORM_ACCEPTED",
  });
}

export async function notifyApplicationSubmitted(input: {
  userId: string;
  applicationId: string;
  serviceName: string;
  formSlug: string;
}) {
  return enqueueNotification({
    userId: input.userId,
    channel: "PUSH",
    notificationType: "APPLICATION_SUBMITTED",
    sourceKind: "application",
    sourceId: input.applicationId,
    dueAt: new Date(),
    payload: { title: "Application submitted", body: input.serviceName, form_slug: input.formSlug },
  });
}

export async function notifyPaymentSuccessful(input: {
  userId: string;
  paymentId: string;
  amount: string;
  currency: string;
  serviceNames: string;
}) {
  const user = await recipientName(input.userId);
  return enqueueNotification({
    userId: input.userId,
    channel: "EMAIL",
    notificationType: "PAYMENT_SUCCESSFUL",
    sourceKind: "payment",
    sourceId: input.paymentId,
    dueAt: new Date(),
    payload: {
      user_name: user.name,
      amount: input.amount,
      currency: input.currency,
      service_names: input.serviceNames,
      email: user.email,
    },
    templateKey: "PAYMENT_SUCCESSFUL",
  });
}

export async function notifyPaymentPendingOrFailed(input: {
  userId: string;
  paymentId: string;
  kind: "PAYMENT_PENDING" | "PAYMENT_FAILED";
  detail: string;
}) {
  return enqueueNotification({
    userId: input.userId,
    channel: "PUSH",
    notificationType: input.kind,
    sourceKind: "payment",
    sourceId: `${input.paymentId}:${input.kind}`,
    dueAt: new Date(),
    payload: { title: input.kind === "PAYMENT_PENDING" ? "Payment pending" : "Payment failed", body: input.detail },
  });
}

export async function notifyAppointmentLifecycle(input: {
  userId: string;
  appointmentId: string;
  kind: "APPOINTMENT_CONFIRMED" | "APPOINTMENT_RESCHEDULED" | "APPOINTMENT_CANCELLED";
  serviceName: string;
  officeName: string;
  visitOn: string;
  slotStart: string;
  timezone?: string;
  confirmedAt?: Date;
}) {
  const user = await recipientName(input.userId);
  const timezone = input.timezone ?? "Asia/Dhaka";
  await cancelOutboxForCycle(input.appointmentId, [
    "APPOINTMENT_REMINDER_24H",
    "APPOINTMENT_REMINDER_2H",
    "APPOINTMENT_CONFIRMED",
    "APPOINTMENT_RESCHEDULED",
  ]);
  await cancelInAppScheduledForSource(input.userId, "appointment", input.appointmentId);

  await enqueueNotification({
    userId: input.userId,
    channel: "EMAIL",
    notificationType: input.kind,
    sourceKind: "appointment",
    sourceId: `${input.appointmentId}:${input.kind}`,
    cycleId: input.appointmentId,
    dueAt: new Date(),
    payload: {
      user_name: user.name,
      service_name: input.serviceName,
      appointment_date: input.visitOn,
      appointment_time: input.slotStart,
      office_name: input.officeName,
      email: user.email,
      visitAt: undefined,
    },
    templateKey: input.kind,
  });

  if (input.kind === "APPOINTMENT_CANCELLED") return;

  const confirmedAt = input.confirmedAt ?? new Date();
  const visitAt = appointmentInstant(input.visitOn, input.slotStart, timezone);
  for (const hours of [24, 2] as const) {
    const type = hours === 24 ? "APPOINTMENT_REMINDER_24H" : "APPOINTMENT_REMINDER_2H";
    if (!allowsChannel(type, "EMAIL")) continue;
    const dueAt = appointmentReminderDue(input.visitOn, input.slotStart, hours, timezone, confirmedAt);
    if (!dueAt) continue;
    await enqueueNotification({
      userId: input.userId,
      channel: "EMAIL",
      notificationType: type,
      sourceKind: "appointment",
      sourceId: `${input.appointmentId}:${type}`,
      cycleId: input.appointmentId,
      dueAt,
      payload: {
        user_name: user.name,
        service_name: input.serviceName,
        appointment_date: input.visitOn,
        appointment_time: input.slotStart,
        office_name: input.officeName,
        email: user.email,
        visitAt: visitAt?.toISOString() ?? null,
      },
      templateKey: type,
    });
  }
}

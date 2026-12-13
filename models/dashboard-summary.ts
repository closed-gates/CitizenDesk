// MODEL: pure helpers that turn real application and clock data into dashboard cards.
// No sample numbers — a new account with no rows yields zeros and empty lists.

import type { AfterApproval, Status } from "./application-workflow";

export type ApplicationTone = "ok" | "action" | "waiting";

export type ApplicationCardSummary = {
  progress: number;
  nextStep: string;
  tone: ApplicationTone;
  statusLabel: string;
  active: boolean;
};

export function greetingForHour(hour: number): "Good morning" | "Good afternoon" | "Good evening" {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function hourInDhaka(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  return Number(parts.find((part) => part.type === "hour")?.value ?? "0");
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function applicationCardSummary(input: {
  status: Status;
  afterApproval: AfterApproval | null;
  visitDate: Date | null;
  readyBy: Date | null;
}): ApplicationCardSummary {
  const { status, afterApproval, visitDate, readyBy } = input;

  if (status === "DRAFT") {
    return {
      progress: 25,
      nextStep: "Continue filling the form",
      tone: "action",
      statusLabel: "Draft",
      active: true,
    };
  }

  if (status === "REJECTED") {
    return {
      progress: 45,
      nextStep: "Fix the form and submit again",
      tone: "action",
      statusLabel: "Action needed",
      active: true,
    };
  }

  if (status === "SUBMITTED") {
    return {
      progress: 60,
      nextStep: "Submitted for document review",
      tone: "waiting",
      statusLabel: "Waiting for review",
      active: true,
    };
  }

  if (afterApproval === "OFFICE_VISIT" && !visitDate) {
    return {
      progress: 80,
      nextStep: "Book your office visit",
      tone: "action",
      statusLabel: "Action needed",
      active: true,
    };
  }

  if (afterApproval === "OFFICE_VISIT" && visitDate) {
    return {
      progress: 90,
      nextStep: "Office visit scheduled",
      tone: "ok",
      statusLabel: "Approved",
      active: true,
    };
  }

  if (afterApproval === "READY_BY_DATE") {
    const ready = readyBy
      ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(readyBy)
      : null;
    return {
      progress: 100,
      nextStep: ready ? `Documents ready by ${ready}` : "Approved — no visit needed",
      tone: "ok",
      statusLabel: "Approved",
      active: false,
    };
  }

  return {
    progress: 100,
    nextStep: "Approved",
    tone: "ok",
    statusLabel: "Approved",
    active: false,
  };
}

export function calendarParts(isoDate: string): { month: string; day: string } {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return {
    month: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(date).toUpperCase(),
    day: new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" }).format(date),
  };
}

export function renewalOverview(
  documents: { id: string; title: string; expiryOn: Date; serviceSlug?: string | null }[],
  today: string,
) {
  const todayUtc = Date.parse(today + "T00:00:00Z");
  const ordered = documents.map(({ id, title, expiryOn, serviceSlug }) => {
    const date = expiryOn.toISOString().slice(0, 10);
    const daysUntil = (Date.parse(date + "T00:00:00Z") - todayUtc) / 86_400_000;
    return { id, title, expiryOn: date, daysUntil, serviceSlug: serviceSlug ?? null };
  }).sort((left, right) => left.daysUntil - right.daysUntil || left.title.localeCompare(right.title) || left.id.localeCompare(right.id));

  return {
    overdue: ordered.filter(document => document.daysUntil < 0).length,
    upcoming: ordered.filter(document => document.daysUntil >= 0).slice(0, 5),
  };
}

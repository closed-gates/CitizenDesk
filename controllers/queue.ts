import { notFound } from "next/navigation";
import { readQueue } from "@/models/office-queue";
import { canOpenAppointments } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadQueue(params: Promise<{ history?: string; office?: string }>) {
  const profile = await requireProfile();
  if (!canOpenAppointments(profile)) notFound();
  const { history, office } = await params;
  const queue = await readQueue(profile, history === "1");
  const selectedOffice = queue.offices.find(o => o.id === office) ?? queue.offices[0];
  return { viewer: { name: profile.name, role: profile.role }, queue, selectedOffice };
}
export type QueueData = Awaited<ReturnType<typeof loadQueue>>["queue"];


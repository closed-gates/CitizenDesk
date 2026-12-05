"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { feeScheduleForm, feeScheduleSchema } from "@/models/fee-schedule-rules";
import { deleteManagedFeeSchedule, saveManagedFeeSchedule } from "@/models/fee-schedules";
import { requireFeeManager } from "./fee-manage";

export async function changeFeeSchedule(_previous: string, data: FormData): Promise<string> {
  const { scope } = await requireFeeManager();
  const intent = data.get("intent");
  const slug = String(data.get("slug") ?? "");
  try {
    if (intent === "delete") {
      if (!await deleteManagedFeeSchedule(slug, scope)) return "This fee schedule is unavailable in your department.";
    } else {
      if (intent !== "create" && intent !== "edit") return "Choose an action.";
      const parsed = feeScheduleSchema.safeParse(feeScheduleForm(data));
      if (!parsed.success) return parsed.error.issues[0].message;
      if (!await saveManagedFeeSchedule(parsed.data, intent === "create", scope)) return "Choose a published service in your department.";
    }
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P2002" || code === "P2014") return "This service already has a fee schedule. Edit its existing schedule.";
    if (code === "P2025") return "This fee schedule is no longer available in your department.";
    return "The fee schedule could not be changed. Please try again.";
  }
  revalidatePath("/fees", "layout");
  redirect("/fees/manage");
}

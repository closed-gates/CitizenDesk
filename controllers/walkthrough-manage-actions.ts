"use server";
// CONTROLLER: create, update and delete walkthrough guides. Every export is a public endpoint.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveCatalogEntry } from "@/models/service-form";
import { parseWalkthroughDraft } from "@/models/walkthrough";
import { deleteWalkthroughRecord, saveWalkthroughRecord } from "@/models/walkthrough-record";
import { buildWalkthroughService } from "@/models/walkthrough-service";
import { requireWalkthroughManager } from "./walkthrough-manage";

function refresh(slug?: string) {
  // The whole guide section, so a citizen opening the list or a guide sees this save immediately.
  revalidatePath("/walkthrough", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/directory", "layout");
  revalidatePath("/forms", "layout");
  if (slug) revalidatePath(`/walkthrough/${slug}`);
}

export async function saveWalkthroughGuide(_previous: string, data: FormData): Promise<string> {
  const { scope } = await requireWalkthroughManager();
  const creating = data.get("intent") === "create";
  if (!creating && data.get("intent") !== "edit") return "Choose an action.";

  let input: unknown;
  try {
    input = JSON.parse(String(data.get("guide") ?? ""));
  } catch {
    return "Check the guide and try saving again.";
  }

  const record = input && typeof input === "object" ? (input as Record<string, unknown>) : null;
  let newService = null;
  if (creating && record?.newService) {
    const built = buildWalkthroughService(record.newService, {
      summary: typeof record.intro === "string" ? record.intro : "",
      sourceUrl: typeof record.sourceUrl === "string" ? record.sourceUrl : "",
      sourceLabel: typeof record.sourceLabel === "string" ? record.sourceLabel : "",
    }, scope);
    if (!built.ok) return built.error;
    record.slug = built.data.slug;
    newService = built.data;
  }

  const parsed = parseWalkthroughDraft(input);
  if (!parsed.ok) return parsed.error;

  try {
    if (newService && !(await saveCatalogEntry(newService, true, scope))) {
      return "You can only add a service in your department.";
    }
    const saved = await saveWalkthroughRecord(parsed.data, creating, scope);
    if (!saved) return "That service is not in your department, or it has no published form.";
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return newService
        ? "A service with this name already exists. Choose it from the list, or use a different name."
        : "This service already has a walkthrough.";
    }
    throw error;
  }

  refresh(parsed.data.slug);
  redirect(`/walkthrough/${parsed.data.slug}`);
}

export async function deleteWalkthroughGuide(data: FormData) {
  const { scope } = await requireWalkthroughManager();
  const slug = String(data.get("slug") ?? "");
  const removed = await deleteWalkthroughRecord(slug, scope);
  refresh(slug);
  if (!removed) redirect("/walkthrough/manage?error=1");
  redirect("/walkthrough/manage");
}

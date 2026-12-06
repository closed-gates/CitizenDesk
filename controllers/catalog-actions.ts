"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { catalogEntry } from "@/models/catalog-rules";
import { saveCatalogEntry, withdrawCatalogEntry } from "@/models/service-form";
import { requireCatalogManager } from "./catalog";

export async function changeService(_previous: string, data: FormData): Promise<string> {
  const { scope } = await requireCatalogManager();
  const slug = String(data.get("slug") ?? "");
  const intent = data.get("intent");
  if (intent === "delete") {
    if (!(await withdrawCatalogEntry(slug, scope))) return "This service is unavailable in your department.";
  } else {
    if (intent !== "create" && intent !== "edit") return "Choose an action.";
    let input;
    try { input = JSON.parse(String(data.get("entry"))); }
    catch { return "Check the form settings and try saving again."; }
    const result = catalogEntry.safeParse(input);
    if (!result.success) {
      const issue = result.error.issues[0];
      return [issue.path.join(" → "), issue.message].filter(Boolean).join(" — ");
    }
    if (result.data.slug !== slug) return "The service URL cannot change.";
    try {
      if (!await saveCatalogEntry(result.data, intent === "create", scope)) return "Choose your own employee department.";
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "P2002") return "This URL already belongs to a service. Choose another URL.";
      if (code === "P2025") return "This service is unavailable in your department.";
      throw error;
    }
  }
  for (const path of ["/forms", "/directory", "/checklist", "/dashboard", "/walkthrough", "/applications", "/vault"])
    revalidatePath(path, "layout");
  redirect("/forms/manage");
}

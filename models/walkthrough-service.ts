// MODEL: a service created from the walkthrough editor when it is not already in the list.
// Import-free so `npm test` can run it directly.
import { todayInDhaka } from "./application-workflow.ts";
import { catalogEntry, type CatalogEntry } from "./catalog-rules.ts";

type Result = { ok: true; data: CatalogEntry } | { ok: false; error: string };

export function serviceSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

// Builds a published service from the new-service fields on the add-walkthrough form.
// The guide's introduction and official source become the service summary and source.
export function buildWalkthroughService(
  raw: unknown,
  details: { summary: string; sourceUrl: string; sourceLabel: string },
  scope: string | null,
  today = todayInDhaka(),
): Result {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Enter a name for the new service." };
  const input = raw as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const slug = serviceSlug(name);
  if (!slug || slug === "manage") return { ok: false, error: "Use a service name with letters or numbers." };

  const requested = typeof input.department === "string" ? input.department.trim() : "";
  if (scope !== null && requested && requested !== scope) {
    return { ok: false, error: "You can only add a service in your department." };
  }
  const department = scope ?? requested;
  const category = typeof input.category === "string" ? input.category.trim() : "";
  const summary = details.summary.trim();
  const sourceUrl = details.sourceUrl.trim();
  const sourceLabel = details.sourceLabel.trim() || name;
  const source = { label: sourceLabel, url: sourceUrl, official: true as const };

  const parsed = catalogEntry.safeParse({
    slug,
    name,
    agency: sourceLabel,
    summary,
    category,
    sourceUrl,
    verifiedAt: null,
    sourceLinks: [],
    department,
    definition: {
      title: name,
      summary,
      source: { ...source, checkedOn: today },
      documentsSource: source,
      sections: [
        {
          title: "Application",
          fields: [{ key: "applicantName", label: "Full name", type: "text", required: true }],
        },
      ],
      documents: [],
    },
  });
  if (!parsed.success) return { ok: false, error: serviceError(parsed.error.issues[0]) };
  return { ok: true, data: parsed.data };
}

function serviceError(issue: { message: string; path: PropertyKey[] } | undefined) {
  const field = issue?.path.join(".") ?? "";
  if (field.includes("url") || field === "sourceUrl") {
    return "Enter an official source address that starts with http:// or https://.";
  }
  if (field === "category") return "Choose a category for the new service.";
  if (field === "department") return "Choose a department for the new service.";
  if (field === "summary" || field.endsWith("summary")) return "Write an introduction. It is also the service summary.";
  return "Check the new service and try again.";
}

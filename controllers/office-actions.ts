"use server";
// CONTROLLER: Server Actions for office geocoding, Geoapify routing, and office management.
// Every export is a public endpoint and re-checks the session and role.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { geocodeAddress, getGeoapifyRoute, reverseGeocodeCoords, type RouteGuidance, type RouteMode } from "@/lib/geoapify";
import { deleteManagedOffice, findOfficeById, saveManagedOffice } from "@/models/office";
import { officeInputSchema, parseClosedDates, WEEKDAYS } from "@/models/office-rules";
import { officeManagementScope } from "@/models/roles";
import { requireProfile } from "./session";

export type OriginLookupState = {
  origin?: { lat: number; lon: number; label: string };
  error?: string;
} | null;

export type RouteLookupState = {
  officeId?: string;
  route?: RouteGuidance;
  error?: string;
} | null;

export async function geocodeOriginAction(
  _prev: OriginLookupState,
  formData: FormData,
): Promise<OriginLookupState> {
  await requireProfile();
  const query = String(formData.get("location") ?? "");
  const result = await geocodeAddress(query);
  if (!result.ok) return { error: result.error };
  return {
    origin: {
      lat: result.data.lat,
      lon: result.data.lon,
      label: result.data.formatted,
    },
  };
}

export async function routeToOfficeAction(
  _prev: RouteLookupState,
  formData: FormData,
): Promise<RouteLookupState> {
  await requireProfile();
  const officeId = String(formData.get("officeId") ?? "");
  const fromLat = Number(formData.get("fromLat"));
  const fromLon = Number(formData.get("fromLon"));
  const rawMode = String(formData.get("mode") ?? "drive");
  const mode: RouteMode = rawMode === "walk" || rawMode === "transit" ? rawMode : "drive";

  const office = await findOfficeById(officeId);
  if (!office) return { officeId, error: "This office is no longer listed." };
  if (office.latitude === null || office.longitude === null) {
    return {
      officeId,
      error: "This office does not have verified coordinates yet. Use the external directions link instead.",
    };
  }

  const route = await getGeoapifyRoute(
    { lat: fromLat, lon: fromLon },
    { lat: office.latitude, lon: office.longitude },
    mode,
  );
  if (!route.ok) return { officeId, error: route.error };
  return { officeId, route: route.data };
}

export async function geocodeOfficeAddressAction(address: string, city: string) {
  const profile = await requireProfile();
  if (officeManagementScope(profile) === undefined) {
    return { ok: false as const, error: "You do not have permission to manage offices." };
  }
  const combined = [address.trim(), city.trim()].filter(Boolean).join(", ");
  return geocodeAddress(combined);
}

export async function reverseGeocodeOfficeAction(lat: number, lon: number) {
  const profile = await requireProfile();
  if (officeManagementScope(profile) === undefined) {
    return { ok: false as const, error: "You do not have permission to manage offices." };
  }
  return reverseGeocodeCoords(lat, lon);
}

export async function saveOfficeAction(_prev: string, formData: FormData): Promise<string> {
  const profile = await requireProfile();
  const scope = officeManagementScope(profile);
  if (scope === undefined) return "You do not have permission to manage offices.";

  const officeId = String(formData.get("officeId") ?? "").trim() || null;
  const intent = String(formData.get("intent") ?? "");

  if (intent === "delete") {
    if (!officeId) return "Choose an office to delete.";
    const deleted = await deleteManagedOffice(officeId, scope);
    if (!deleted.ok) return deleted.error;
    revalidatePath("/offices", "layout");
    redirect("/offices/manage");
  }

  if (intent !== "create" && intent !== "edit") return "Choose an action.";

  const weeklyHours = Object.fromEntries(
    WEEKDAYS.map(([key]) => [key, String(formData.get(`hours_${key}`) ?? "")]),
  );

  const parsed = officeInputSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    department: String(formData.get("department") ?? ""),
    handlesDepartmentServices: formData.has("handlesDepartmentServices"),
    serviceSlugs: formData.getAll("serviceSlugs").filter((v): v is string => typeof v === "string"),
    address: String(formData.get("address") ?? ""),
    city: String(formData.get("city") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    website: String(formData.get("website") ?? ""),
    latitude: formData.get("latitude") ?? "",
    longitude: formData.get("longitude") ?? "",
    weeklyHours,
    holidayClosures: String(formData.get("holidayClosures") ?? ""),
    closedDates: parseClosedDates(String(formData.get("closedDates") ?? "").split("\n")),
    slotCapacity: formData.get("slotCapacity") ?? "",
    sourceUrl: String(formData.get("sourceUrl") ?? ""),
    verifiedAt: formData.get("verifiedAt") ?? "",
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return [issue.path.join(" → "), issue.message].filter(Boolean).join(" — ");
  }

  const saved = await saveManagedOffice(parsed.data, intent === "edit" ? officeId : null, scope);
  if (!saved.ok) return saved.error;

  revalidatePath("/offices", "layout");
  redirect("/offices/manage");
}

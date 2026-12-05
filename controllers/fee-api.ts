import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/server";
import { findProfile } from "@/models/profile";
import { parseFeeInput, parseFeeSelection, penaltyPeriods } from "@/models/fee-calculation";
import { feeScheduleSchema } from "@/models/fee-schedule-rules";
import { createCombinedFeeEstimate, listFeeSchedules, listOwnFeeEstimates, deleteOwnFeeEstimate } from "@/models/fees";
import { deleteManagedFeeSchedule, getManagedFeeSchedule, listManagedFeeServices, saveManagedFeeSchedule } from "@/models/fee-schedules";
import { canSaveProgress, catalogScope } from "@/models/roles";

const json = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "no-store" },
});

async function apiProfile() {
  await connection();
  const { data } = await auth.getSession();
  return data?.user ? findProfile(data.user.id) : null;
}
function validOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
function apiError(error: unknown) {
  const code = (error as { code?: string }).code;
  if (code === "P2002" || code === "P2014") return json({ error: "This service already has a fee schedule." }, 409);
  if (code === "P2025") return json({ error: "Fee schedule not found in your department." }, 404);
  return json({ error: "The fee service is unavailable. Please try again." }, 503);
}

export async function getFeeOptions() {
  try {
    const profile = await apiProfile();
    if (!profile) return json({ error: "Sign in and complete account setup." }, 401);
    return json({ services: await listFeeSchedules(), periods: penaltyPeriods });
  } catch (error) { return apiError(error); }
}

export async function postFeeEstimate(request: Request) {
  if (!validOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  let value;
  try { value = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  const multiple = !!value && typeof value === "object" && "services" in value;
  const single = multiple ? null : parseFeeInput(value);
  const input = multiple ? parseFeeSelection(value) : single ? { ...single, services: [single.service] } : null;
  if (!input) return json({ error: "Select services and enter a valid processing speed, age and penalty period." }, 400);
  try {
    const profile = await apiProfile();
    if (!profile) return json({ error: "Sign in and complete account setup." }, 401);
    const estimate = await createCombinedFeeEstimate(input, canSaveProgress(profile) ? profile.userId : null);
    if (!estimate) return json({ error: "A selected service has no available fee schedule." }, 409);
    revalidatePath("/fees");
    return json(multiple ? estimate : estimate.estimates[0]);
  } catch (error) { return apiError(error); }
}


export async function feeScheduleCollection(request: Request) {
  try {
    if (request.method !== "GET" && !validOrigin(request)) return json({ error: "Invalid request origin." }, 403);
    const profile = await apiProfile();
    if (!profile) return json({ error: "Sign in and complete account setup." }, 401);
    const scope = catalogScope(profile);
    if (scope === undefined) return json({ error: "Fee management requires an active admin or approved employee account." }, 403);
    if (request.method === "GET") return json({ services: await listManagedFeeServices(scope) });
    let value;
    try { value = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
    const parsed = feeScheduleSchema.safeParse(value);
    if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);
    if (!await saveManagedFeeSchedule(parsed.data, true, scope)) return json({ error: "Service not found in your department." }, 404);
    revalidatePath("/fees", "layout");
    return json(await getManagedFeeSchedule(parsed.data.slug, scope), 201);
  } catch (error) { return apiError(error); }
}

export async function feeScheduleItem(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    if (request.method !== "GET" && !validOrigin(request)) return json({ error: "Invalid request origin." }, 403);
    const profile = await apiProfile();
    if (!profile) return json({ error: "Sign in and complete account setup." }, 401);
    const scope = catalogScope(profile);
    if (scope === undefined) return json({ error: "Fee management is restricted to approved staff." }, 403);
    const { slug } = await context.params;
    if (request.method === "GET") {
      const entry = await getManagedFeeSchedule(slug, scope);
      return entry ? json(entry) : json({ error: "Fee schedule not found in your department." }, 404);
    }
    if (request.method === "DELETE") {
      if (!await deleteManagedFeeSchedule(slug, scope)) return json({ error: "Fee schedule not found in your department." }, 404);
      revalidatePath("/fees", "layout");
      return new Response(null, { status: 204 });
    }
    let value;
    try { value = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
    const parsed = feeScheduleSchema.safeParse(value);
    if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);
    if (parsed.data.slug !== slug) return json({ error: "The service URL cannot change." }, 400);
    if (!await saveManagedFeeSchedule(parsed.data, false, scope)) return json({ error: "Service not found in your department." }, 404);
    revalidatePath("/fees", "layout");
    return json(await getManagedFeeSchedule(slug, scope));
  } catch (error) { return apiError(error); }
}

export async function getOwnFeeEstimates() {
  try {
    const profile = await apiProfile();
    if (!profile) return json({ error: "Sign in and complete account setup." }, 401);
    if (!canSaveProgress(profile)) return json({ error: "Saved estimates belong to citizen accounts." }, 403);
    return json({ estimates: await listOwnFeeEstimates(profile.userId) });
  } catch (error) { return apiError(error); }
}

export async function deleteOwnFeeEstimateApi(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!validOrigin(request)) return json({ error: "Invalid request origin." }, 403);
    const profile = await apiProfile();
    if (!profile) return json({ error: "Sign in and complete account setup." }, 401);
    if (!canSaveProgress(profile)) return json({ error: "Only citizens can delete their own estimates." }, 403);
    const { id } = await context.params;
    if (!await deleteOwnFeeEstimate(id, profile.userId)) return json({ error: "Estimate not found." }, 404);
    revalidatePath("/fees");
    return new Response(null, { status: 204 });
  } catch (error) { return apiError(error); }
}

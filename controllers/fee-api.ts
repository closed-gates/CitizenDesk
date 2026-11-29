import { auth } from "@/lib/auth/server";
import { findProfile } from "@/models/profile";
import { parseFeeInput, penaltyPeriods } from "@/models/fee-calculation";
import { createFeeEstimate, listFeeSchedules } from "@/models/fees";
import { canSaveProgress } from "@/models/roles";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function getFeeOptions() {
  try {
    return json({ services: await listFeeSchedules(), periods: penaltyPeriods });
  } catch {
    return json({ error: "Fee schedules are unavailable. Please try again." }, 503);
  }
}

export async function postFeeEstimate(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Invalid request origin." }, 403);
  let value: unknown;
  try { value = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  const input = parseFeeInput(value);
  if (!input) return json({ error: "Invalid service, processing speed, age, or penalty period." }, 400);
  try {
    const { data } = await auth.getSession();
    if (!data?.user) return json({ error: "Sign in to calculate and save an estimate." }, 401);
    const profile = await findProfile(data.user.id);
    if (!profile) return json({ error: "Complete account setup first." }, 403);
    const estimate = await createFeeEstimate(input, canSaveProgress(profile) ? profile.userId : null);
    return estimate ? json(estimate) : json({ error: "Fee schedule not found." }, 404);
  } catch {
    return json({ error: "The estimate is unavailable. Please try again." }, 503);
  }
}

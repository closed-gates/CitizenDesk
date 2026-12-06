// CONTROLLER: load the signed-in user's account page.
import { requireProfile } from "./session";

export async function loadAccountPage() {
  return { profile: await requireProfile() };
}

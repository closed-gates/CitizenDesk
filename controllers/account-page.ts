// CONTROLLER: load the signed-in user's account page.
import { listProfileOfficeVisits } from "@/models/appointment";
import { appointmentManageScope } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadAccountPage() {
  const profile = await requireProfile();
  const scope = appointmentManageScope(profile);
  return {
    profile,
    officeVisits: scope === undefined ? [] : await listProfileOfficeVisits(scope),
    showOfficeVisits: scope !== undefined,
  };
}

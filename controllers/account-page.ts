// CONTROLLER: load the signed-in user's account page.
import { listProfileOfficeVisits } from "@/models/appointment";
import { getNotificationPreference, listPushSubscriptions } from "@/models/notification-preference";
import { appointmentManageScope, canSaveProgress } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadAccountPage() {
  const profile = await requireProfile();
  const scope = appointmentManageScope(profile);
  const citizen = canSaveProgress(profile);
  return {
    profile,
    officeVisits: scope === undefined ? [] : await listProfileOfficeVisits(scope),
    showOfficeVisits: scope !== undefined,
    notificationSettings: citizen
      ? {
          preference: await getNotificationPreference(profile.userId),
          subscriptions: await listPushSubscriptions(profile.userId),
          vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
        }
      : null,
  };
}

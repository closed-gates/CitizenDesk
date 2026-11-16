// CONTROLLER: decides what the dashboard shows for the person asking, and loads it.
import { getAdminOverview } from "@/models/profile";
import { isActiveAdmin } from "@/models/roles";
import { getSessionProfile } from "./session";

export async function loadDashboard() {
  const { user, profile } = await getSessionProfile();
  return {
    name: user.name,
    profile, // null: the view shows the account-setup step
    admin: profile && isActiveAdmin(profile) ? await getAdminOverview() : null,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;

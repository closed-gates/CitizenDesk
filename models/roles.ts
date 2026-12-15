// Permission checks. Import-free so `npm test` can run them directly.

type RoleAndStatus = { role: string; status: string };

// The only gate for admin-only pages and actions. A pending or rejected account is never an admin.
export const isActiveAdmin = (profile: RoleAndStatus) => profile.role === "ADMIN" && profile.status === "ACTIVE";

// Saved checklists and form drafts are a citizen's personal progress. Staff can open the same
// pages to see what citizens see, but nothing is saved for them.
export const canSaveProgress = (profile: RoleAndStatus) => profile.role === "CITIZEN";

// Approved government employees and admins also see every requirement and the rule behind it,
// so they can check what a service asks of citizens. Pending or rejected employees do not.
export const canReviewServiceRules = (profile: RoleAndStatus) =>
  profile.status === "ACTIVE" && (profile.role === "GOV_EMPLOYEE" || profile.role === "ADMIN");

// Reviewing applications: an approved government employee, only for their own department.
export const canReviewApplications = (profile: RoleAndStatus & { department: string | null }) =>
  profile.role === "GOV_EMPLOYEE" && profile.status === "ACTIVE" && profile.department !== null;

// undefined denies access. null grants catalog-wide administration.
export function catalogScope(profile: RoleAndStatus & { department: string | null }) {
  if (isActiveAdmin(profile)) return null;
  return canReviewApplications(profile) ? profile.department! : undefined;
}

// Walkthrough editing uses the same gate as the service catalog: active admins for every
// department, and an approved employee only for their own department.
export function canManageWalkthrough(
  profile: RoleAndStatus & { department: string | null },
  department: string,
) {
  const scope = catalogScope(profile);
  if (scope === undefined) return false;
  return scope === null || scope === department;
}

// Office management is restricted to active admins only (null = all departments, undefined = denied).
export function officeManagementScope(profile: RoleAndStatus & { department: string | null }) {
  return isActiveAdmin(profile) ? null : undefined;
}

export function canManageOfficeDepartment(
  profile: RoleAndStatus & { department: string | null },
  department: string,
): boolean {
  const scope = officeManagementScope(profile);
  if (scope === undefined) return false;
  return scope === null || scope === department;
}

// Citizens manage their own visits. Approved employees see their department. Admins see every visit.
export function canOpenAppointments(profile: RoleAndStatus & { department: string | null }) {
  if (profile.status !== "ACTIVE") return false;
  if (profile.role === "CITIZEN" || profile.role === "ADMIN") return true;
  return profile.role === "GOV_EMPLOYEE" && profile.department !== null;
}

// Office queue is staff-facing: approved employees and admins only.
export function canOpenOfficeQueue(profile: RoleAndStatus & { department: string | null }) {
  return appointmentManageScope(profile) !== undefined;
}

// null: every department (admin). A department string: that department only. undefined: no access.
export function appointmentManageScope(profile: RoleAndStatus & { department: string | null }) {
  if (profile.status !== "ACTIVE") return undefined;
  if (isActiveAdmin(profile)) return null;
  if (profile.role === "GOV_EMPLOYEE" && profile.department) return profile.department;
  return undefined;
}

export function canPayGovernmentFees(profile: RoleAndStatus) {
  return profile.role === "CITIZEN" && profile.status === "ACTIVE";
}

// Scam Shield link checks and scam reports: any active signed-in account.
export function canUseScamShield(profile: RoleAndStatus) {
  return profile.status === "ACTIVE";
}

// Official domain list, watchlist, and scam-report review: active admins only.
export function canManageScamLists(profile: RoleAndStatus) {
  return isActiveAdmin(profile);
}

// Citizens file and track their own complaints. Approved employees see office-routed ones.
export function canOpenComplaints(profile: RoleAndStatus & { department: string | null }) {
  if (profile.status !== "ACTIVE") return false;
  if (profile.role === "CITIZEN" || profile.role === "ADMIN") return true;
  return profile.role === "GOV_EMPLOYEE" && profile.department !== null;
}

export function canFileComplaint(profile: RoleAndStatus) {
  return profile.role === "CITIZEN" && profile.status === "ACTIVE";
}

// Form Guides and FAQ / Help Center content management: active admins only.
export function canManageHelpContent(profile: RoleAndStatus) {
  return isActiveAdmin(profile);
}

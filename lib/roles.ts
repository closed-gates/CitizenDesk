// Permission checks. Import-free so `npm test` can run them directly.

type RoleAndStatus = { role: string; status: string };

// The only gate for admin-only pages and actions. A pending or rejected account is never an admin.
export const isActiveAdmin = (profile: RoleAndStatus) => profile.role === "ADMIN" && profile.status === "ACTIVE";

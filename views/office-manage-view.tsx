// VIEW: manage official offices (cross-department for admins, department-scoped for active employees).
import Link from "next/link";
import type { OfficeManagementData } from "@/controllers/offices";
import { AppHeader } from "./app-header";
import { OfficeEditor } from "./office-editor";

export function OfficeManageView({
  viewer,
  scope,
  editing,
  office,
  offices,
  departments,
  geoapifyConfigured,
}: OfficeManagementData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/offices" />
      <main className="page-main">
        <Link className="text-sm font-semibold text-primary underline underline-offset-4" href={editing ? "/offices/manage" : "/offices"}>
          ← {editing ? "Manage offices" : "Office locator"}
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {editing ? (office ? `Edit ${office.name}` : "Add an official office") : "Manage official offices"}
        </h1>
        <p className="mt-2 text-sm text-secondary">
          {scope ? `Department scope: ${scope}` : "Platform-wide administration across all departments."}
        </p>

        {editing ? (
          <OfficeEditor
            key={office?.id ?? "new"}
            office={office}
            departments={departments}
            geoapifyConfigured={geoapifyConfigured}
          />
        ) : (
          <div className="mt-6 space-y-5">
            <Link className="btn btn-primary" href="/offices/manage?add=1">
              Add an office
            </Link>
            {offices.length === 0 ? (
              <p className="panel p-6 text-sm text-secondary">
                No verified offices have been added yet. Add your first official office above.
              </p>
            ) : (
              <ul className="panel divide-y divide-line-item px-5">
                {offices.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/offices/manage?edit=${o.id}`}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div>
                        <p className="font-semibold text-primary">{o.name}</p>
                        <p className="text-xs text-secondary">
                          {o.department} · {o.address}
                          {o.city ? `, ${o.city}` : ""}
                        </p>
                      </div>
                      <span aria-hidden="true" className="text-primary">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

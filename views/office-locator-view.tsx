// VIEW: Office Locator & Routing page.
import Link from "next/link";
import type { OfficeLocatorData } from "@/controllers/offices";
import { AppHeader } from "./app-header";
import { OfficeLocatorClient } from "./office-locator-client";

export function OfficeLocatorView({
  viewer,
  canManage,
  canAppointments,
  geoapifyConfigured,
  selectedService,
  selectedOfficeId,
  offices,
}: OfficeLocatorData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/offices" />
      <main className="page-main">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="page-eyebrow">Where do I go?</span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Official office locator</h1>
            <p className="page-lead">
              Select a verified government office, compare distances from your location, and get directions on the map.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canAppointments && <Link href="/appointments" className="btn btn-secondary">My appointments</Link>}
            {canManage && (
              <Link href="/offices/manage" className="btn btn-secondary">
                Manage offices
              </Link>
            )}
          </div>
        </div>

        <OfficeLocatorClient
          key={selectedService?.slug ?? "all"}
          canManage={canManage}
          geoapifyConfigured={geoapifyConfigured}
          selectedService={selectedService}
          selectedOfficeId={selectedOfficeId}
          offices={offices}
        />
      </main>
    </div>
  );
}

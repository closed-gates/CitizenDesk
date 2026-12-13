import Link from "next/link";
import { createTrackedDocumentAction } from "@/controllers/tracked-documents";
import { AppHeader } from "./app-header";

type TrackableService = {
  slug: string;
  name: string;
  summary: string;
  validity: string;
  reminders: string;
};

export function TrackedDocumentsView({
  name,
  services,
  today,
}: {
  name: string;
  services: TrackableService[];
  today: string;
}) {
  return (
    <div className="page-shell">
      <AppHeader name={name} role="CITIZEN" current="/documents" />
      <main className="page-main space-y-6">
        <header>
          <span className="page-eyebrow">Deadlines</span>
          <h1 className="text-3xl font-bold tracking-tight">Tracked documents</h1>
          <p className="page-lead">
            Choose a government service already listed on CitizenDesk, enter the issue and expiry dates printed on
            your document, then save. Your reminder appears on the dashboard under Expiry reminders.
          </p>
        </header>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Save and start a reminder</h2>
          {services.length === 0 ? (
            <p className="mt-3 text-sm text-secondary">No trackable services are published right now.</p>
          ) : (
            <form action={createTrackedDocumentAction} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="field-label sm:col-span-2">
                Service
                <select name="service" className="field-input" required defaultValue={services[0]?.slug}>
                  {services.map((service) => (
                    <option key={service.slug} value={service.slug}>
                      {service.name}
                    </option>
                  ))}
                </select>
              </label>
              <p className="sm:col-span-2 text-sm text-secondary">
                Use the exact issue and expiry dates printed on your document. Reminder timing depends on which service
                you choose; see the list below for Bangladesh validity notes.
              </p>
              <label className="field-label">
                Document reference
                <input name="reference" className="field-input" required placeholder="Number on your document" />
              </label>
              <label className="field-label">
                Issue date
                <input name="issueOn" type="date" className="field-input" required max={today} />
              </label>
              <label className="field-label">
                Expiry date
                <input name="expiryOn" type="date" className="field-input" required />
              </label>
              <div className="sm:col-span-2">
                <button type="submit" className="btn btn-primary">
                  Save and start reminders
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Services with expiry deadlines</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {services.map((service) => (
              <li key={service.slug} className="border-b border-line pb-3 last:border-0">
                <Link href={`/forms/${service.slug}`} className="font-semibold text-primary underline underline-offset-4">
                  {service.name}
                </Link>
                <p className="mt-1 text-secondary">{service.validity}</p>
                <p className="text-muted">{service.reminders}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
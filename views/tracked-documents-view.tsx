import {
  createTrackedDocumentAction,
  deleteTrackedDocumentAction,
  renewTrackedDocumentAction,
  updateTrackedDocumentAction,
} from "@/controllers/tracked-documents";
import { AppHeader } from "./app-header";

type Row = {
  id: string;
  type: string;
  title: string;
  referenceMasked: string;
  issueOn: Date;
  expiryOn: Date;
  status: string;
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function TrackedDocumentsView({
  name,
  rows,
}: {
  name: string;
  rows: Row[];
}) {
  return (
    <div className="page-shell">
      <AppHeader name={name} role="CITIZEN" current="/documents" />
      <main className="page-main space-y-6">
        <header>
          <span className="page-eyebrow">Deadlines</span>
          <h1 className="text-3xl font-bold tracking-tight">Tracked documents</h1>
          <p className="page-lead">
            Fitness certificates, trade licences, passports and your own documents. Expiry reminders are push-only unless you turn on the email fallback in preferences.
          </p>
        </header>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Add a document</h2>
          <form action={createTrackedDocumentAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Type
              <select name="type" className="field-input" required>
                <option value="VEHICLE_FITNESS">Vehicle fitness</option>
                <option value="TRADE_LICENCE">Trade licence</option>
                <option value="PASSPORT">Passport</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </label>
            <label className="field-label">
              Title
              <input name="title" className="field-input" required minLength={2} />
            </label>
            <label className="field-label">
              Reference number
              <input name="reference" className="field-input" required />
            </label>
            <label className="field-label">
              Issue date
              <input name="issueOn" type="date" className="field-input" required />
            </label>
            <label className="field-label">
              Expiry date
              <input name="expiryOn" type="date" className="field-input" required />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-primary">
                Save document
              </button>
            </div>
          </form>
        </section>

        <section className="panel p-5">
          <h2 className="text-lg font-bold text-heading">Your documents</h2>
          {rows.length === 0 ? (
            <p className="mt-3 text-sm text-secondary">No documents yet. Add one above to start a reminder cycle.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {rows.map((row) => (
                <li key={row.id} id={`document-${row.id}`} className="scroll-mt-24 rounded-2xl border border-line p-4">
                  <p className="font-semibold text-heading">
                    {row.title} <span className="text-sm font-normal text-secondary">({row.type})</span>
                  </p>
                  <p className="text-sm text-secondary">
                    Ref {row.referenceMasked} · Expires {iso(row.expiryOn)} · {row.status}
                  </p>
                  <form action={updateTrackedDocumentAction} className="mt-3 grid gap-2 sm:grid-cols-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="type" value={row.type} />
                    <label className="field-label">
                      Title
                      <input name="title" className="field-input" defaultValue={row.title} required />
                    </label>
                    <label className="field-label">
                      New reference (re-mask on save)
                      <input name="reference" className="field-input" placeholder="Enter full reference to update" required />
                    </label>
                    <label className="field-label">
                      Issue date
                      <input name="issueOn" type="date" className="field-input" defaultValue={iso(row.issueOn)} required />
                    </label>
                    <label className="field-label">
                      Expiry date
                      <input name="expiryOn" type="date" className="field-input" defaultValue={iso(row.expiryOn)} required />
                    </label>
                    <button type="submit" className="btn btn-secondary btn-sm">
                      Save changes
                    </button>
                  </form>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <form action={renewTrackedDocumentAction} className="flex flex-wrap gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="type" value={row.type} />
                      <input type="hidden" name="title" value={row.title} />
                      <input name="reference" className="field-input" placeholder="Renewal reference" required />
                      <input name="issueOn" type="date" className="field-input" required />
                      <input name="expiryOn" type="date" className="field-input" required />
                      <button type="submit" className="btn btn-primary btn-sm">
                        Renew
                      </button>
                    </form>
                    <form action={deleteTrackedDocumentAction}>
                      <input type="hidden" name="id" value={row.id} />
                      <button type="submit" className="btn btn-secondary btn-sm">
                        Archive
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

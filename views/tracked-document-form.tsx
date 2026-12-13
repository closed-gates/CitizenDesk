"use client";

import { useState } from "react";
import { createTrackedDocumentAction } from "@/controllers/tracked-documents";

/** Must match OTHER_TRACKED_SERVICE in models/tracked-document-rules. */
const OTHER_SERVICE = "others";

type TrackableService = {
  slug: string;
  name: string;
};

export function TrackedDocumentForm({
  services,
  today,
}: {
  services: TrackableService[];
  today: string;
}) {
  const [service, setService] = useState(services[0]?.slug ?? OTHER_SERVICE);
  const otherSelected = service === OTHER_SERVICE;

  return (
    <form action={createTrackedDocumentAction} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="field-label sm:col-span-2">
        Service
        <select
          name="service"
          className="field-input"
          required
          value={service}
          onChange={(event) => setService(event.target.value)}
        >
          {services.map((row) => (
            <option key={row.slug} value={row.slug}>
              {row.name}
            </option>
          ))}
          <option value={OTHER_SERVICE}>Others</option>
        </select>
      </label>
      {otherSelected && (
        <label className="field-label sm:col-span-2">
          Service name
          <input
            name="otherServiceName"
            className="field-input"
            required
            maxLength={80}
            placeholder="Type the name of the service or document"
            autoComplete="off"
          />
        </label>
      )}
      <p className="sm:col-span-2 text-sm text-secondary">
        Use the exact issue and expiry dates printed on your document. Reminder timing depends on which service you
        choose; see the list below for Bangladesh validity notes. Others uses the standard near-expiry schedule (30, 14,
        7 and 1 days before).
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
  );
}

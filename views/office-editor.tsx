"use client";
// VIEW: create, edit, geocode, and delete an official office record.

import { startTransition, useActionState, useState } from "react";
import {
  geocodeOfficeAddressAction,
  reverseGeocodeOfficeAction,
  saveOfficeAction,
} from "@/controllers/office-actions";
import { WEEKDAYS } from "@/controllers/office-helpers";
import type { OfficeManagementData } from "@/controllers/offices";
import { OfficeMap } from "./office-map";

const OTHER_DEPT = "__other__";

export function OfficeEditor({
  office,
  departments,
  geoapifyConfigured,
}: Pick<OfficeManagementData, "office" | "departments" | "geoapifyConfigured">) {
  const [error, action, pending] = useActionState(saveOfficeAction, "");
  const initialIsOther = Boolean(office?.department && !departments.includes(office.department));
  const [selectedDept, setSelectedDept] = useState<string>(
    initialIsOther ? OTHER_DEPT : (office?.department ?? departments[0] ?? ""),
  );
  const [customDept, setCustomDept] = useState<string>(initialIsOther ? (office?.department ?? "") : "");
  const [address, setAddress] = useState(office?.address ?? "");
  const [city, setCity] = useState(office?.city ?? "");
  const [lat, setLat] = useState(
    office?.latitude !== null && office?.latitude !== undefined ? String(office.latitude) : "",
  );
  const [lon, setLon] = useState(
    office?.longitude !== null && office?.longitude !== undefined ? String(office.longitude) : "",
  );
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canChooseOther = departments.length > 1;
  const resolvedDepartment = selectedDept === OTHER_DEPT ? customDept : selectedDept;
  const verifiedDateValue = office?.verifiedAt ? office.verifiedAt.toISOString().slice(0, 10) : "";

  const parsedLat = Number(lat);
  const parsedLon = Number(lon);
  const hasMarker =
    lat.trim() !== "" &&
    lon.trim() !== "" &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLon) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLon >= -180 &&
    parsedLon <= 180;

  async function lookupCoordinates() {
    if (address.trim().length < 3) {
      setLookupError("Enter a street address first, or click on the map above to place a pin.");
      return;
    }
    setLookupError(null);
    setLookingUp(true);
    try {
      const res = await geocodeOfficeAddressAction(address, city);
      if (!res.ok) {
        setLookupError(res.error);
        return;
      }
      setLat(res.data.lat.toFixed(6));
      setLon(res.data.lon.toFixed(6));
    } finally {
      setLookingUp(false);
    }
  }

  async function handleMapPinPlace(clickedLat: number, clickedLon: number) {
    setLat(clickedLat.toFixed(6));
    setLon(clickedLon.toFixed(6));
    setLookupError(null);
    if (!geoapifyConfigured) return;

    setLookingUp(true);
    try {
      const res = await reverseGeocodeOfficeAction(clickedLat, clickedLon);
      if (!res.ok) {
        setLookupError(res.error);
        return;
      }
      if (res.data.street) setAddress(res.data.street);
      if (res.data.city) setCity(res.data.city);
    } finally {
      setLookingUp(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 max-w-4xl space-y-8">
      {office && <input type="hidden" name="officeId" value={office.id} />}
      <input type="hidden" name="department" value={resolvedDepartment} />
      <input type="hidden" name="handlesDepartmentServices" value="on" />

      <section className="panel space-y-5 p-6 sm:p-7">
        <h2 className="text-lg font-semibold text-heading">Office identity and department</h2>
        <div className="grid gap-5">
          <label className="field-label">
            Office name
            <input name="name" type="text" required defaultValue={office?.name ?? ""} className="field-input" />
          </label>
          <label className="field-label">
            Department
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="field-input"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
              {canChooseOther && <option value={OTHER_DEPT}>Other (enter manually)</option>}
            </select>
          </label>
          {selectedDept === OTHER_DEPT && (
            <label className="field-label">
              Enter department name
              <input
                type="text"
                required
                value={customDept}
                onChange={(e) => setCustomDept(e.target.value)}
                placeholder="Type the department name"
                className="field-input"
              />
            </label>
          )}
        </div>
      </section>

      <section className="panel space-y-5 p-6 sm:p-7">
        <div>
          <h2 className="text-lg font-semibold text-heading">Location and coordinates</h2>
          <p className="mt-1 text-sm text-secondary">
            Click on the map to place the office marker and auto-fill the address and coordinates with Geoapify. You can
            edit any field manually afterwards.
          </p>
        </div>

        <OfficeMap
          pins={hasMarker ? [{ id: "draft-pin", name: "Office pin", lat: parsedLat, lon: parsedLon }] : []}
          selectedId={hasMarker ? "draft-pin" : null}
          onSelect={() => {}}
          onMapClick={handleMapPinPlace}
          origin={null}
          routePoints={[]}
          geoapifyConfigured={geoapifyConfigured}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="field-label sm:col-span-2">
            Street address
            <input
              name="address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="field-input"
            />
          </label>
          <label className="field-label">
            City or district
            <input name="city" type="text" value={city} onChange={(e) => setCity(e.target.value)} className="field-input" />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={lookupCoordinates}
              disabled={lookingUp || !geoapifyConfigured}
              className="btn btn-secondary"
            >
              {lookingUp ? "Looking up…" : "Look up coordinates with Geoapify"}
            </button>
          </div>
          <label className="field-label">
            Latitude (optional)
            <input
              name="latitude"
              type="text"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="e.g. 23.7776"
              className="field-input"
            />
          </label>
          <label className="field-label">
            Longitude (optional)
            <input
              name="longitude"
              type="text"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              placeholder="e.g. 90.3792"
              className="field-input"
            />
          </label>
        </div>
        {!geoapifyConfigured && (
          <p className="text-xs text-secondary">
            Geoapify lookup is unavailable until <code>GEOAPIFY_API_KEY</code> is set in <code>.env.local</code>.
          </p>
        )}
        {lookupError && (
          <p role="alert" className="rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm font-medium text-danger">
            {lookupError}
          </p>
        )}
      </section>

      <section className="panel space-y-5 p-6 sm:p-7">
        <h2 className="text-lg font-semibold text-heading">Contact, hours, and verification</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="field-label">
            Phone (optional)
            <input name="phone" type="text" defaultValue={office?.phone ?? ""} className="field-input" />
          </label>
          <label className="field-label">
            Email (optional)
            <input name="email" type="email" defaultValue={office?.email ?? ""} className="field-input" />
          </label>
          <label className="field-label sm:col-span-2">
            Office website (optional)
            <input name="website" type="url" defaultValue={office?.website ?? ""} className="field-input" />
          </label>
        </div>

        <div className="border-t border-line-item pt-4">
          <p className="field-label">Weekly hours (leave blank if unknown)</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {WEEKDAYS.map(([key, label]) => (
              <label key={key} className="field-label">
                {label}
                <input
                  name={`hours_${key}`}
                  type="text"
                  defaultValue={office?.weeklyHours[key] ?? ""}
                  placeholder="e.g. 9:00 AM - 4:00 PM or Closed"
                  className="field-input"
                />
              </label>
            ))}
          </div>
        </div>

        <label className="field-label">
          Holiday closures (optional)
          <textarea
            name="holidayClosures"
            defaultValue={office?.holidayClosures ?? ""}
            className="field-input min-h-20 py-2.5"
          />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="field-label">
            Closed dates
            <textarea
              name="closedDates"
              defaultValue={office?.closedDates.join("\n") ?? ""}
              placeholder="2026-12-16"
              className="field-input min-h-20 py-2.5"
            />
            <span className="field-hint">One date on each line, as YYYY-MM-DD. Those days offer no appointment times.</span>
          </label>
          <label className="field-label">
            Seats at one time
            <input name="slotCapacity" type="number" min={1} max={20} defaultValue={office?.slotCapacity ?? 4} className="field-input" />
            <span className="field-hint">How many citizens can book the same time before it is full.</span>
          </label>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="field-label">
            Official source URL
            <input name="sourceUrl" type="url" required defaultValue={office?.sourceUrl ?? ""} className="field-input" />
          </label>
          <label className="field-label">
            Last verified on (optional)
            <input name="verifiedAt" type="date" defaultValue={verifiedDateValue} className="field-input" />
          </label>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-surface px-4 py-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pb-4">
        <button type="submit" name="intent" value={office ? "edit" : "create"} disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : office ? "Save office changes" : "Create office"}
        </button>

        {office &&
          (confirmDelete ? (
            <>
              <button
                type="submit"
                name="intent"
                value="delete"
                formNoValidate
                disabled={pending}
                className="btn bg-danger text-white hover:opacity-90"
              >
                {pending ? "Deleting…" : "Confirm delete office"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={pending}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={pending}
              className="btn btn-secondary text-danger"
            >
              Delete office
            </button>
          ))}
      </div>
    </form>
  );
}

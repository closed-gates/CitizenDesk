"use client";
// VIEW: interactive client panel for the Office Locator & Routing system.

import Link from "next/link";
import { startTransition, useActionState, useMemo, useState } from "react";
import { geocodeOriginAction, type OriginLookupState } from "@/controllers/office-actions";
import { formatDistanceKm, hasCompleteHours, rankOfficesByDistance, WEEKDAYS } from "@/controllers/office-helpers";
import type { OfficeLocatorData } from "@/controllers/offices";
import { OfficeMap } from "./office-map";

const formatDate = (date: Date | null) =>
  date ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date) : "Unverified";

function buildGoogleMapsEmbedUrl(
  office: { latitude: number | null; longitude: number | null; address: string; city: string } | null,
  origin: { lat: number; lon: number; label: string } | null,
): string {
  if (office && origin && office.latitude !== null && office.longitude !== null) {
    return `https://maps.google.com/maps?saddr=${origin.lat},${origin.lon}&daddr=${office.latitude},${office.longitude}&output=embed`;
  }
  if (office) {
    if (office.latitude !== null && office.longitude !== null) {
      return `https://maps.google.com/maps?q=${office.latitude},${office.longitude}&z=15&output=embed`;
    }
    const query = [office.address, office.city].filter(Boolean).join(", ");
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed`;
  }
  if (origin) {
    return `https://maps.google.com/maps?q=${origin.lat},${origin.lon}&z=14&output=embed`;
  }
  return "https://maps.google.com/maps?q=Dhaka,Bangladesh&z=12&output=embed";
}

export function OfficeLocatorClient({
  selectedService,
  selectedOfficeId,
  offices,
  canManage,
  geoapifyConfigured,
}: Omit<OfficeLocatorData, "viewer">) {
  const [originState, geocodeAction, geocoding] = useActionState<OriginLookupState, FormData>(
    geocodeOriginAction,
    null,
  );

  const [deviceOrigin, setDeviceOrigin] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [geoStatus, setGeoStatus] = useState<{ error?: string; loading?: boolean }>({});
  const [originSource, setOriginSource] = useState<"none" | "manual" | "device">("none");
  const [selectedId, setSelectedId] = useState<string | null>(selectedOfficeId ?? null);
  const [mapProvider, setMapProvider] = useState<"google" | "geoapify">("google");

  const activeOrigin =
    originSource === "device" ? deviceOrigin : originSource === "manual" ? (originState?.origin ?? null) : null;

  const rankedOffices = useMemo(() => rankOfficesByDistance(offices, activeOrigin), [offices, activeOrigin]);
  const selectedOffice = rankedOffices.find((o) => o.id === selectedId) ?? rankedOffices[0] ?? null;

  const mapPins = useMemo(
    () =>
      rankedOffices
        .filter((o) => o.latitude !== null && o.longitude !== null)
        .map((o) => ({ id: o.id, name: o.name, lat: o.latitude!, lon: o.longitude! })),
    [rankedOffices],
  );

  function requestDeviceLocation() {
    if (!("geolocation" in navigator)) {
      setGeoStatus({ error: "Your browser does not support device location. Enter an address instead." });
      return;
    }
    setGeoStatus({ loading: true });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeviceOrigin({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: `Device location (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
        });
        setOriginSource("device");
        setSelectedId(null);
        setGeoStatus({});
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. You can still enter an address or area manually."
            : "Could not read your device location. Enter an address or area manually.";
        setGeoStatus({ error: message });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  function handleManualSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGeoStatus({});
    setOriginSource("manual");
    setSelectedId(null);
    const formData = new FormData(event.currentTarget);
    startTransition(() => geocodeAction(formData));
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Office selector & nearby location controls */}
      <section className="panel p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label htmlFor="locator-office" className="field-label">
              Government office
            </label>
            <select
              id="locator-office"
              value={selectedOffice?.id ?? ""}
              onChange={(e) => setSelectedId(e.target.value || null)}
              className="field-input"
            >
              {rankedOffices.length === 0 && <option value="">No verified offices listed yet</option>}
              {rankedOffices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.distanceKm !== null ? ` (~${formatDistanceKm(o.distanceKm)})` : ""}
                </option>
              ))}
            </select>
            {selectedService ? (
              <p className="field-hint">
                Showing offices for <span className="font-medium text-ink">{selectedService.name}</span>.{" "}
                <Link href="/offices" className="font-semibold text-primary underline underline-offset-4">
                  Show all offices
                </Link>
              </p>
            ) : (
              <p className="field-hint">
                {selectedOffice ? selectedOffice.department : "Select an office or search from your location."}
              </p>
            )}
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleManualSearch} className="space-y-2">
              <label htmlFor="locator-address" className="field-label">
                Your starting location (optional, for distance ranking and directions)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="locator-address"
                  name="location"
                  type="text"
                  placeholder="Enter area or address, e.g. Dhanmondi, Dhaka"
                  className="field-input mt-0 min-w-[220px] flex-1"
                />
                <button type="submit" disabled={geocoding} className="btn btn-primary">
                  {geocoding ? "Searching…" : "Find nearby"}
                </button>
                <button
                  type="button"
                  onClick={requestDeviceLocation}
                  disabled={geoStatus.loading}
                  className="btn btn-secondary"
                >
                  {geoStatus.loading ? "Locating…" : "Use my location"}
                </button>
                {activeOrigin && (
                  <button
                    type="button"
                    onClick={() => {
                      setOriginSource("none");
                      setDeviceOrigin(null);
                      setGeoStatus({});
                    }}
                    className="btn btn-secondary"
                  >
                    Clear
                  </button>
                )}
              </div>
            </form>

            {originSource === "manual" && originState?.error && (
              <p role="alert" className="mt-2 text-sm font-medium text-danger">
                {originState.error}
              </p>
            )}
            {geoStatus.error && (
              <p role="alert" className="mt-2 text-sm font-medium text-danger">
                {geoStatus.error}
              </p>
            )}
            {activeOrigin && (
              <p className="mt-2 text-xs text-secondary">
                Location set to <span className="font-semibold text-ink">{activeOrigin.label}</span>. Offices in the
                dropdown are ranked by straight-line distance from your location.
              </p>
            )}
          </div>
        </div>
      </section>

      {rankedOffices.length === 0 && (
        <section className="panel p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-heading">No verified offices listed yet</h2>
          <p className="mt-1.5 max-w-[65ch] text-sm text-secondary">
            {selectedService
              ? `There are no verified office records for ${selectedService.name} (${selectedService.department}) yet.`
              : "There are no verified office records in the database yet."}
          </p>
          {canManage && (
            <p className="mt-3">
              <Link href="/offices/manage?add=1" className="btn btn-primary btn-sm">
                Add a verified office
              </Link>
            </p>
          )}
        </section>
      )}

      {/* Map + selected office details */}
      {(rankedOffices.length > 0 || activeOrigin) && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-xl border border-line-choice bg-frame p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMapProvider("google")}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  mapProvider === "google" ? "bg-selected text-white" : "text-secondary hover:text-ink"
                }`}
              >
                Google Maps
              </button>
              <button
                type="button"
                onClick={() => setMapProvider("geoapify")}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  mapProvider === "geoapify" ? "bg-selected text-white" : "text-secondary hover:text-ink"
                }`}
              >
                Geoapify map
              </button>
            </div>
            <p className="text-xs text-secondary">
              {selectedOffice
                ? `Showing: ${selectedOffice.name}`
                : activeOrigin
                  ? `Centered on: ${activeOrigin.label}`
                  : ""}
            </p>
          </div>

          {mapProvider === "google" ? (
            <div className="panel overflow-hidden">
              <iframe
                title={selectedOffice ? `Google Map for ${selectedOffice.name}` : "Interactive Google Map"}
                src={buildGoogleMapsEmbedUrl(selectedOffice, activeOrigin)}
                className="h-[420px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          ) : (
            <OfficeMap
              pins={mapPins}
              selectedId={selectedOffice?.id ?? null}
              onSelect={(id) => setSelectedId(id)}
              origin={activeOrigin}
              routePoints={[]}
              geoapifyConfigured={geoapifyConfigured}
            />
          )}

          {selectedOffice && (
            <article className="panel space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-heading">{selectedOffice.name}</h2>
                  <p className="text-sm text-secondary">{selectedOffice.department}</p>
                </div>
                <span className="rounded-full border border-line-choice bg-accent-surface px-3 py-1 text-xs font-medium text-label">
                  Verified: {formatDate(selectedOffice.verifiedAt)}
                </span>
              </div>

              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-label">Address</dt>
                  <dd className="mt-0.5 text-ink">
                    {selectedOffice.address}
                    {selectedOffice.city ? `, ${selectedOffice.city}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-label">Contact details</dt>
                  <dd className="mt-0.5 space-y-0.5 text-ink">
                    <p>Phone: {selectedOffice.phone || "Not listed"}</p>
                    <p>Email: {selectedOffice.email || "Not listed"}</p>
                    {selectedOffice.website && (
                      <p>
                        Website:{" "}
                        <a
                          href={selectedOffice.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline"
                        >
                          {selectedOffice.website}
                        </a>
                      </p>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-label">Weekly hours</dt>
                  <dd className="mt-1">
                    {hasCompleteHours(selectedOffice.weeklyHours) ? (
                      <ul className="space-y-0.5 text-xs text-ink">
                        {WEEKDAYS.map(([key, label]) => (
                          <li key={key} className="flex justify-between gap-4">
                            <span className="text-secondary">{label}</span>
                            <span>{selectedOffice.weeklyHours[key] || "Not listed"}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-secondary">Hours not verified yet.</p>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-label">Holiday closures &amp; source</dt>
                  <dd className="mt-1 space-y-2 text-ink">
                    <p>{selectedOffice.holidayClosures || "No holiday closure notes listed."}</p>
                    <p className="text-xs">
                      Official source:{" "}
                      <a
                        href={selectedOffice.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-primary underline underline-offset-4"
                      >
                        {selectedOffice.sourceUrl}
                      </a>
                    </p>
                  </dd>
                </div>
              </dl>
            </article>
          )}
        </div>
      )}
    </div>
  );
}

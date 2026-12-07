"use client";
// VIEW: interactive client panel for the Office Locator & Routing system (Geoapify map + route line).

import Link from "next/link";
import { startTransition, useActionState, useMemo, useRef, useState } from "react";
import {
  geocodeOriginAction,
  routeToOfficeAction,
  type OriginLookupState,
  type RouteLookupState,
} from "@/controllers/office-actions";
import { formatDistanceKm, hasCompleteHours, rankOfficesByDistance, WEEKDAYS } from "@/controllers/office-helpers";
import type { OfficeLocatorData } from "@/controllers/offices";
import type { RouteMode } from "@/lib/geoapify";
import { OfficeMap } from "./office-map";

const formatDate = (date: Date | null) =>
  date ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(date) : "Unverified";

function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

export function OfficeLocatorClient({
  selectedService,
  selectedOfficeId,
  offices,
  canManage,
  geoapifyConfigured,
}: Omit<OfficeLocatorData, "viewer" | "canAppointments">) {
  const [originState, geocodeAction, geocoding] = useActionState<OriginLookupState, FormData>(
    geocodeOriginAction,
    null,
  );
  const [routeState, routeAction, routing] = useActionState<RouteLookupState, FormData>(routeToOfficeAction, null);

  const [deviceOrigin, setDeviceOrigin] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [pickedOrigin, setPickedOrigin] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [geoStatus, setGeoStatus] = useState<{ error?: string; loading?: boolean }>({});
  const [originSource, setOriginSource] = useState<"none" | "manual" | "device" | "picked">("none");
  const [selectedId, setSelectedId] = useState<string | null>(selectedOfficeId ?? null);
  const [mode, setMode] = useState<RouteMode>("drive");

  const [locationQuery, setLocationQuery] = useState("");
  const [suggestions, setSuggestions] = useState<{ lat: number; lon: number; formatted: string }[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [focusedSuggestion, setFocusedSuggestion] = useState(-1);
  const suggestDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeOrigin =
    originSource === "device"
      ? deviceOrigin
      : originSource === "picked"
        ? pickedOrigin
        : originSource === "manual"
          ? (originState?.origin ?? null)
          : null;

  const rankedOffices = useMemo(() => rankOfficesByDistance(offices, activeOrigin), [offices, activeOrigin]);
  const selectedOffice = rankedOffices.find((o) => o.id === selectedId) ?? rankedOffices[0] ?? null;

  const mapPins = useMemo(
    () =>
      rankedOffices
        .filter((o) => o.latitude !== null && o.longitude !== null)
        .map((o) => ({ id: o.id, name: o.name, lat: o.latitude!, lon: o.longitude! })),
    [rankedOffices],
  );

  const activeRoute =
    activeOrigin && routeState?.officeId === selectedOffice?.id ? routeState?.route : undefined;
  const activeRouteError =
    activeOrigin && routeState?.officeId === selectedOffice?.id ? routeState?.error : undefined;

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

  function fetchLocationSuggestions(q: string) {
    if (suggestDebounce.current) clearTimeout(suggestDebounce.current);
    const trimmed = q.trim();
    if (trimmed.length < 2 || !geoapifyConfigured) {
      setSuggestions([]);
      setSuggestionsOpen(false);
      return;
    }
    suggestDebounce.current = setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const res = await window.fetch(`/offices/api/suggest?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            suggestions: { lat: number; lon: number; formatted: string }[];
          };
          setSuggestions(data.suggestions ?? []);
          setSuggestionsOpen((data.suggestions ?? []).length > 0);
        }
      } finally {
        setSuggestLoading(false);
      }
    }, 250);
  }

  function pickSuggestion(s: { lat: number; lon: number; formatted: string }) {
    setPickedOrigin({ lat: s.lat, lon: s.lon, label: s.formatted });
    setOriginSource("picked");
    setLocationQuery(s.formatted);
    setSuggestionsOpen(false);
    setFocusedSuggestion(-1);
    setSelectedId(null);
    setGeoStatus({});
  }

  function handleLocationKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!suggestionsOpen || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedSuggestion((f) => Math.min(f + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedSuggestion((f) => Math.max(f - 1, -1));
    } else if (e.key === "Enter" && focusedSuggestion >= 0) {
      e.preventDefault();
      const s = suggestions[focusedSuggestion];
      if (s) pickSuggestion(s);
    } else if (e.key === "Escape") {
      setSuggestionsOpen(false);
      setFocusedSuggestion(-1);
    }
  }

  function handleManualSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGeoStatus({});
    setSuggestionsOpen(false);
    setOriginSource("manual");
    setSelectedId(null);
    const formData = new FormData(event.currentTarget);
    startTransition(() => geocodeAction(formData));
  }

  function trackRoute(officeId: string) {
    if (!activeOrigin) return;
    const formData = new FormData();
    formData.set("officeId", officeId);
    formData.set("fromLat", String(activeOrigin.lat));
    formData.set("fromLon", String(activeOrigin.lon));
    formData.set("mode", mode);
    startTransition(() => routeAction(formData));
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Destination office selector & starting location controls */}
      <section className="panel p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label htmlFor="locator-office" className="field-label">
              Destination office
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
                {selectedOffice ? selectedOffice.department : "Select a destination office or set your starting location."}
              </p>
            )}
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleManualSearch} className="space-y-2">
              <label htmlFor="locator-address" className="field-label">
                Your starting location (for distance ranking and route tracking)
              </label>
              <div className="flex flex-wrap gap-2">
                <div className="relative min-w-[220px] flex-1">
                  <input
                    id="locator-address"
                    name="location"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-controls="locator-address-suggestions"
                    aria-expanded={suggestionsOpen}
                    value={locationQuery}
                    onChange={(e) => {
                      setLocationQuery(e.target.value);
                      setFocusedSuggestion(-1);
                      fetchLocationSuggestions(e.target.value);
                    }}
                    onFocus={() => {
                      if (suggestions.length > 0) setSuggestionsOpen(true);
                    }}
                    onBlur={() => setTimeout(() => setSuggestionsOpen(false), 150)}
                    onKeyDown={handleLocationKeyDown}
                    placeholder="Enter area or address, e.g. Dhanmondi, Dhaka"
                    className="field-input mt-0 w-full"
                  />
                  {suggestionsOpen && (
                    <ul
                      id="locator-address-suggestions"
                      role="listbox"
                      aria-label="Suggested locations"
                      className="panel absolute right-0 left-0 z-40 mt-1 max-h-60 overflow-y-auto py-1"
                    >
                      {suggestions.map((s, i) => (
                        <li key={`${s.lat}-${s.lon}-${i}`} role="option" aria-selected={focusedSuggestion === i}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              pickSuggestion(s);
                            }}
                            className={`block w-full px-3.5 py-2 text-left text-sm transition-colors ${
                              focusedSuggestion === i ? "bg-accent-surface font-medium text-heading" : "text-ink hover:bg-hover"
                            }`}
                          >
                            {s.formatted}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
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
                      setPickedOrigin(null);
                      setLocationQuery("");
                      setSuggestions([]);
                      setSuggestionsOpen(false);
                      setGeoStatus({});
                    }}
                    className="btn btn-secondary"
                  >
                    Clear
                  </button>
                )}
              </div>
              {suggestLoading && (
                <p className="text-xs text-secondary" aria-live="polite">
                  Loading location suggestions…
                </p>
              )}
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
                Starting from <span className="font-semibold text-ink">{activeOrigin.label}</span>. Offices in the
                dropdown are ranked by straight-line distance from your location.
              </p>
            )}
          </div>
        </div>

        {/* Route tracking bar: fix destination + show route lines on map */}
        {selectedOffice && (
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-line-item pt-4">
            {selectedOffice.latitude === null || selectedOffice.longitude === null ? (
              <p className="text-sm text-secondary">
                This office does not have verified coordinates yet, so route lines cannot be drawn on the map.
              </p>
            ) : !activeOrigin ? (
              <p className="text-sm text-secondary">
                Set your starting location above, then click <span className="font-semibold text-ink">Show route on map</span>{" "}
                to draw the path to <span className="font-semibold text-ink">{selectedOffice.name}</span>.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label htmlFor="track-mode" className="field-label">
                      Travel mode
                    </label>
                    <select
                      id="track-mode"
                      value={mode}
                      onChange={(e) => setMode(e.target.value as RouteMode)}
                      className="field-input"
                    >
                      <option value="drive">Drive</option>
                      <option value="walk">Walk</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => trackRoute(selectedOffice.id)}
                    disabled={routing}
                    className="btn btn-primary"
                  >
                    {routing ? "Drawing route…" : "Show route on map"}
                  </button>
                </div>
                {activeRoute && (
                  <p className="rounded-full bg-accent-surface px-3.5 py-1.5 text-sm font-semibold text-label">
                    Route: {formatDistanceKm(activeRoute.distanceMeters / 1000)} ·{" "}
                    {formatDuration(activeRoute.timeSeconds)} ({activeRoute.mode})
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {activeRouteError && (
          <p role="alert" className="mt-3 rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm text-danger">
            {activeRouteError}
          </p>
        )}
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

      {/* Geoapify map + selected office details */}
      {(rankedOffices.length > 0 || activeOrigin) && (
        <div className="space-y-4">
          <OfficeMap
            key={selectedOffice?.id ?? "map"}
            pins={mapPins}
            selectedId={selectedOffice?.id ?? null}
            onSelect={(id) => setSelectedId(id)}
            origin={activeOrigin}
            routePoints={activeRoute?.points ?? []}
            geoapifyConfigured={geoapifyConfigured}
          />

          {selectedOffice && (
            <article className="panel space-y-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-item pb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
                    {selectedOffice.department}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-heading">{selectedOffice.name}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedOffice.distanceKm !== null && (
                    <span className="rounded-full bg-accent-surface px-3 py-1 text-xs font-semibold text-label">
                      ~{formatDistanceKm(selectedOffice.distanceKm)} away
                    </span>
                  )}
                  <span className="rounded-full border border-line-choice bg-frame px-3 py-1 text-xs font-medium text-secondary">
                    Verified: {formatDate(selectedOffice.verifiedAt)}
                  </span>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-6">
                  <div className="rounded-xl border border-line-item bg-frame/70 p-4 sm:p-5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">Address</h3>
                    <p className="mt-1.5 text-base font-medium text-ink">
                      {selectedOffice.address}
                      {selectedOffice.city ? `, ${selectedOffice.city}` : ""}
                    </p>
                  </div>

                  <div className="rounded-xl border border-line-item bg-frame/70 p-4 sm:p-5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">Contact details</h3>
                    <dl className="mt-2 divide-y divide-line-item text-sm">
                      <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                        <dt className="text-secondary">Phone</dt>
                        <dd className="font-medium text-ink">{selectedOffice.phone || "Not listed"}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                        <dt className="text-secondary">Email</dt>
                        <dd className="font-medium text-ink">{selectedOffice.email || "Not listed"}</dd>
                      </div>
                      {selectedOffice.website && (
                        <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                          <dt className="text-secondary">Website</dt>
                          <dd>
                            <a
                              href={selectedOffice.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-primary underline underline-offset-4"
                            >
                              Visit website ↗
                            </a>
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="rounded-xl border border-line-item bg-frame/70 p-4 sm:p-5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">
                      Holiday closures &amp; source
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink">
                      {selectedOffice.holidayClosures || "No holiday closure notes listed."}
                      {selectedOffice.closedDates.length > 0 && ` Closed on ${selectedOffice.closedDates.join(", ")}.`}
                    </p>
                    <p className="mt-3 text-xs text-secondary">
                      Official source:{" "}
                      <a
                        href={selectedOffice.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-primary underline underline-offset-4"
                      >
                        {selectedOffice.sourceUrl}
                      </a>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-line-item bg-frame/70 p-4 sm:p-5 lg:col-span-6">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">Weekly hours</h3>
                  {hasCompleteHours(selectedOffice.weeklyHours) ? (
                    <ul className="mt-2 divide-y divide-line-item text-sm">
                      {WEEKDAYS.map(([key, label]) => {
                        const hoursText = selectedOffice.weeklyHours[key] || "Not listed";
                        const isClosed = hoursText.toLowerCase() === "closed";
                        return (
                          <li key={key} className="flex items-center justify-between gap-4 py-2.5 first:pt-1 last:pb-0">
                            <span className="font-medium text-label">{label}</span>
                            <span
                              className={
                                isClosed
                                  ? "rounded-full bg-hover px-2.5 py-0.5 text-xs font-medium text-secondary"
                                  : "tabular-nums text-ink"
                              }
                            >
                              {hoursText}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-secondary">Hours not verified yet.</p>
                  )}
                </div>
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}

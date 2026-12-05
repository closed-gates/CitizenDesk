// INFRASTRUCTURE: server-side Geoapify integration (geocoding, routing, and map tiles).
// Keeps GEOAPIFY_API_KEY private on the server; never expose it in browser JS, URLs, logs, or errors.

export type GeoapifyResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: "unconfigured" | "invalid_input" | "not_found" | "rate_limited" | "upstream_error"; error: string };

export type GeocodeMatch = {
  lat: number;
  lon: number;
  formatted: string;
  street?: string;
  city?: string;
};

export type RouteMode = "drive" | "walk" | "transit";

export type RouteStep = {
  instruction: string;
  distanceMeters: number;
  timeSeconds: number;
};

export type RouteGuidance = {
  distanceMeters: number;
  timeSeconds: number;
  mode: RouteMode;
  points: [number, number][]; // [lat, lon]
  steps: RouteStep[];
  attribution: string;
};

type CacheEntry<T> = { value: T; expiresAt: number };
const GEOCODE_CACHE = new Map<string, CacheEntry<GeocodeMatch>>();
const AUTOCOMPLETE_CACHE = new Map<string, CacheEntry<GeocodeMatch[]>>();
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

function apiKey(): string | null {
  const key = process.env.GEOAPIFY_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function isGeoapifyConfigured(): boolean {
  return apiKey() !== null;
}

function validLatLon(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

function setCachedGeocode(key: string, value: GeocodeMatch) {
  if (GEOCODE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldest = GEOCODE_CACHE.keys().next().value;
    if (oldest) GEOCODE_CACHE.delete(oldest);
  }
  GEOCODE_CACHE.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export async function geocodeAddress(rawQuery: string): Promise<GeoapifyResult<GeocodeMatch>> {
  const key = apiKey();
  if (!key) {
    return {
      ok: false,
      code: "unconfigured",
      error: "Address lookup is unavailable because Geoapify is not configured on this server.",
    };
  }

  const query = rawQuery.trim().replace(/\s+/g, " ");
  if (query.length < 3 || query.length > 200) {
    return {
      ok: false,
      code: "invalid_input",
      error: "Enter an address or area between 3 and 200 characters.",
    };
  }

  const cacheKey = query.toLowerCase();
  const cached = GEOCODE_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: cached.value };
  }

  const url = new URL("https://api.geoapify.com/v1/geocode/search");
  url.searchParams.set("text", query);
  url.searchParams.set("limit", "1");
  url.searchParams.set("filter", "countrycode:bd");
  url.searchParams.set("format", "json");
  url.searchParams.set("apiKey", key);

  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (res.status === 429) {
      return {
        ok: false,
        code: "rate_limited",
        error: "Location lookup is temporarily busy (rate limit reached). Try again in a moment.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        code: "upstream_error",
        error: "Could not look up that address right now. You can still browse offices or use device location.",
      };
    }

    const body = (await res.json()) as {
      results?: { lat?: number; lon?: number; formatted?: string }[];
    };
    const first = body.results?.[0];
    if (!first || typeof first.lat !== "number" || typeof first.lon !== "number" || !validLatLon(first.lat, first.lon)) {
      return {
        ok: false,
        code: "not_found",
        error: "No matching location found in Bangladesh. Try adding a city or district name.",
      };
    }

    const match: GeocodeMatch = {
      lat: first.lat,
      lon: first.lon,
      formatted: typeof first.formatted === "string" && first.formatted.trim() ? first.formatted.trim() : query,
    };
    setCachedGeocode(cacheKey, match);
    return { ok: true, data: match };
  } catch {
    return {
      ok: false,
      code: "upstream_error",
      error: "Location lookup timed out or could not reach the mapping service.",
    };
  }
}

export async function autocompleteLocation(rawQuery: string): Promise<GeoapifyResult<GeocodeMatch[]>> {
  const key = apiKey();
  if (!key) {
    return {
      ok: false,
      code: "unconfigured",
      error: "Location suggestions are unavailable because Geoapify is not configured.",
    };
  }

  const query = rawQuery.trim().replace(/\s+/g, " ");
  if (query.length < 2 || query.length > 200) {
    return { ok: true, data: [] };
  }

  const cacheKey = query.toLowerCase();
  const cached = AUTOCOMPLETE_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: cached.value };
  }

  const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  url.searchParams.set("text", query);
  url.searchParams.set("limit", "5");
  url.searchParams.set("filter", "countrycode:bd");
  url.searchParams.set("format", "json");
  url.searchParams.set("apiKey", key);

  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (res.status === 429) {
      return { ok: false, code: "rate_limited", error: "Location suggestions rate-limited. Try again shortly." };
    }
    if (!res.ok) {
      return { ok: false, code: "upstream_error", error: "Could not load location suggestions." };
    }

    const body = (await res.json()) as {
      results?: { lat?: number; lon?: number; formatted?: string }[];
    };
    const matches: GeocodeMatch[] = (body.results ?? [])
      .filter(
        (r): r is { lat: number; lon: number; formatted?: string } =>
          typeof r.lat === "number" &&
          typeof r.lon === "number" &&
          validLatLon(r.lat, r.lon) &&
          typeof r.formatted === "string" &&
          r.formatted.trim().length > 0,
      )
      .map((r) => ({
        lat: r.lat,
        lon: r.lon,
        formatted: r.formatted!.trim(),
      }));

    if (AUTOCOMPLETE_CACHE.size >= MAX_CACHE_ENTRIES) {
      const oldest = AUTOCOMPLETE_CACHE.keys().next().value;
      if (oldest) AUTOCOMPLETE_CACHE.delete(oldest);
    }
    AUTOCOMPLETE_CACHE.set(cacheKey, { value: matches, expiresAt: Date.now() + CACHE_TTL_MS });
    return { ok: true, data: matches };
  } catch {
    return { ok: false, code: "upstream_error", error: "Location suggestions timed out." };
  }
}

export async function reverseGeocodeCoords(lat: number, lon: number): Promise<GeoapifyResult<GeocodeMatch>> {
  const key = apiKey();
  if (!key) {
    return {
      ok: false,
      code: "unconfigured",
      error: "Reverse geocoding is unavailable because Geoapify is not configured on this server.",
    };
  }
  if (!validLatLon(lat, lon)) {
    return { ok: false, code: "invalid_input", error: "Invalid coordinates." };
  }

  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("format", "json");
  url.searchParams.set("apiKey", key);

  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (res.status === 429) {
      return { ok: false, code: "rate_limited", error: "Geoapify rate limit reached. Try again in a moment." };
    }
    if (!res.ok) {
      return { ok: false, code: "upstream_error", error: "Could not look up the address for that pin." };
    }
    const body = (await res.json()) as {
      results?: {
        lat?: number;
        lon?: number;
        formatted?: string;
        address_line1?: string;
        street?: string;
        suburb?: string;
        city?: string;
        county?: string;
        state_district?: string;
      }[];
    };
    const first = body.results?.[0];
    if (!first) {
      return { ok: false, code: "not_found", error: "No address found for that map location." };
    }
    const streetParts = [first.address_line1 ?? first.street, first.suburb].filter(
      (v, i, arr) => typeof v === "string" && v.trim() && arr.indexOf(v) === i,
    );
    const city = (first.city ?? first.state_district ?? first.county ?? "").trim();
    const formatted = (first.formatted ?? streetParts.join(", ")).trim() || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    return {
      ok: true,
      data: {
        lat,
        lon,
        formatted,
        street: streetParts.join(", ") || formatted,
        city,
      },
    };
  } catch {
    return { ok: false, code: "upstream_error", error: "Reverse geocoding timed out." };
  }
}

export async function getGeoapifyRoute(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
  mode: RouteMode = "drive",
): Promise<GeoapifyResult<RouteGuidance>> {
  const key = apiKey();
  if (!key) {
    return {
      ok: false,
      code: "unconfigured",
      error: "In-app routing is unavailable because Geoapify is not configured. Use the external directions link instead.",
    };
  }

  if (!validLatLon(from.lat, from.lon) || !validLatLon(to.lat, to.lon)) {
    return { ok: false, code: "invalid_input", error: "Invalid start or destination coordinates." };
  }

  const url = new URL("https://api.geoapify.com/v1/routing");
  url.searchParams.set("waypoints", `${from.lat},${from.lon}|${to.lat},${to.lon}`);
  url.searchParams.set("mode", mode);
  url.searchParams.set("details", "instruction_details");
  url.searchParams.set("apiKey", key);

  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (res.status === 429) {
      return {
        ok: false,
        code: "rate_limited",
        error: "Routing is temporarily rate-limited. Try again shortly or use the external directions link.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        code: "upstream_error",
        error: "Could not calculate a route right now. Use the external directions link instead.",
      };
    }

    const body = (await res.json()) as {
      features?: {
        properties?: {
          distance?: number;
          time?: number;
          legs?: {
            steps?: { instruction?: { text?: string }; distance?: number; time?: number }[];
          }[];
        };
        geometry?: {
          type?: string;
          coordinates?: number[][] | number[][][];
        };
      }[];
    };

    const feature = body.features?.[0];
    if (!feature?.properties || !feature.geometry?.coordinates) {
      return {
        ok: false,
        code: "not_found",
        error: "No route could be found between your location and this office.",
      };
    }

    const rawCoords =
      feature.geometry.type === "MultiLineString"
        ? (feature.geometry.coordinates as number[][][]).flat()
        : (feature.geometry.coordinates as number[][]);

    const points: [number, number][] = rawCoords
      .filter((pair) => Array.isArray(pair) && pair.length >= 2 && validLatLon(pair[1], pair[0]))
      .map((pair) => [pair[1], pair[0]]);

    const steps: RouteStep[] = (feature.properties.legs ?? []).flatMap((leg) =>
      (leg.steps ?? [])
        .filter((s) => typeof s.instruction?.text === "string" && s.instruction.text.trim().length > 0)
        .map((s) => ({
          instruction: s.instruction!.text!.trim(),
          distanceMeters: typeof s.distance === "number" ? Math.round(s.distance) : 0,
          timeSeconds: typeof s.time === "number" ? Math.round(s.time) : 0,
        })),
    );

    return {
      ok: true,
      data: {
        distanceMeters: Math.round(feature.properties.distance ?? 0),
        timeSeconds: Math.round(feature.properties.time ?? 0),
        mode,
        points,
        steps,
        attribution: "Powered by Geoapify",
      },
    };
  } catch {
    return {
      ok: false,
      code: "upstream_error",
      error: "Routing timed out or could not reach Geoapify. Use the external directions link instead.",
    };
  }
}

export async function fetchGeoapifyTile(
  z: number,
  x: number,
  y: number,
): Promise<{ ok: true; bytes: ArrayBuffer; contentType: string } | { ok: false; status: number }> {
  const key = apiKey();
  if (!key) return { ok: false, status: 503 };

  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 0 || z > 19) {
    return { ok: false, status: 400 };
  }
  const maxTile = 1 << z;
  if (x < 0 || x >= maxTile || y < 0 || y >= maxTile) {
    return { ok: false, status: 400 };
  }

  const url = `https://maps.geoapify.com/v1/tile/osm-bright/${z}/${x}/${y}.png?apiKey=${encodeURIComponent(key)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { ok: false, status: res.status === 429 ? 429 : 502 };
    const bytes = await res.arrayBuffer();
    return { ok: true, bytes, contentType: res.headers.get("content-type") ?? "image/png" };
  } catch {
    return { ok: false, status: 504 };
  }
}

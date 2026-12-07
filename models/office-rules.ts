// Pure validation, distance calculation, and formatting helpers for offices.
// Import-free (except zod + departments) so `npm test` runs it directly.

import { z } from "zod";

export const WEEKDAYS = [
  ["sun", "Sunday"],
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
] as const;

export type WeekdayKey = (typeof WEEKDAYS)[number][0];
export type WeeklyHours = Partial<Record<WeekdayKey, string>>;

const optionalTrimmed = (max: number) =>
  z.string().trim().max(max).optional().default("");

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "Enter a valid http(s) URL.")
  .optional()
  .default("");

const optionalCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z
      .number()
      .finite(`${label} must be a valid number.`)
      .min(min, `${label} must be between ${min} and ${max}.`)
      .max(max, `${label} must be between ${min} and ${max}.`)
      .nullable(),
  );

export const weeklyHoursSchema = z.object({
  sun: optionalTrimmed(80),
  mon: optionalTrimmed(80),
  tue: optionalTrimmed(80),
  wed: optionalTrimmed(80),
  thu: optionalTrimmed(80),
  fri: optionalTrimmed(80),
  sat: optionalTrimmed(80),
});

export const officeInputSchema = z
  .object({
    name: z.string().trim().min(3, "Office name must be at least 3 characters.").max(160),
    department: z.string().trim().min(2, "Enter a government department.").max(120),
    handlesDepartmentServices: z.boolean().default(true),
    serviceSlugs: z.array(z.string().trim().min(1)).default([]),
    address: z.string().trim().min(5, "Enter the office street address.").max(300),
    city: optionalTrimmed(80),
    phone: optionalTrimmed(60),
    email: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address.")
      .optional()
      .default(""),
    website: optionalUrl,
    latitude: optionalCoord(-90, 90, "Latitude"),
    longitude: optionalCoord(-180, 180, "Longitude"),
    weeklyHours: weeklyHoursSchema.default({ sun: "", mon: "", tue: "", wed: "", thu: "", fri: "", sat: "" }),
    holidayClosures: optionalTrimmed(300),
    closedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(60).default([]),
    slotCapacity: z.coerce.number().int().min(1).max(20).default(4),
    sourceUrl: z
      .string()
      .trim()
      .refine((v) => /^https?:\/\//i.test(v), "Enter an official source URL starting with http:// or https://."),
    verifiedAt: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : String(v).trim()),
      z
        .string()
        .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid verification date.")
        .nullable(),
    ),
  })
  .refine((data) => (data.latitude === null) === (data.longitude === null), {
    message: "Provide both latitude and longitude, or leave both blank.",
    path: ["latitude"],
  });

export type OfficeInput = z.infer<typeof officeInputSchema>;

export function parseWeeklyHours(raw: unknown): WeeklyHours {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  const out: WeeklyHours = {};
  for (const [key] of WEEKDAYS) {
    const val = record[key];
    if (typeof val === "string" && val.trim()) out[key] = val.trim();
  }
  return out;
}

export function parseClosedDates(raw: unknown): string[] {
  const source = Array.isArray(raw) ? raw : [];
  return source
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))
    .slice(0, 60);
}

export function hasCompleteHours(hours: WeeklyHours): boolean {
  return WEEKDAYS.some(([key]) => Boolean(hours[key]?.trim()));
}

export function haversineDistanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export function rankOfficesByDistance<T extends { latitude: number | null; longitude: number | null; name: string }>(
  offices: T[],
  origin: { lat: number; lon: number } | null,
): (T & { distanceKm: number | null })[] {
  const withDist = offices.map((office) => {
    const distanceKm =
      origin && office.latitude !== null && office.longitude !== null
        ? haversineDistanceKm(origin, { lat: office.latitude, lon: office.longitude })
        : null;
    return { ...office, distanceKm };
  });

  if (!origin) return withDist;

  return [...withDist].sort((a, b) => {
    if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
    if (a.distanceKm !== null) return -1;
    if (b.distanceKm !== null) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function externalDirectionsUrl(
  office: { latitude: number | null; longitude: number | null; address: string; city?: string },
  origin?: { lat: number; lon: number } | null,
): string {
  if (office.latitude !== null && office.longitude !== null) {
    if (origin) {
      return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${origin.lat}%2C${origin.lon}%3B${office.latitude}%2C${office.longitude}`;
    }
    return `https://www.openstreetmap.org/?mlat=${office.latitude}&mlon=${office.longitude}#map=16/${office.latitude}/${office.longitude}`;
  }
  const query = [office.address, office.city].filter(Boolean).join(", ");
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`;
}

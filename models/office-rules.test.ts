import assert from "node:assert/strict";
import { test } from "node:test";
import {
  externalDirectionsUrl,
  formatDistanceKm,
  hasCompleteHours,
  haversineDistanceKm,
  officeInputSchema,
  parseWeeklyHours,
  rankOfficesByDistance,
} from "./office-rules.ts";

const validBase = {
  name: "Regional Passport Office, Agargaon",
  department: "Department of Immigration and Passports",
  handlesDepartmentServices: true,
  serviceSlugs: ["epassport"],
  address: "E-7, Agargaon, Sher-e-Bangla Nagar",
  city: "Dhaka",
  phone: "+8802-000000",
  email: "info@example.gov.bd",
  website: "https://www.passport.gov.bd",
  latitude: 23.7776,
  longitude: 90.3792,
  weeklyHours: { sun: "9:00 AM - 4:00 PM", mon: "9:00 AM - 4:00 PM" },
  holidayClosures: "Closed on Friday, Saturday, and public holidays.",
  sourceUrl: "https://www.passport.gov.bd",
  verifiedAt: "2026-11-15",
};

test("officeInputSchema accepts a valid office with or without coordinates", () => {
  assert.equal(officeInputSchema.safeParse(validBase).success, true);
  assert.equal(officeInputSchema.safeParse({ ...validBase, latitude: "", longitude: "" }).success, true);
});

test("officeInputSchema rejects partial coordinates, blank department, and bad sourceUrl", () => {
  assert.equal(officeInputSchema.safeParse({ ...validBase, latitude: 23.77, longitude: "" }).success, false);
  assert.equal(officeInputSchema.safeParse({ ...validBase, latitude: 95, longitude: 90.3 }).success, false);
  assert.equal(officeInputSchema.safeParse({ ...validBase, department: "" }).success, false);
  assert.equal(officeInputSchema.safeParse({ ...validBase, sourceUrl: "not-a-url" }).success, false);
});

test("haversineDistanceKm and rankOfficesByDistance rank nearest verified coordinates first", () => {
  const origin = { lat: 23.78, lon: 90.38 }; // near Agargaon, Dhaka
  const far = { id: "far", name: "Chattogram Office", latitude: 22.3569, longitude: 91.7832 };
  const near = { id: "near", name: "Dhaka Office", latitude: 23.7776, longitude: 90.3792 };
  const unmapped = { id: "unmapped", name: "Pending Coords Office", latitude: null, longitude: null };

  const ranked = rankOfficesByDistance([far, unmapped, near], origin);
  assert.deepEqual(
    ranked.map((o) => o.id),
    ["near", "far", "unmapped"],
  );
  assert.ok(ranked[0].distanceKm !== null && ranked[0].distanceKm < 1);
  assert.ok(ranked[1].distanceKm !== null && ranked[1].distanceKm > 150);
  assert.equal(ranked[2].distanceKm, null);
  assert.equal(formatDistanceKm(0.42), "420 m");
  assert.equal(formatDistanceKm(12.34), "12.3 km");
  assert.ok(haversineDistanceKm(origin, origin) === 0);
});

test("parseWeeklyHours and hasCompleteHours handle incomplete or missing hours safely", () => {
  assert.deepEqual(parseWeeklyHours(null), {});
  assert.equal(hasCompleteHours(parseWeeklyHours(null)), false);
  const parsed = parseWeeklyHours({ sun: " 9:00 AM - 4:00 PM ", fri: "" });
  assert.deepEqual(parsed, { sun: "9:00 AM - 4:00 PM" });
  assert.equal(hasCompleteHours(parsed), true);
});

test("externalDirectionsUrl builds coordinate directions or address search fallback", () => {
  const withCoords = externalDirectionsUrl(
    { latitude: 23.7776, longitude: 90.3792, address: "Agargaon", city: "Dhaka" },
    { lat: 23.75, lon: 90.39 },
  );
  assert.ok(withCoords.includes("openstreetmap.org/directions"));

  const withoutCoords = externalDirectionsUrl({ latitude: null, longitude: null, address: "Agargaon", city: "Dhaka" });
  assert.ok(withoutCoords.includes("openstreetmap.org/search?query="));
});

// MODEL: which published CitizenDesk services carry a Bangladesh document expiry / renewal timeline.
import type { DocumentKind } from "./notification-rules.ts";
import { BANGLADESH_DOCUMENT_RULES, expiryOffsets } from "./notification-rules.ts";

/** Services on the site whose issued documents citizens may track for expiry reminders. */
export const TRACKABLE_SERVICE_DEADLINES: Record<
  string,
  { kind: DocumentKind; validity: string }
> = {
  "e-passport": {
    kind: "PASSPORT",
    validity: BANGLADESH_DOCUMENT_RULES.PASSPORT.validity,
  },
  "driving-licence": {
    kind: "DRIVING_LICENCE",
    validity: BANGLADESH_DOCUMENT_RULES.DRIVING_LICENCE.validity,
  },
  "trade-licence": {
    kind: "TRADE_LICENCE",
    validity: BANGLADESH_DOCUMENT_RULES.TRADE_LICENCE.validity,
  },
  "vehicle-registration": {
    kind: "VEHICLE_FITNESS",
    validity:
      "Vehicle registration and fitness certificates must stay valid. BRTA issues fitness for 1, 2 or 5 years depending on the vehicle; renew before expiry.",
  },
  "drug-licence": {
    kind: "CUSTOM",
    validity: "Drug licences are renewed on a fixed validity period set on the licence. Track the expiry printed on yours.",
  },
  "import-registration": {
    kind: "CUSTOM",
    validity: "Import registration certificates are renewed before expiry under customs rules.",
  },
  "vat-registration": {
    kind: "CUSTOM",
    validity: "VAT registration may need periodic renewal or update; track the expiry or renewal date on your certificate.",
  },
  "police-clearance": {
    kind: "CUSTOM",
    validity: "Police clearance certificates are issued for a limited validity. Renew before the date on the certificate.",
  },
  "national-id": {
    kind: "CUSTOM",
    validity: "Track reissue or card renewal when your NID centre sets an expiry or replacement deadline on your card.",
  },
};

/** Sentinel select value: citizen names a service that is not on the published list. */
export const OTHER_TRACKED_SERVICE = "others";

export function isTrackableServiceSlug(slug: string): boolean {
  return Object.hasOwn(TRACKABLE_SERVICE_DEADLINES, slug);
}

export function isOtherTrackedService(slug: string): boolean {
  return slug.trim().toLowerCase() === OTHER_TRACKED_SERVICE;
}

export function documentKindForService(slug: string): DocumentKind | null {
  if (isOtherTrackedService(slug)) return "CUSTOM";
  return TRACKABLE_SERVICE_DEADLINES[slug]?.kind ?? null;
}

/** Name typed when the citizen picks Others. */
export function validateOtherServiceName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return "Type the name of the service or document.";
  if (name.length < 2) return "Use at least 2 characters for the service name.";
  if (name.length > 80) return "Keep the service name to 80 characters or fewer.";
  if (/[\u0000-\u001f\u007f]/.test(name)) return "Remove control characters from the service name.";
  return null;
}

export function reminderOffsetSummary(kind: DocumentKind): string {
  const days = [...expiryOffsets(kind)].map((d) => Math.abs(d)).sort((a, b) => b - a);
  return `Reminders ${days.join(", ")} days before expiry`;
}
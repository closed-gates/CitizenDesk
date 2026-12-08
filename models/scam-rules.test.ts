import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildComplaintLetters,
  canTransitionComplaint,
  chooseComplaintRoute,
  detectLookupKind,
  evaluateLookup,
  formatComplaintReference,
  isFreeMailDomain,
  normalizeOfficialDomain,
  registrableDomain,
  validateComplaintInput,
} from "./scam-rules.ts";

const verifiedAt = new Date("2026-11-01T00:00:00Z");

test("registrable domains keep the agency label under gov.bd", () => {
  assert.equal(registrableDomain("www.epassport.gov.bd"), "epassport.gov.bd");
  assert.equal(registrableDomain("services.nidw.gov.bd"), "nidw.gov.bd");
  assert.equal(registrableDomain("brta.gov.bd"), "brta.gov.bd");
  assert.equal(isFreeMailDomain("gmail.com"), true);
  assert.equal(isFreeMailDomain("dip.gov.bd"), false);
});

test("lookup input is normalized and invalid input is rejected", () => {
  const domain = detectLookupKind("  HTTPS://WWW.epassport.gov.bd/apply?x=1  ");
  assert.equal(domain.ok, true);
  if (domain.ok) assert.deepEqual(domain.data, { kind: "DOMAIN", value: "epassport.gov.bd" });
  assert.equal(detectLookupKind("").ok, false);
  assert.equal(detectLookupKind("not a thing").ok, false);
  const official = normalizeOfficialDomain("https://www.dip.gov.bd/path");
  assert.equal(official.ok && official.data, "dip.gov.bd");
});

test("only exact official domains verify, and subdomains need the flag", () => {
  const domains = [
    { domain: "epassport.gov.bd", includesSubdomains: false, department: "DIP", serviceSlug: "e-passport", lastVerifiedAt: verifiedAt },
    { domain: "brta.gov.bd", includesSubdomains: true, department: "BRTA", serviceSlug: "driving-licence", lastVerifiedAt: verifiedAt },
  ];
  const verified = evaluateLookup({
    raw: "https://epassport.gov.bd/login",
    domains,
    contacts: [],
    watchlist: [],
  });
  assert.equal(verified.ok && verified.data.verdict, "VERIFIED");

  const bareSub = evaluateLookup({ raw: "portal.epassport.gov.bd", domains, contacts: [], watchlist: [] });
  assert.equal(bareSub.ok && bareSub.data.verdict, "SCAM");

  const allowedSub = evaluateLookup({ raw: "portal.brta.gov.bd", domains, contacts: [], watchlist: [] });
  assert.equal(allowedSub.ok && allowedSub.data.verdict, "VERIFIED");

  const scam = evaluateLookup({
    raw: "epassport-gov-bd.com",
    domains,
    contacts: [],
    watchlist: [{ kind: "DOMAIN", value: "epassport-gov-bd.com", reason: "Phishing copy of the passport portal" }],
  });
  assert.equal(scam.ok && scam.data.verdict, "SCAM");
  assert.equal(scam.ok && scam.data.knownScam, true);
});

test("emails and phones verify only against official contacts; free mail is always scam", () => {
  const contacts = [
    {
      kind: "EMAIL" as const,
      value: "info@dip.gov.bd",
      department: "DIP",
      serviceSlug: "e-passport",
      label: "DIP info",
      lastVerifiedAt: verifiedAt,
    },
    {
      kind: "PHONE" as const,
      value: "88029655000",
      department: "DIP",
      serviceSlug: null,
      label: "Hotline",
      lastVerifiedAt: verifiedAt,
    },
  ];
  const email = evaluateLookup({ raw: "info@dip.gov.bd", domains: [], contacts, watchlist: [] });
  assert.equal(email.ok && email.data.verdict, "VERIFIED");
  const free = evaluateLookup({ raw: "passport@gmail.com", domains: [], contacts, watchlist: [] });
  assert.equal(free.ok && free.data.verdict, "SCAM");
  const phone = evaluateLookup({ raw: "+880 2 965 5000", domains: [], contacts, watchlist: [] });
  assert.equal(phone.ok && phone.data.verdict, "VERIFIED");
  const unknownPhone = evaluateLookup({ raw: "01712345678", domains: [], contacts, watchlist: [] });
  assert.equal(unknownPhone.ok && unknownPhone.data.verdict, "SCAM");
});

test("complaint routing and transitions follow the rights-center rules", () => {
  assert.deepEqual(chooseComplaintRoute({ category: "FAKE_WEBSITE", officeId: "o1", officeDepartment: "DIP", grievanceOfficeId: "g1" }), {
    route: "ADMIN",
    routedOfficeId: null,
  });
  assert.deepEqual(chooseComplaintRoute({ category: "OVERCHARGING", officeId: "o1", officeDepartment: "DIP", grievanceOfficeId: "g1" }), {
    route: "OFFICE",
    routedOfficeId: "o1",
  });
  assert.deepEqual(chooseComplaintRoute({ category: "BRIBE_DEMAND", officeId: null, officeDepartment: "DIP", grievanceOfficeId: "g1" }), {
    route: "DEPARTMENT_GRIEVANCE",
    routedOfficeId: "g1",
  });
  assert.equal(canTransitionComplaint("SUBMITTED", "UNDER_REVIEW", "staff"), true);
  assert.equal(canTransitionComplaint("SUBMITTED", "WITHDRAWN", "citizen"), true);
  assert.equal(canTransitionComplaint("RESOLVED", "UNDER_REVIEW", "admin"), false);
  assert.equal(formatComplaintReference(2026, 123), "CD-CMP-2026-000123");
});

test("complaint letters and input validation", () => {
  assert.equal(validateComplaintInput({ category: "OTHER", description: "too short", incidentOn: "2026-12-01", today: "2026-12-08" }).ok, false);
  const ok = validateComplaintInput({
    category: "BRIBE_DEMAND",
    description: "An agent asked for money outside the counter to speed up my passport.",
    incidentOn: "2026-12-01",
    amount: "5000",
    today: "2026-12-08",
  });
  assert.equal(ok.ok, true);
  const letters = buildComplaintLetters({
    reference: "CD-CMP-2026-000001",
    categoryLabel: "Bribe demand",
    serviceName: "e-Passport",
    officeName: "Agargaon",
    incidentOn: "2026-12-01",
    description: "Asked for money.",
    amountCents: 500000,
    anonymous: true,
    citizenName: "Citizen",
    citizenEmail: "c@example.com",
    today: "8 December 2026",
  });
  assert.match(letters.en, /CD-CMP-2026-000001/);
  assert.match(letters.bn, /রেফারেন্স/);
  assert.match(letters.en, /identity withheld/);
});

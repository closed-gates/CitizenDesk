import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSampleFields, slugifyGuideText, validateFormGuideInput } from "./form-guide-rules.ts";

test("slugifyGuideText generates clean lowercase slugs", () => {
  assert.equal(slugifyGuideText("e-Passport Application Form (DIP)"), "e-passport-application-form-dip");
  assert.equal(slugifyGuideText("  NID Form 2! "), "nid-form-2");
});

test("validateFormGuideInput accepts valid draft and published guides", () => {
  const result = validateFormGuideInput({
    title: "e-Passport Application Form Guide",
    slug: "",
    serviceSlug: "e-passport",
    summary: "Plain-language field guide for filling in the Department of Immigration and Passports form.",
    status: "PUBLISHED",
    blankFormUrl: "https://www.epassport.gov.bd/instructions/application-form",
    blankFormLabel: "Official DIP blank form PDF",
    blankFormNote: "Print on A4 paper.",
    sourceAgency: "Department of Immigration and Passports",
    sourceUrl: "https://www.epassport.gov.bd/",
    formVersion: "v2025.1",
    lastReviewedAt: "2026-12-01",
    sampleFields: JSON.stringify([
      {
        id: "f1",
        sectionTitle: "Personal details",
        fieldLabel: "Given name",
        plainExplanation: "Enter your first and middle names exactly as printed on your NID or birth certificate.",
        sampleExample: "Example: Md. Karim",
        commonMistake: "Do not include titles like Mr. or Dr.",
        requiredNote: "Required",
      },
    ]),
    generalTips: "Double-check spelling before submitting.",
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.slug, "e-passport-application-form-guide");
    assert.equal(result.data.status, "PUBLISHED");
    assert.equal(result.data.sampleFields.length, 1);
    assert.equal(result.data.lastReviewedAt, "2026-12-01");
  }
});

test("validateFormGuideInput rejects invalid URLs, dates, and incomplete sample fields", () => {
  const badUrl = validateFormGuideInput({
    title: "NID Form Guide",
    summary: "How to fill in Form 2 for voter registration.",
    status: "DRAFT",
    blankFormUrl: "javascript:alert(1)",
    sampleFields: "[]",
  });
  assert.equal(badUrl.ok, false);

  const badDate = validateFormGuideInput({
    title: "NID Form Guide",
    summary: "How to fill in Form 2 for voter registration.",
    status: "DRAFT",
    lastReviewedAt: "2026-02-30",
    sampleFields: "[]",
  });
  assert.equal(badDate.ok, false);

  const parsed = parseSampleFields([
    { sectionTitle: "Identity", fieldLabel: "NID number", plainExplanation: "10 or 17 digit number." },
    { sectionTitle: "Empty", fieldLabel: "", plainExplanation: "" },
  ]);
  assert.equal(parsed.length, 1);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normaliseQuery, scoreServiceMatch } from "./directory-search.ts";

const PASSPORT = {
  name: "e-Passport",
  summary: "Apply for a new Bangladesh Machine Readable Passport or Electronic Passport, or re-issue an existing one.",
  agency: "Department of Immigration and Passports",
};

const DRIVING = {
  name: "Smart card driving licence",
  summary: "Apply for a learner's licence and obtain the smart card driving licence through BRTA.",
  agency: "Bangladesh Road Transport Authority (BRTA)",
};

const TRADE = {
  name: "Trade licence",
  summary: "Obtain a trade licence to operate a business legally.",
  agency: "City Corporation / Municipality",
};

describe("directory search", () => {
  it("strips filler words from plain-language queries", () => {
    assert.deepEqual(normaliseQuery("how to get a passport online"), ["passport"]);
  });

  it("forgives small typos like pasport", () => {
    const tokens = normaliseQuery("pasport");
    assert.ok(scoreServiceMatch(PASSPORT, tokens) > 0);
  });

  it("understands alternative spellings like license vs licence", () => {
    const tokens = normaliseQuery("trade license");
    assert.ok(scoreServiceMatch(TRADE, tokens) > 0);
  });

  it("matches Bangla terms to English service entries", () => {
    assert.ok(scoreServiceMatch(PASSPORT, normaliseQuery("পাসপোর্ট কিভাবে পাব")) > 0);
    assert.ok(scoreServiceMatch(DRIVING, normaliseQuery("ড্রাইভিং লাইসেন্স")) > 0);
  });

  it("ranks direct name matches above unrelated services", () => {
    const tokens = normaliseQuery("renew passport");
    assert.ok(scoreServiceMatch(PASSPORT, tokens) > scoreServiceMatch(DRIVING, tokens));
  });

  it("matches services by category name even if not in title or agency", () => {
    const drugLicence = {
      name: "Drug licence",
      category: "health",
      summary: "Register a pharmacy or wholesale drug business.",
      agency: "Directorate General of Drug Administration (DGDA)",
    };
    assert.ok(scoreServiceMatch(drugLicence, normaliseQuery("health")) > 0);
  });
});

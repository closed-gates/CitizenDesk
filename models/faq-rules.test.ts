import assert from "node:assert/strict";
import { test } from "node:test";
import { faqTopicLabel, isSafeInternalPath, validateFaqInput } from "./faq-rules.ts";

test("isSafeInternalPath allows internal CitizenDesk paths and rejects external or protocol-relative URLs", () => {
  assert.equal(isSafeInternalPath("/checklist"), true);
  assert.equal(isSafeInternalPath("/forms/e-passport"), true);
  assert.equal(isSafeInternalPath("//evil.com"), false);
  assert.equal(isSafeInternalPath("https://evil.com"), false);
  assert.equal(isSafeInternalPath("checklist"), false);
});

test("validateFaqInput accepts valid FAQ entry with source and circumstance note", () => {
  const result = validateFaqInput({
    question: "How long does e-Passport police verification take?",
    slug: "",
    answer: "Processing times depend on your local police station and whether your permanent and present addresses differ.",
    topic: "GOVERNMENT_SERVICES",
    serviceSlug: "e-passport",
    status: "PUBLISHED",
    citizendeskPath: "/walkthrough/e-passport",
    citizendeskLabel: "Open e-Passport walkthrough",
    sourceAgency: "Department of Immigration and Passports",
    sourceUrl: "https://www.epassport.gov.bd/",
    lastReviewedAt: "2026-12-01",
    dependsOnCircumstances: true,
    circumstanceNote: "Timelines vary by district and delivery tier.",
    sortOrder: "2",
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.slug, "how-long-does-e-passport-police-verification-take");
    assert.equal(result.data.dependsOnCircumstances, true);
    assert.equal(result.data.sortOrder, 2);
  }
});

test("validateFaqInput rejects unsafe internal links, invalid topics, and bad source URLs", () => {
  const badPath = validateFaqInput({
    question: "Where do I upload documents?",
    answer: "Open the application form for your service and upload PDF, JPG, or PNG files.",
    topic: "USING_CITIZENDESK",
    status: "DRAFT",
    citizendeskPath: "https://phishing.example.com",
  });
  assert.equal(badPath.ok, false);

  const badTopic = validateFaqInput({
    question: "Where do I upload documents?",
    answer: "Open the application form for your service.",
    topic: "UNKNOWN_TOPIC",
    status: "DRAFT",
  });
  assert.equal(badTopic.ok, false);

  assert.equal(faqTopicLabel("FEES_AND_PAYMENTS"), "Fees & payments");
  assert.equal(faqTopicLabel("OTHER", "Tax exemptions"), "Tax exemptions");
});

test("validateFaqInput supports Others topic and Others related service with manual text", () => {
  const valid = validateFaqInput({
    question: "How do I apply for a special exemption?",
    answer: "Submit your supporting letter at the regional office.",
    topic: "OTHER",
    customTopic: "Special exemptions",
    serviceSlug: "__OTHER__",
    customService: "Regional Exemption Desk",
    status: "DRAFT",
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.topic, "OTHER");
    assert.equal(valid.data.customTopic, "Special exemptions");
    assert.equal(valid.data.serviceSlug, null);
    assert.equal(valid.data.customService, "Regional Exemption Desk");
  }

  const missingTopic = validateFaqInput({
    question: "How do I apply for a special exemption?",
    answer: "Submit your supporting letter at the regional office.",
    topic: "OTHER",
    customTopic: " ",
    status: "DRAFT",
  });
  assert.equal(missingTopic.ok, false);

  const missingService = validateFaqInput({
    question: "How do I apply for a special exemption?",
    answer: "Submit your supporting letter at the regional office.",
    topic: "USING_CITIZENDESK",
    serviceSlug: "__OTHER__",
    customService: "",
    status: "DRAFT",
  });
  assert.equal(missingService.ok, false);
});

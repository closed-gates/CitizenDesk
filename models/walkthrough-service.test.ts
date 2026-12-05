import assert from "node:assert/strict";
import { test } from "node:test";
import { buildWalkthroughService, serviceSlug } from "./walkthrough-service.ts";

const details = {
  summary: "How to collect a birth certificate.",
  sourceUrl: "https://bdris.gov.bd",
  sourceLabel: "Birth and Death Registration",
};

test("a new walkthrough service gets a slug and a minimal application form", () => {
  assert.equal(serviceSlug("Birth certificate"), "birth-certificate");
  const built = buildWalkthroughService(
    { name: "Birth certificate", category: "identity", department: "Registrar General, Births and Deaths" },
    details,
    null,
    "2026-12-03",
  );
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.equal(built.data.slug, "birth-certificate");
  assert.equal(built.data.definition.sections[0].fields[0].key, "applicantName");
  assert.equal(built.data.definition.source.checkedOn, "2026-12-03");
});

test("an employee can add a service only in their own department", () => {
  const own = buildWalkthroughService(
    { name: "Trade licence", category: "business", department: "Dhaka North City Corporation" },
    details,
    "Dhaka North City Corporation",
    "2026-12-03",
  );
  assert.equal(own.ok, true);
  if (own.ok) assert.equal(own.data.department, "Dhaka North City Corporation");

  const other = buildWalkthroughService(
    { name: "Trade licence", category: "business", department: "Bangladesh Police" },
    details,
    "Dhaka North City Corporation",
    "2026-12-03",
  );
  assert.equal(other.ok, false);
});

test("a new service needs a usable name and a known category", () => {
  assert.equal(buildWalkthroughService({ name: "..." }, details, null, "2026-12-03").ok, false);
  const category = buildWalkthroughService(
    { name: "Water connection", category: "other", department: "Dhaka Electric Supply Company (DESCO)" },
    details,
    null,
    "2026-12-03",
  );
  assert.equal(category.ok, false);
  if (!category.ok) assert.match(category.error, /category/i);
});

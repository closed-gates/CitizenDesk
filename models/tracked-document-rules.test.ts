import assert from "node:assert/strict";
import { test } from "node:test";
import {
  documentKindForService,
  isOtherTrackedService,
  isTrackableServiceSlug,
  OTHER_TRACKED_SERVICE,
  reminderOffsetSummary,
  validateOtherServiceName,
} from "./tracked-document-rules.ts";

test("listed services map to Bangladesh reminder kinds", () => {
  assert.equal(documentKindForService("e-passport"), "PASSPORT");
  assert.equal(documentKindForService("trade-licence"), "TRADE_LICENCE");
  assert.equal(documentKindForService("driving-licence"), "DRIVING_LICENCE");
  assert.equal(documentKindForService("vehicle-registration"), "VEHICLE_FITNESS");
  assert.equal(isTrackableServiceSlug("birth-certificate"), false);
  assert.match(reminderOffsetSummary("PASSPORT"), /365/);
});

test("Others uses CUSTOM reminders and requires a typed name", () => {
  assert.equal(OTHER_TRACKED_SERVICE, "others");
  assert.equal(isOtherTrackedService("Others"), true);
  assert.equal(documentKindForService("others"), "CUSTOM");
  assert.equal(validateOtherServiceName(""), "Type the name of the service or document.");
  assert.equal(validateOtherServiceName("A"), "Use at least 2 characters for the service name.");
  assert.equal(validateOtherServiceName("  Fire safety  "), null);
});
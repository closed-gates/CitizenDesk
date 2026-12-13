import assert from "node:assert/strict";
import { test } from "node:test";
import {
  documentKindForService,
  isTrackableServiceSlug,
  reminderOffsetSummary,
} from "./tracked-document-rules.ts";

test("listed services map to Bangladesh reminder kinds", () => {
  assert.equal(documentKindForService("e-passport"), "PASSPORT");
  assert.equal(documentKindForService("trade-licence"), "TRADE_LICENCE");
  assert.equal(documentKindForService("driving-licence"), "DRIVING_LICENCE");
  assert.equal(documentKindForService("vehicle-registration"), "VEHICLE_FITNESS");
  assert.equal(isTrackableServiceSlug("birth-certificate"), false);
  assert.match(reminderOffsetSummary("PASSPORT"), /365/);
});
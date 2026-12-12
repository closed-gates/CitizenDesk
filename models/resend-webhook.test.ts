import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { verifyResendWebhookSignature } from "./resend-webhook-rules.ts";

describe("verifyResendWebhookSignature", () => {
  it("accepts a valid signature and rejects bad or stale ones", () => {
    const secret = "whsec_test";
    const body = '{"type":"email.delivered"}';
    const id = "msg_1";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", secret).update(`${id}.${timestamp}.${body}`).digest("base64");
    assert.equal(verifyResendWebhookSignature(body, { id, timestamp, signature }, secret), true);
    assert.equal(verifyResendWebhookSignature(body, { id, timestamp, signature: "nope" }, secret), false);
    assert.equal(verifyResendWebhookSignature(body, { id, timestamp, signature }, undefined), false);
    assert.equal(
      verifyResendWebhookSignature(body, { id, timestamp: String(Math.floor(Date.now() / 1000) - 10_000), signature }, secret),
      false,
    );
  });
});

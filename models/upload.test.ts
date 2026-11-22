import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_UPLOAD_BYTES, checkUpload, cleanFileName } from "./upload.ts";

const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

test("the type comes from the file's bytes", () => {
  assert.deepEqual(checkUpload(pdf), { ok: true, data: { contentType: "application/pdf", extension: "pdf" } });
  assert.equal(checkUpload(png).ok, true);
  assert.equal(checkUpload(new TextEncoder().encode("<html>not a pdf")).ok, false);
});

test("empty and oversized files are refused", () => {
  assert.equal(checkUpload(new Uint8Array()).ok, false);
  const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
  big.set(pdf);
  assert.equal(checkUpload(big).ok, false);
});

test("file names are made safe", () => {
  assert.equal(cleanFileName('../../etc/"passwd"\r\n.pdf'), ".._.._etc_passwd_.pdf");
  assert.equal(cleanFileName("জাতীয় পরিচয়পত্র.pdf"), "জাতীয় পরিচয়পত্র.pdf"); // Bangla names are kept
  assert.equal(cleanFileName(""), "document");
});

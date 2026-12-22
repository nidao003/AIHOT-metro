import assert from "node:assert/strict";
import { createCipheriv } from "node:crypto";
import { test } from "node:test";
import { decryptAesCbcZeroPad, toDate } from "@aihot/backend/sources/json-list";
import { unsupportedConfig } from "@aihot/backend/sources/config-keys";

test("json_list accepts an AES-CBC response wrapper", () => {
  assert.deepEqual(unsupportedConfig("json_list", { jsonDecrypt: { path: "data", key: "0123456789abcdef", iv: "abcdef0123456789" } }), []);
  assert.deepEqual(unsupportedConfig("json_list", { jsonDecrypt: { path: "data", key: "k", iv: "i", mode: "ecb" } }), ["jsonDecrypt.mode"]);
});

test("AES-CBC zero-padded portal payload decrypts", () => {
  const key = "0123456789abcdef";
  const iv = "abcdef0123456789";
  const cipher = createCipheriv("aes-128-cbc", Buffer.from(key), Buffer.from(iv));
  cipher.setAutoPadding(false);
  const plain = Buffer.from(JSON.stringify({ records: [{ fullhead: "地铁招标" }] }), "utf8");
  const padded = Buffer.concat([plain, Buffer.alloc((16 - plain.length % 16) % 16)]);
  const data = Buffer.concat([cipher.update(padded), cipher.final()]).toString("base64");
  assert.deepEqual(JSON.parse(decryptAesCbcZeroPad(data, key, iv)), { records: [{ fullhead: "地铁招标" }] });
});

test("toDate parses dmy dates with and without clock", () => {
  const timed = toDate("08/12/2026 17:50", "dmy", "+08:00");
  assert.equal(timed.publishedAt?.toISOString(), "2026-12-08T09:50:00.000Z");
  const day = toDate("14/12/2026", "dmy", "+08:00");
  assert.equal(day.publishedAt?.toISOString(), "2026-12-13T16:00:00.000Z");
  assert.equal(toDate("bad", "dmy", "+08:00").publishedAt, null);
});

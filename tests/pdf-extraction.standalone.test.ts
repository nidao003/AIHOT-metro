import assert from "node:assert/strict";
import { test } from "node:test";
import { isPdfResponse, pdfTextBody } from "../packages/backend/src/content/pdf.ts";

test("PDF responses are recognised by type or a downloaded .pdf address", () => {
  assert.equal(isPdfResponse("application/pdf", "https://example.org/release"), true);
  assert.equal(isPdfResponse("application/pdf; charset=utf-8", "https://example.org/release"), true);
  assert.equal(isPdfResponse("application/octet-stream", "https://example.org/release.pdf"), true);
  assert.equal(isPdfResponse("", "https://example.org/release.pdf?download=1"), true);
  assert.equal(isPdfResponse("application/octet-stream", "https://example.org/release"), false);
  assert.equal(isPdfResponse("text/html", "https://example.org/release.pdf"), false);
});

test("pdftotext text becomes escaped paragraphs and drops page breaks", () => {
  const body = "第一段 & <guide>\n第二行".padEnd(120, "。") + "\f" + "Second page ".padEnd(160, "x");
  const got = pdfTextBody(body)!;
  assert.ok(got);
  assert.match(got.html, /^<p>第一段 &amp; &lt;guide&gt;<br>第二行/);
  assert.match(got.html, /<p>Second page/);
  assert.doesNotMatch(got.html, /\f/);
  assert.match(got.text, /第一段 & <guide> 第二行/);
  assert.match(got.text, /Second page/);
});

test("empty or near-empty PDF text is no body at all", () => {
  assert.equal(pdfTextBody("   \f \n "), null);
  assert.equal(pdfTextBody("too short"), null);
});

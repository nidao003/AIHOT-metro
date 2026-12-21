// Parallel search results become listing candidates: the excerpt is the body (the page is not read
// again), the publish date keeps the provider's day precision, and one page returned twice is one entry.
import "./standalone.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { candidatesFromSearch } from "../packages/backend/src/sources/web-search.ts";

test("maps a search result to a dated candidate whose body is the excerpt", () => {
  const [c] = candidatesFromSearch([{
    url: "https://example.com/metro-ads",
    title: "  Metro  station ads  ",
    publish_date: "2026-11-20",
    excerpts: ["London Underground opens a new advertising format.", "Second paragraph."],
  }]);
  assert.equal(c!.url, "https://example.com/metro-ads");
  assert.equal(c!.title, "Metro station ads");
  assert.equal(c!.bodyStatus, "ok");
  assert.equal(c!.bodyText, "London Underground opens a new advertising format. Second paragraph.");
  assert.equal(c!.excerpt, "London Underground opens a new advertising format. Second paragraph.");
  assert.equal(c!.publishedAt?.toISOString(), "2026-11-19T16:00:00.000Z");
});

test("falls back to the first excerpt for a title, drops duplicates and non-http results", () => {
  const out = candidatesFromSearch([
    { url: "https://example.com/a", excerpts: ["First line of the excerpt.\nMore."] },
    { url: "https://example.com/a", title: "duplicate", excerpts: ["dup"] },
    { url: "ftp://example.com/b", title: "bad scheme" },
    { url: "https://example.com/c" },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.title, "First line of the excerpt. More.");
  assert.equal(out[0]!.publishedAt, null);
});

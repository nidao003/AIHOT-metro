// Parallel search results become listing candidates: the excerpt is the body (the page is not read
// again), the publish date keeps the provider's day precision, and one page returned twice is one entry.
import "./standalone.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSupportedConfig } from "../packages/backend/src/sources/config-keys.ts";
import { afterDateForRecentDays, buildSourcePolicy, candidatesFromSearch } from "../packages/backend/src/sources/web-search.ts";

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

test("drops X profile shells, falls back when title is a bare URL, and keeps status/trending/article posts", () => {
  const out = candidatesFromSearch([
    { url: "https://x.com/TfL", title: "TfL (@TfL) / X", publish_date: "2026-12-20", excerpts: ["Official TfL account"] },
    { url: "https://twitter.com/MTA", title: "MTA (@MTA) / X", publish_date: "2026-12-20", excerpts: ["Official MTA account"] },
    {
      url: "https://x.com/ianvisits/status/2133925625270280390",
      title: "https://x.com/ianvisits/status/2133925625270280390",
      publish_date: "2026-12-18",
      excerpts: ["Elizabeth line frequency increase approved for peak hours."],
    },
    {
      url: "https://x.com/i/trending/2133801141964337297",
      title: "Tokyo subway Line 6.5 proposal trending",
      publish_date: "2026-12-18",
      excerpts: ["Discussion around new Tokyo subway corridor."],
    },
    {
      url: "https://x.com/metro_author/article/2133801141964337299",
      title: "https://x.com/metro_author/article/2133801141964337299",
      publish_date: "2026-12-19",
      excerpts: ["Deep dive into global metro fare capping."],
    },
    {
      url: "https://x.com/empty_post/status/2133801141964337298",
      title: "https://x.com/empty_post/status/2133801141964337298",
      publish_date: "2026-12-19",
    },
  ]);
  assert.equal(out.length, 3);
  assert.equal(out[0]!.title, "Elizabeth line frequency increase approved for peak hours.");
  assert.equal(out[1]!.title, "Tokyo subway Line 6.5 proposal trending");
  assert.equal(out[2]!.title, "Deep dive into global metro fare capping.");
});

test("requireDate drops undated index pages while keeping dated articles", () => {
  const out = candidatesFromSearch([
    { url: "https://www.bart.gov/news/articles", title: "News Articles | BART", excerpts: ["Listing page"] },
    { url: "https://www.mta.info/press-release/signals-2026", title: "MTA Awards Signal Contract", publish_date: "2026-12-16", excerpts: ["Signals upgraded."] },
  ], { requireDate: true });
  assert.equal(out.length, 1);
  assert.equal(out[0]!.url, "https://www.mta.info/press-release/signals-2026");
});

test("builds Parallel source_policy from includeDomains, excludeDomains, and recentDays", () => {
  const now = new Date("2026-12-22T04:00:00.000Z");
  assert.equal(afterDateForRecentDays(7, now), "2026-12-15");
  assert.equal(afterDateForRecentDays(0, now), undefined);
  assert.equal(afterDateForRecentDays(1.5, now), undefined);
  assert.equal(buildSourcePolicy({}, now), undefined);
  assert.deepEqual(buildSourcePolicy({
    includeDomains: [" x.com ", "mta.info"],
    excludeDomains: ["reddit.com"],
    recentDays: 14,
  }, now), {
    include_domains: ["x.com", "mta.info"],
    exclude_domains: ["reddit.com"],
    after_date: "2026-12-08",
  });
});

test("web_search config validation accepts new policy keys and rejects invalid types", () => {
  assert.doesNotThrow(() => assertSupportedConfig("web_search", {
    queries: ["metro news"],
    includeDomains: ["x.com"],
    excludeDomains: ["spam.example"],
    recentDays: 7,
    requireDate: true,
  }));
  assert.throws(() => assertSupportedConfig("web_search", { queries: ["metro"], includeDomains: [] }));
  assert.throws(() => assertSupportedConfig("web_search", { queries: ["metro"], excludeDomains: [123] }));
  assert.throws(() => assertSupportedConfig("web_search", { queries: ["metro"], recentDays: 0 }));
  assert.throws(() => assertSupportedConfig("web_search", { queries: ["metro"], recentDays: 3651 }));
  assert.throws(() => assertSupportedConfig("web_search", { queries: ["metro"], requireDate: "yes" }));
});

test("cleans Markdown links and duplicated X headers when falling back to excerpt titles", () => {
  const out = candidatesFromSearch([
    {
      url: "https://x.com/JRE_F_Tokaido/status/2134761123954209078",
      title: "https://x.com/JRE_F_Tokaido/status/2134761123954209078",
      publish_date: "2026-12-20",
      excerpts: ["[JR東日本【東海道方面】運行情報 (公式)](https://x.com/JRE_F_Tokaido) [@JRE_F_Tokaido](https://x.com/JRE_F_Tokaido) Show translation 12月21日6時19分 配信 相模線：『運転再開』 [#相模線](https://x.com/hashtag/sagami)"],
    },
    {
      url: "https://x.com/NYCCouncil/status/2135051034770702554",
      title: "https://x.com/NYCCouncil/status/2135051034770702554",
      publish_date: "2026-12-21",
      excerpts: ["[@NYCCouncil](https://x.com/NYCCouncil) [New York City Council](https://x.com/NYCCouncil) [@NYCCouncil](https://x.com/NYCCouncil) Felony assaults in the subway have nearly doubled since 2019."],
    },
    {
      url: "https://x.com/ianvisits/status/2133925625270280390",
      title: "https://x.com/ianvisits/status/2133925625270280390",
      publish_date: "2026-12-18",
      excerpts: ["[ianVisits](https://x.com/ianvisits) [@ianvisits](https://x.com/ianvisits) No new Piccadilly line trains for Christmas as launch slips into 2027."],
    },
  ]);
  assert.equal(out.length, 3);
  assert.equal(out[0]!.title, "JR東日本【東海道方面】運行情報 (公式): 12月21日6時19分 配信 相模線：『運転再開』 #相模線");
  assert.equal(out[1]!.title, "New York City Council: Felony assaults in the subway have nearly doubled since 2019.");
  assert.equal(out[2]!.title, "ianVisits: No new Piccadilly line trains for Christmas as launch slips into 2027.");
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ANNUAL_DEFAULT_REGION,
  ANNUAL_OPEN_MONTH,
  ANNUAL_REPORT_REGION_FILTERS,
  ANNUAL_START_YEAR,
  ANNUAL_TRACKS,
  MACRO_REGION_META,
  annualAsOfDate,
  annualOpenAt,
  annualRegionFilterLabel,
  annualWindow,
  classifyMacroRegion,
  isAnnualFinalized,
  isAnnualOpened,
  isAnnualRegionFilter,
  isAnnualSlug,
  isAnnualYear,
} from "@aihot/contracts/annual";
import { matchesAnnualRegionFilter } from "@aihot/backend/publication/annual";
import { dueAnnualTargetYears } from "@aihot/backend/reports/annual";
import { originCacheKey, pageCacheKey, shouldEvictPath } from "@aihot/contracts/http-cache";
import { hasRegisteredPage } from "@aihot/contracts/reader-pages";
import { isRegionScopedPath } from "@aihot/contracts/regions";
import { migrationPlan } from "../scripts/migration-safety.ts";

test("classifyMacroRegion isolates HK MTR from Mainland MTR joint ventures", () => {
  // Hong Kong (HK)
  assert.equal(classifyMacroRegion("json-hk-mtr-hkex"), "hk");
  assert.equal(classifyMacroRegion("web-hk-mtr-press-releases"), "hk");
  assert.equal(classifyMacroRegion("web-mtr-media-reports"), "hk");
  assert.equal(classifyMacroRegion("rss-hk-newsgov-infrastructure"), "hk");
  assert.equal(classifyMacroRegion("rss-hk-rthk-metro"), "hk");

  // Mainland MTR joint ventures MUST remain mainland!
  assert.equal(classifyMacroRegion("web-mtr-bj-bids"), "mainland");
  assert.equal(classifyMacroRegion("web-mtr-bj-news"), "mainland");
  assert.equal(classifyMacroRegion("web-mtr-bj-business"), "mainland");
  assert.equal(classifyMacroRegion("web-mtrhz-bids"), "mainland");
  assert.equal(classifyMacroRegion("web-mtrhz-business"), "mainland");
  assert.equal(classifyMacroRegion("web-mtrsz-news"), "mainland");
  assert.equal(classifyMacroRegion("web-mtrsz-ads"), "mainland");
  assert.equal(classifyMacroRegion("mc-wb-2286367212"), "mainland");
  assert.equal(classifyMacroRegion("web-gzmtr-news"), "mainland");
  assert.equal(classifyMacroRegion("web-camet-news"), "mainland");

  // Taiwan & Macao
  assert.equal(classifyMacroRegion("web-tw-taipei-metro-news"), "tw_mo");
  assert.equal(classifyMacroRegion("web-tw-krtc-news"), "tw_mo");
  assert.equal(classifyMacroRegion("rss-tw-motc-news"), "tw_mo");

  // Japan & APAC overseas
  assert.equal(classifyMacroRegion("rss-jp-tokyometro-prtimes"), "jp_apac");
  assert.equal(classifyMacroRegion("web-jp-metro-ad-news"), "jp_apac");
  assert.equal(classifyMacroRegion("web-sg-lta-news"), "jp_apac");
  assert.equal(classifyMacroRegion("web-au-sydney-metro-news"), "jp_apac");
  assert.equal(classifyMacroRegion("web-tetsudo-news"), "jp_apac");
  assert.equal(classifyMacroRegion("x-tokyo-metro"), "jp_apac");
  assert.equal(classifyMacroRegion("x-jreast"), "jp_apac");

  // Europe & North America / other overseas
  assert.equal(classifyMacroRegion("rss-uk-ianvisits-transit"), "eu_na");
  assert.equal(classifyMacroRegion("rss-us-gothamist-mta"), "eu_na");
  assert.equal(classifyMacroRegion("rss-eu-paris-mediatransports"), "eu_na");
  assert.equal(classifyMacroRegion("rss-ca-toronto-stevemunro"), "eu_na");
  assert.equal(classifyMacroRegion("search-metro-intl"), "eu_na");
  assert.equal(classifyMacroRegion("x-alstom"), "eu_na");
});

test("annual report regions default to China and expose explicit continental scopes", () => {
  assert.equal(ANNUAL_DEFAULT_REGION, "cn");
  assert.deepEqual([...ANNUAL_REPORT_REGION_FILTERS], ["cn", "mainland", "hk_tw_mo", "jp_apac", "europe", "americas", "other", "all"]);
  for (const region of ANNUAL_REPORT_REGION_FILTERS) assert.equal(isAnnualRegionFilter(region), true);
  assert.equal(annualRegionFilterLabel("cn"), "中国（含港澳台）");
  assert.equal(annualRegionFilterLabel("hk_tw_mo"), "港澳台");
  assert.equal(annualRegionFilterLabel("europe"), "欧洲");
  assert.equal(annualRegionFilterLabel("americas"), "美洲");
});

test("annualWindow and finalization respect Beijing calendar year boundaries", () => {
  assert.equal(ANNUAL_START_YEAR, 2026);
  const w2026 = annualWindow(2026);
  assert.equal(w2026.startIso, "2026-01-01T00:00:00+08:00");
  assert.equal(w2026.endIso, "2027-01-01T00:00:00+08:00");
  assert.equal(w2026.windowLabel, "2026-01-01 至 2026-12-31");

  // 2026-12-31 23:59:59+08:00 -> still live
  const beforeEnd = new Date("2026-12-31T15:59:59.000Z");
  assert.equal(isAnnualFinalized(2026, beforeEnd), false);
  assert.equal(annualAsOfDate(2026, beforeEnd), "2026-12-31");

  // 2027-01-01 00:00:00+08:00 -> finalized!
  const atEnd = new Date("2026-12-31T16:00:00.000Z");
  assert.equal(isAnnualFinalized(2026, atEnd), true);
  assert.equal(annualAsOfDate(2026, atEnd), "2026-12-31");
  assert.equal(isAnnualFinalized(2027, atEnd), false);
  assert.equal(annualAsOfDate(2027, atEnd), "2027-01-01");

  assert.equal(isAnnualYear("2025"), false);
  assert.equal(isAnnualYear("2026"), true);
  assert.equal(isAnnualYear(2027), true);
  assert.equal(isAnnualSlug("overview"), true);
  assert.equal(isAnnualSlug("official"), false);
  assert.equal(isAnnualSlug("business"), true);
  assert.equal(isAnnualSlug("commercial"), true);
  assert.equal(isAnnualSlug("unknown"), false);
});

test("annual observations open on Dec 1 Beijing time and target due years automatically", () => {
  assert.equal(ANNUAL_OPEN_MONTH, 12);
  assert.equal(annualOpenAt(2027).toISOString(), "2027-11-30T16:00:00.000Z");

  // Years prior to ANNUAL_START_YEAR never open
  assert.equal(isAnnualOpened(2025, new Date("2026-12-28T00:00:00.000Z")), false);

  // 2026-11-30 23:59:59+08:00 -> 2026 closed
  const beforeOpen2026 = new Date("2026-11-30T15:59:59.000Z");
  assert.equal(isAnnualOpened(2026, beforeOpen2026), false);
  assert.deepEqual(dueAnnualTargetYears(beforeOpen2026), []);

  // 2026-12-01 00:00:00+08:00 -> 2026 opens (live)
  const atOpen2026 = new Date("2026-11-30T16:00:00.000Z");
  assert.equal(isAnnualOpened(2026, atOpen2026), true);
  assert.equal(isAnnualFinalized(2026, atOpen2026), false);
  assert.deepEqual(dueAnnualTargetYears(atOpen2026), [2026]);

  // 2026-12-28 -> 2026 open & live, 2027 closed
  const dec28 = new Date("2026-12-28T06:00:00.000Z");
  assert.equal(isAnnualOpened(2026, dec28), true);
  assert.equal(isAnnualOpened(2027, dec28), false);
  assert.deepEqual(dueAnnualTargetYears(dec28), [2026]);

  // 2027-01-01 00:00:00+08:00 -> 2026 open & finalized, 2027 closed
  const jan1_2027 = new Date("2026-12-31T16:00:00.000Z");
  assert.equal(isAnnualOpened(2026, jan1_2027), true);
  assert.equal(isAnnualFinalized(2026, jan1_2027), true);
  assert.equal(isAnnualOpened(2027, jan1_2027), false);
  assert.deepEqual(dueAnnualTargetYears(jan1_2027), [2026]);

  // 2027-11-30 23:59:59+08:00 -> 2027 still closed
  const beforeOpen2027 = new Date("2027-11-30T15:59:59.000Z");
  assert.equal(isAnnualOpened(2027, beforeOpen2027), false);
  assert.deepEqual(dueAnnualTargetYears(beforeOpen2027), [2026]);

  // 2027-12-01 00:00:00+08:00 -> 2027 opens (live), 2026 remains open (finalized)
  const atOpen2027 = new Date("2027-11-30T16:00:00.000Z");
  assert.equal(isAnnualOpened(2027, atOpen2027), true);
  assert.equal(isAnnualFinalized(2027, atOpen2027), false);
  assert.equal(isAnnualOpened(2026, atOpen2027), true);
  assert.equal(isAnnualFinalized(2026, atOpen2027), true);
  assert.deepEqual(dueAnnualTargetYears(atOpen2027), [2027, 2026]);
});

test("annual contracts contain zero 官方 wording (objective third-party positioning)", () => {
  for (const track of Object.values(ANNUAL_TRACKS)) {
    assert.equal(/官方/.test(track.shortName), false, `shortName contains 官方: ${track.shortName}`);
    assert.equal(/官方/.test(track.tagline), false, `tagline contains 官方: ${track.tagline}`);
    assert.equal(/官方/.test(track.scopeNote), false, `scopeNote contains 官方: ${track.scopeNote}`);
    assert.equal(/官方/.test(track.nameForYear(2026)), false, `nameForYear contains 官方: ${track.nameForYear(2026)}`);
  }
  for (const meta of Object.values(MACRO_REGION_META)) {
    assert.equal(/官方/.test(meta.label), false, `region label contains 官方: ${meta.label}`);
    assert.equal(/官方/.test(meta.subtitle), false, `region subtitle contains 官方: ${meta.subtitle}`);
  }
});

test("annual routes are registered, unfiltered by global region switcher, and cache-safe", () => {
  assert.equal(hasRegisteredPage("/annual"), true);
  assert.equal(hasRegisteredPage("/annual/2026/overview"), true);
  assert.equal(hasRegisteredPage("/annual/2027/business"), true);
  assert.equal(hasRegisteredPage("/annual/2026/commercial"), true);

  // Global bottom-left region switcher must NOT apply to /annual
  assert.equal(isRegionScopedPath("/annual"), false);
  assert.equal(isRegionScopedPath("/annual/2026/overview"), false);
  assert.equal(isRegionScopedPath("/daily"), false);

  // Cache keys ignore tracking params and preserve annual items filter params
  assert.equal(pageCacheKey("/annual", "?utm_source=foo&region=overseas"), "/annual");
  assert.equal(pageCacheKey("/annual/2026/overview", "?spm=123"), "/annual/2026/overview");
  assert.equal(pageCacheKey("/annual/2026/overview", "?region=europe&utm_source=foo"), "/annual/2026/overview?region=europe");
  assert.equal(originCacheKey("/api/site/annual", "?foo=bar"), "/api/site/annual");
  assert.equal(originCacheKey("/api/site/annual/latest", "?foo=bar"), "/api/site/annual/latest");
  assert.equal(originCacheKey("/api/site/annual/2026/business", "?foo=bar"), "/api/site/annual/2026/business");
  assert.equal(originCacheKey("/api/site/annual/2026/business", "?region=americas&foo=bar"), "/api/site/annual/2026/business?region=americas");
  assert.equal(
    originCacheKey("/api/site/annual/2026/business/items", "?page=2&region=hk&junk=1"),
    "/api/site/annual/2026/business/items?page=2&region=hk",
  );

  // Cache invalidation evicts annual routes on both `lists` and `reports`
  assert.equal(shouldEvictPath("/annual", "lists"), true);
  assert.equal(shouldEvictPath("/annual/2026/overview", "lists"), true);
  assert.equal(shouldEvictPath("/annual", "reports"), true);
  assert.equal(shouldEvictPath("/api/site/annual/2026/overview", "reports"), true);
  assert.equal(shouldEvictPath("/api/site/annual/2026/business/items", "lists"), true);
});

test("online migrations 0309-0311 pass migration-safety rules", () => {
  assert.deepEqual(
    migrationPlan(readFileSync("database/migrations/0309_annual_observations_add_region.sql", "utf8")),
    { kind: "transaction" },
  );
  assert.deepEqual(
    migrationPlan(readFileSync("database/migrations/0310_annual_observations_drop_year_slug_key.sql", "utf8")),
    { kind: "transaction" },
  );
  assert.deepEqual(
    migrationPlan(readFileSync("database/migrations/0311_annual_observations_year_slug_region_idx.sql", "utf8")),
    { kind: "index", index: "annual_observations_year_slug_region_key", table: "annual_observations" },
  );
});

test("matchesAnnualRegionFilter preserves SQL semantics across all region filters", () => {
  const mainland = { source_id: "web-gzmtr-news", title: "广州地铁新闻", original_title: null, tags: [] };
  const mainlandMtr = { source_id: "web-mtr-bj-news", title: "京港地铁新闻", original_title: null, tags: [] };
  const hk = { source_id: "web-hk-mtr-press-releases", title: "港铁新闻", original_title: null, tags: [] };
  const tw = { source_id: "web-tw-taipei-metro-news", title: "台北捷运", original_title: null, tags: [] };
  const jp = { source_id: "rss-jp-tokyometro-prtimes", title: "Tokyo Metro", original_title: null, tags: [] };
  const euDedicated = { source_id: "rss-uk-ianvisits-transit", title: "London Tube", original_title: null, tags: [] };
  const naDedicated = { source_id: "rss-us-gothamist-mta", title: "NYC subway", original_title: null, tags: [] };
  const globalParis = { source_id: "search-metro-intl", title: "Paris Metro RATP update", original_title: null, tags: [] };
  const globalMixed = { source_id: "search-metro-intl", title: "Tokyo Metro and London Tube", original_title: null, tags: [] };
  const globalOther = { source_id: "search-metro-intl", title: "Global metro rail financing review", original_title: null, tags: [] };

  assert.equal(matchesAnnualRegionFilter(mainland, "all"), true);
  assert.equal(matchesAnnualRegionFilter(mainland, "cn"), true);
  assert.equal(matchesAnnualRegionFilter(mainland, "mainland"), true);
  assert.equal(matchesAnnualRegionFilter(mainland, "overseas"), false);
  assert.equal(matchesAnnualRegionFilter(mainlandMtr, "mainland"), true);
  assert.equal(matchesAnnualRegionFilter(mainlandMtr, "hk"), false);

  assert.equal(matchesAnnualRegionFilter(hk, "cn"), true);
  assert.equal(matchesAnnualRegionFilter(hk, "hk"), true);
  assert.equal(matchesAnnualRegionFilter(hk, "hk_tw_mo"), true);
  assert.equal(matchesAnnualRegionFilter(hk, "mainland"), false);
  assert.equal(matchesAnnualRegionFilter(tw, "tw_mo"), true);
  assert.equal(matchesAnnualRegionFilter(tw, "hk_tw_mo"), true);
  assert.equal(matchesAnnualRegionFilter(tw, "cn"), true);

  assert.equal(matchesAnnualRegionFilter(jp, "overseas"), true);
  assert.equal(matchesAnnualRegionFilter(jp, "jp_apac"), true);
  assert.equal(matchesAnnualRegionFilter(jp, "europe"), false);
  assert.equal(matchesAnnualRegionFilter(euDedicated, "europe"), true);
  assert.equal(matchesAnnualRegionFilter(euDedicated, "americas"), false);
  assert.equal(matchesAnnualRegionFilter(euDedicated, "other"), false);
  assert.equal(matchesAnnualRegionFilter(naDedicated, "americas"), true);
  assert.equal(matchesAnnualRegionFilter(naDedicated, "europe"), false);
  assert.equal(matchesAnnualRegionFilter(globalParis, "europe"), true);
  assert.equal(matchesAnnualRegionFilter(globalParis, "other"), false);
  assert.equal(matchesAnnualRegionFilter(globalMixed, "europe"), false);
  assert.equal(matchesAnnualRegionFilter(globalMixed, "other"), true);
  assert.equal(matchesAnnualRegionFilter(globalOther, "other"), true);
});

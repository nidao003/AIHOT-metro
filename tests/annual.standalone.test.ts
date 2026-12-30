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
  annualItemBelongsToTrack,
  isRoutineAnnualProcurement,
  classifyMacroRegion,
  isAnnualFinalized,
  isAnnualOpened,
  isAnnualRegionFilter,
  isAnnualSlug,
  isAnnualYear,
} from "@aihot/contracts/annual";
import { matchesAnnualRegionFilter } from "@aihot/backend/publication/annual";
import { itemCities } from "@aihot/backend/publication/annual-industry";
import { classifyAnnualEventRegion, eventRegionFilterKey } from "@aihot/contracts/event-region";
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
  assert.equal(classifyMacroRegion("web-tokyu-news"), "jp_apac");
  assert.equal(classifyMacroRegion("web-jr-cross-retail"), "jp_apac");
  assert.equal(classifyMacroRegion("web-jeki-info"), "jp_apac");

  // Europe & North America / other overseas
  assert.equal(classifyMacroRegion("rss-uk-ianvisits-transit"), "eu_na");
  assert.equal(classifyMacroRegion("rss-us-gothamist-mta"), "eu_na");
  assert.equal(classifyMacroRegion("rss-eu-paris-mediatransports"), "eu_na");
  assert.equal(classifyMacroRegion("rss-ca-toronto-stevemunro"), "eu_na");
  assert.equal(classifyMacroRegion("search-metro-intl"), "eu_na");
  assert.equal(classifyMacroRegion("x-alstom"), "eu_na");
});

test("annual report regions follow the 7-item standard with mainland default", () => {
  assert.equal(ANNUAL_DEFAULT_REGION, "all");
  assert.deepEqual([...ANNUAL_REPORT_REGION_FILTERS], ["all", "mainland", "hk_tw_mo", "jp_apac", "europe", "americas", "other"]);
  for (const region of ANNUAL_REPORT_REGION_FILTERS) assert.equal(isAnnualRegionFilter(region), true);
  assert.equal(annualRegionFilterLabel("all"), "全部区域");
  assert.equal(annualRegionFilterLabel("mainland"), "中国内地");
  assert.equal(annualRegionFilterLabel("hk_tw_mo"), "中国港澳台地区");
  assert.equal(annualRegionFilterLabel("jp_apac"), "日本及其他亚太地区");
  assert.equal(annualRegionFilterLabel("europe"), "欧洲");
  assert.equal(annualRegionFilterLabel("americas"), "美洲");
  assert.equal(annualRegionFilterLabel("other"), "其他国家和地区");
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
  assert.equal(matchesAnnualRegionFilter(globalMixed, "other"), false);
  // 全球综合源的无具体地点稿件不再进入「其他国家和地区」，只计入全部区域
  assert.equal(matchesAnnualRegionFilter(globalOther, "other"), false);
  assert.equal(matchesAnnualRegionFilter(globalOther, "overseas"), false);
  assert.equal(matchesAnnualRegionFilter(globalOther, "all"), true);
});

test("child regions are mutually exclusive; cross-region global items only appear in 全部区域 and HK/TW/MO never leak overseas", () => {
  const sample = [
    { source_id: "web-gzmtr-news", title: "广州地铁新开商铺", original_title: null, tags: [] },
    { source_id: "web-mtr-bj-news", title: "京港地铁媒体经营", original_title: null, tags: [] },
    { source_id: "web-hk-mtr-press-releases", title: "港铁年报", original_title: null, tags: [] },
    { source_id: "web-tw-taipei-metro-news", title: "台北捷运商业", original_title: null, tags: [] },
    { source_id: "rss-hk-rthk-metro", title: "香港新闻", original_title: null, tags: [] },
    { source_id: "rss-jp-tokyometro-prtimes", title: "Tokyo Metro", original_title: null, tags: [] },
    { source_id: "web-jr-cross-retail", title: "JR东日本车站商业", original_title: null, tags: [] },
    { source_id: "rss-uk-ianvisits-transit", title: "London Tube", original_title: null, tags: [] },
    { source_id: "rss-us-gothamist-mta", title: "NYC subway", original_title: null, tags: [] },
    { source_id: "search-metro-intl", title: "Paris Metro RATP update", original_title: null, tags: [] },
    { source_id: "search-metro-intl", title: "Global metro financing review", original_title: null, tags: [] },
  ];
  const childKeys = ["mainland", "hk_tw_mo", "jp_apac", "europe", "americas", "other"] as const;
  for (const item of sample) {
    const hits = childKeys.filter((k) => matchesAnnualRegionFilter(item, k));
    assert.ok(hits.length <= 1, `child region must be mutually exclusive for ${item.title}, got ${hits.join(",")}`);
    if (hits.length === 0) {
      assert.equal(classifyAnnualEventRegion({ sourceId: item.source_id, title: item.title }), "global");
      assert.equal(matchesAnnualRegionFilter(item, "all"), true);
    }
  }
  // HK / TW / MO items never match overseas continental buckets or Europe/Americas/Other
  for (const item of sample.filter((s) => s.source_id.startsWith("web-hk") || s.source_id.startsWith("rss-hk") || s.source_id.startsWith("web-tw"))) {
    for (const k of ["jp_apac", "europe", "americas", "other", "overseas"] as const) {
      assert.equal(matchesAnnualRegionFilter(item, k), false, `${item.title} must not be in ${k}`);
    }
    assert.equal(matchesAnnualRegionFilter(item, "hk_tw_mo"), true);
  }
});

test("annual regions follow place of event, not publisher location (other bucket excludes Beijing/MTR Chengdu)", () => {
  const cases: Array<{
    source_id: string; title: string; want: string; never?: string[];
  }> = [
    {
      source_id: "search-metro-intl",
      title: "北京地铁22号线开通运营，成为首条连接北京与河北的跨省地铁线",
      want: "mainland",
      never: ["other", "overseas", "hk_tw_mo", "europe", "americas", "jp_apac"],
    },
    {
      source_id: "web-ooh-jcdecaux-press",
      title: "港铁将车站二次开发模式引入内地，成都首批商铺租金涨逾三倍",
      want: "mainland",
      never: ["hk_tw_mo", "other"],
    },
    {
      source_id: "search-metro-intl",
      title: "港铁在成都完成44间商铺二次开发",
      want: "mainland",
      never: ["hk_tw_mo", "other"],
    },
    {
      source_id: "rss-ooh-oohtoday",
      title: "港铁公司公布2025年度经审核业绩",
      want: "hk_tw_mo",
      never: ["mainland", "other"],
    },
    {
      // 国内信源报道香港本地事件，也应归中国港澳台地区而非中国内地
      source_id: "web-camet-news",
      title: "香港地铁东铁线车站广告灯箱完成更新",
      want: "hk_tw_mo",
      never: ["mainland", "other"],
    },
    {
      source_id: "search-intl-station-retail",
      title: "台中捷运车站商铺招租结果出炉",
      want: "hk_tw_mo",
      never: ["other", "overseas", "mainland"],
    },
    {
      source_id: "search-intl-station-retail",
      title: "桃园捷运与澳门轻轨商业合作动态",
      want: "hk_tw_mo",
      never: ["other", "overseas"],
    },
    {
      source_id: "search-metro-intl",
      title: "圣地亚哥地铁拟借7号线新增30块土地开发商业项目",
      want: "americas",
      never: ["other", "mainland"],
    },
    {
      source_id: "web-ooh-jcdecaux-press",
      title: "德高集团续约墨尔本雅拉电车广告网络，合同期最长14年",
      want: "jp_apac",
      never: ["other"],
    },
    {
      source_id: "x-alstom",
      title: "阿尔斯通获贝尔格莱德首条全自动地铁9.15亿欧元总承包合同",
      want: "europe",
      never: ["other"],
    },
    {
      source_id: "search-metro-intl",
      title: "迪拜地铁与阿联酋航空广告媒体合作落地",
      want: "other",
    },
    {
      source_id: "web-ooh-jcdecaux-press",
      title: "德高集团推出全球程序化数字户外媒体解决方案",
      want: "global",
      never: ["other", "mainland", "hk_tw_mo", "jp_apac", "europe", "americas", "overseas"],
    },
    {
      source_id: "web-camet-news",
      title: "中国地铁企业海外订单持续增长",
      want: "global",
      never: ["other"],
    },
  ];
  for (const c of cases) {
    const row = { source_id: c.source_id, title: c.title, original_title: null, tags: [] };
    assert.equal(eventRegionFilterKey(classifyAnnualEventRegion({ sourceId: c.source_id, title: c.title, tags: [] })), c.want, `region key mismatch: ${c.title}`);
    assert.equal(matchesAnnualRegionFilter(row, "all"), true);
    if (c.want !== "global") {
      assert.equal(matchesAnnualRegionFilter(row, c.want as "mainland"), true, `should match ${c.want}: ${c.title}`);
    }
    for (const k of c.never ?? []) {
      assert.equal(matchesAnnualRegionFilter(row, k as "mainland"), false, `must NOT match ${k}: ${c.title}`);
    }
  }
});

test("itemCities never tags 港铁母公司 as 香港 city when project is in a mainland city", () => {
  const base = {
    id: "x", originalTitle: null, summary: null, reason: null, sourceId: "search-metro-intl", sourceName: "海外地铁资讯",
    url: "https://example.com", category: "station-retail", tags: [], score: 60, selected: true, firstParty: false,
    publishedAt: "2026-10-26T00:00:00.000Z", macroRegion: "mainland" as const,
  };
  const chengdu = itemCities({ ...base, title: "港铁将车站二次开发模式引入内地，成都首批商铺租金涨逾三倍", entityIds: ["mtr"], eventRegion: "mainland" });
  assert.deepEqual(chengdu.cities, ["成都"]);
  assert.equal(chengdu.cities.includes("香港"), false);

  const hkCorporate = itemCities({ ...base, title: "港铁公司公布2025年度经审核业绩", entityIds: ["mtr"], eventRegion: "hk_tw_mo" });
  assert.deepEqual(hkCorporate.cities, ["香港"]);
});

test("isRoutineAnnualProcurement excludes uncertain tenders & hardware but keeps settled commercial events", () => {
  const excluded = [
    "广州地铁票卡采购比选失败后二次比选并再澄清",
    "某地铁集团票卡采购项目公开比选公告",
    "杭州地铁车站LED广告屏设备项目招标",
    "某地铁电客车采购项目中标候选人公示",
    "某地铁信号系统改造工程中标结果公告",
    "某站商铺招租项目流标公告",
    "某工程监理服务采购项目成交结果公示",
    "某地铁LED显示屏采购及安装合同签订",
  ];
  for (const t of excluded) assert.equal(isRoutineAnnualProcurement(t), true, `should exclude: ${t}`);

  const kept = [
    "港铁公司公布2025年度经审核业绩",
    "上海地铁调整票价：21年来首次",
    "南京新街口地铁商业空间整租项目正式签约落地",
    "蚂蚁保在北京地铁三站投放灯箱广告",
    "深圳地铁广告经营权项目公开招标公告",
    "苏州地铁某站商铺公开招租",
  ];
  for (const t of kept) assert.equal(isRoutineAnnualProcurement(t), false, `should keep: ${t}`);

  // annualItemBelongsToTrack respects procurement exclusion across all slugs
  assert.equal(annualItemBelongsToTrack("overview", { title: excluded[0]!, originalTitle: null, summary: "", category: "industry", tags: [] }), false);
});

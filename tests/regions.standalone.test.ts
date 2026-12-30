import assert from "node:assert/strict";
import test from "node:test";
import {
  isOverseasSourceId,
  isRegionKey,
  isRegionScopedPath,
  matchesRegion,
  OVERSEAS_CITIES,
  regionLabel,
} from "@aihot/contracts/regions";
import { originCacheKey, pageCacheKey } from "@aihot/contracts/http-cache";

test("OVERSEAS_CITIES has 46 unique cities across APAC, NA and EU", () => {
  assert.equal(OVERSEAS_CITIES.length, 46);
  const slugs = new Set(OVERSEAS_CITIES.map((c) => c.slug));
  assert.equal(slugs.size, 46);
  assert.equal(OVERSEAS_CITIES.filter((c) => c.continent === "apac").length, 8);
  assert.equal(OVERSEAS_CITIES.filter((c) => c.continent === "na").length, 18);
  assert.equal(OVERSEAS_CITIES.filter((c) => c.continent === "eu").length, 20);
  for (const city of OVERSEAS_CITIES) {
    assert.ok(city.sourceIds.length > 0 || city.tags?.length || city.titlePattern, `${city.slug} needs a source or content mapping`);
    for (const id of city.sourceIds) {
      assert.equal(isOverseasSourceId(id), true, `${city.slug} sourceId "${id}" must classify as overseas`);
    }
  }
});

test("isOverseasSourceId keeps Mainland, HK, MO, TW and web-camet-news in cn", () => {
  const cnSources = [
    "web-camet-news",
    "json-hk-mtr-hkex",
    "rss-hk-newsgov-infrastructure",
    "rss-hk-rthk-metro",
    "web-hk-mtr-press-releases",
    "rss-tw-motc-news",
    "web-tw-krtc-news",
    "web-tw-taipei-metro-news",
    "web-tw-tra-news",
    "web-tw-tymetro-news",
    "rss-shanghai-metro",
    "web-fzmetro-bids",
    "mp-shenzhen-metro",
  ];
  for (const id of cnSources) {
    assert.equal(isOverseasSourceId(id), false, `${id} must stay in cn`);
  }

  const overseasSources = [
    "rss-jp-tokyometro-prtimes",
    "web-tetsudo-news",
    "rss-jp-osaka-metro-news",
    "web-sg-lta-news",
    "web-au-sydney-metro-news",
    "rss-in-metrorailguy",
    "rss-us-gothamist-mta",
    "rss-ca-toronto-stevemunro",
    "rss-uk-ianvisits-transit",
    "rss-gb-railway-news",
    "web-eu-paris-sgp",
    "rss-fr-ville-rail-transports",
    "rss-de-berlin-rbb-transit",
    "rss-es-madrid-espormadrid",
    "rss-it-rome-odissea",
    "rss-be-bruzz-transit",
    "web-ooh-jcdecaux-press",
    "rss-intl-rail-journal",
    "search-metro-intl",
    "search-x-metro-global",
    "search-us-blocked-metros",
    "search-eu-jp-blocked-metros",
    "search-ooh-metro-global",
    "search-intl-station-retail",
    "rss-jp-jeki-prtimes",
    "rss-jp-jrcross-prtimes",
    "rss-eu-paris-mediatransports",
    "rss-au-oohmedia-news",
    "rss-ooh-billboardinsider",
    "rss-ooh-invidis",
    "rss-ooh-digitalsignagetoday",
    "web-jp-tokyu-agc-news",
    "web-sg-stellarace-news",
    "web-ooh-worldooh-news",
    "web-uk-outsmart-news",
    "web-us-intersection-news",
    "x-tokyo-metro",
    "x-jreast",
    "x-alstom",
  ];
  for (const id of overseasSources) {
    assert.equal(isOverseasSourceId(id), true, `${id} must classify as overseas`);
  }
});

test("matchesRegion handles all, cn, overseas and single city semantics", () => {
  assert.equal(matchesRegion("all", "web-camet-news"), true);
  assert.equal(matchesRegion("cn", "web-camet-news"), true);
  assert.equal(matchesRegion("overseas", "web-camet-news"), false);
  assert.equal(matchesRegion("cn", "json-hk-mtr-hkex"), true);
  assert.equal(matchesRegion("overseas", "json-hk-mtr-hkex"), false);

  // Dedicated city source
  assert.equal(matchesRegion("tokyo", "rss-jp-tokyometro-prtimes", [], "无关标题"), true);
  assert.equal(matchesRegion("osaka", "rss-jp-tokyometro-prtimes", [], "无关标题"), false);

  // Cross-region overseas source matches by tag or title
  assert.equal(matchesRegion("london", "search-metro-intl", ["TfL"], "News"), true);
  assert.equal(matchesRegion("london", "search-x-metro-global", [], "Elizabeth Line expansion continues"), true);
  assert.equal(matchesRegion("paris", "rss-intl-rail-journal", [], "Île-de-France Grand Paris update"), true);
  assert.equal(matchesRegion("paris", "rss-intl-rail-journal", [], "Tokyo Metro dividend update"), false);
  assert.equal(matchesRegion("delhi", "search-metro-intl", [], "Delhi Metro phase update"), true);
  assert.equal(matchesRegion("bengaluru", "search-metro-intl", [], "BMRCL tunnel update"), true);
  assert.equal(matchesRegion("detroit", "search-metro-intl", [], "Detroit People Mover advertising agreement"), true);

  // Domestic CN source mentioning Tokyo in Chinese title MUST NOT match Tokyo overseas city
  assert.equal(matchesRegion("tokyo", "web-camet-news", ["东京地铁"], "东京地铁经验借鉴"), false);

  assert.equal(isRegionKey("tokyo"), true);
  assert.equal(isRegionKey("new-york"), true);
  assert.equal(isRegionKey("cn"), true);
  assert.equal(isRegionKey("overseas"), true);
  assert.equal(isRegionKey("all"), true);
  assert.equal(isRegionKey("mars"), false);
  assert.equal(regionLabel("all"), "全部区域");
  assert.equal(regionLabel("cn"), "中国内地及港澳台地区");
  assert.equal(regionLabel("overseas"), "海外国家和地区");
  assert.equal(regionLabel("new-york"), "纽约");
});

test("isRegionScopedPath applies strictly to 精选, 全部动态, 主题 and 热点", () => {
  for (const path of ["/", "/en", "/en/", "/all", "/hot", "/stories", "/stories/page/2", "/topics", "/topics/signal", "/topics/signal/page/3"]) {
    assert.equal(isRegionScopedPath(path), true, `${path} should be region-scoped`);
  }
  for (const path of ["/daily", "/daily/2026-12-22", "/weekly", "/monthly", "/items/abc123", "/story/xyz", "/about", "/more", "/starred"]) {
    assert.equal(isRegionScopedPath(path), false, `${path} must NOT be region-scoped`);
  }
});

test("originCacheKey and pageCacheKey retain region only on scoped routes", () => {
  assert.equal(originCacheKey("/api/site/timeline", "?region=tokyo&utm_source=x"), "/api/site/timeline?region=tokyo");
  assert.equal(originCacheKey("/api/site/pool", "?region=cn&page=2&foo=bar"), "/api/site/pool?page=2&region=cn");
  assert.equal(originCacheKey("/api/site/hot", "?region=overseas&ref=a"), "/api/site/hot?region=overseas");
  assert.equal(originCacheKey("/api/site/topics", "?region=london&ref=a"), "/api/site/topics?region=london");
  assert.equal(originCacheKey("/api/site/topics/metro", "?page=2&region=paris&x=1"), "/api/site/topics/metro?page=2&region=paris");
  assert.equal(originCacheKey("/api/site/stories", "?page=2&region=new-york&x=1"), "/api/site/stories?page=2&region=new-york");
  assert.equal(originCacheKey("/api/site/reports/daily/latest-page", "?region=tokyo"), "/api/site/reports/daily/latest-page");

  assert.equal(pageCacheKey("/", "?region=tokyo&utm_source=x"), "/?region=tokyo");
  assert.equal(pageCacheKey("/all", "?region=cn&page=2&foo=y"), "/all?page=2&region=cn");
  assert.equal(pageCacheKey("/hot", "?region=overseas&foo=y"), "/hot?region=overseas");
  assert.equal(pageCacheKey("/topics", "?region=london&foo=y"), "/topics?region=london");
  assert.equal(pageCacheKey("/topics/a/page/2.data", "?region=tokyo&foo=y"), "/topics/a/page/2.data?region=tokyo");
  assert.equal(pageCacheKey("/stories", "?region=paris&foo=y"), "/stories?region=paris");
  assert.equal(pageCacheKey("/stories/page/2", "?region=paris&foo=y"), "/stories/page/2?region=paris");
  assert.equal(pageCacheKey("/daily", "?region=tokyo&foo=y"), "/daily");
  assert.equal(pageCacheKey("/weekly", "?region=tokyo&foo=y"), "/weekly");
  assert.equal(pageCacheKey("/monthly", "?region=tokyo&foo=y"), "/monthly");
});

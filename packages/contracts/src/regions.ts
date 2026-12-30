// Region classification and filtering for overseas vs. China (including HK/MO/TW).
// Shared by backend SQL/in-memory filters, cache keys, and the web region switcher.

export type RegionContinent = "apac" | "na" | "eu";

export const REGION_CONTINENTS: ReadonlyArray<{ key: RegionContinent; label: string }> = [
  { key: "apac", label: "亚太" },
  { key: "na", label: "北美" },
  { key: "eu", label: "欧洲" },
];

export interface OverseasCityDef {
  /** URL / query key (e.g. "tokyo", "new-york", "london"). */
  slug: string;
  /** Chinese display label shown in the switcher and chips. */
  label: string;
  /** Grouping continent in the city picker. */
  continent: RegionContinent;
  /** Canonical source IDs dedicated to this metro city (exact match). */
  sourceIds: readonly string[];
  /** Optional item tags that associate cross-region articles with this city. */
  tags?: readonly string[];
  /** Optional case-insensitive regex matching title / original_title for cross-region sources. */
  titlePattern?: string;
}

/**
 * All 46 overseas metro cities covered by current sources (8 APAC, 18 North America, 20 Europe).
 * Note: Hong Kong, Macao, and Taiwan sources belong to `cn` (中国内地及港澳台地区), NOT here.
 */
export const OVERSEAS_CITIES: readonly OverseasCityDef[] = [
  // APAC (8)
  {
    slug: "tokyo",
    label: "东京",
    continent: "apac",
    sourceIds: [
      "rss-jp-tokyometro-prtimes",
      "rss-jp-tokyu-prtimes",
      "rss-jp-jreast-prtimes",
      "rss-jp-odakyu-prtimes",
      "web-jp-keikyu-news",
      "web-jp-keisei-news",
      "web-jp-sotetsu-news",
      "web-jp-tx-mir-news",
      "web-jp-metro-ad-news",
      "web-jp-metro-properties-news",
      "rss-jp-jeki-prtimes",
      "rss-jp-jrcross-prtimes",
      "web-jp-tokyu-agc-news",
      "web-tetsudo-news",
      "x-tokyo-metro",
      "x-jreast",
    ],
    tags: ["东京地铁", "Tokyo Metro", "都营地铁", "JR东日本"],
    titlePattern: "\\b(tokyo\\s*metro|toei\\s*subway|yamanote|jr\\s*east|shibuya|shinjuku|ginza\\s*line|marunouchi|hibiya|tozai|chiyoda|yurakucho|hanzomon|namboku|fukutoshin)\\b|東京メトロ|东京地铁|都営地下鉄|都营地铁|JR東日本|JR东日本|東急|京急|京成|小田急|相鉄|つくばエクスプレス",
  },
  {
    slug: "osaka",
    label: "大阪",
    continent: "apac",
    sourceIds: [
      "rss-jp-osaka-metro-news",
      "rss-jp-osaka-adera-news",
      "rss-jp-osaka-adera-blog",
      "rss-jp-jrwest-prtimes",
      "rss-jp-jrwest-sc-prtimes",
      "rss-jp-hanshin-prtimes",
    ],
    tags: ["大阪地铁", "Osaka Metro"],
    titlePattern: "\\b(osaka\\s*metro|midosuji|kansai|umeda|namba|jr\\s*west|hanshin)\\b|大阪メトロ|大阪地铁|JR西日本|阪神電車|阪神电铁|御堂筋",
  },
  {
    slug: "nagoya",
    label: "名古屋",
    continent: "apac",
    sourceIds: ["web-jp-meitetsu-news", "rss-jp-jrcentral-prtimes"],
    tags: ["名古屋", "名铁", "JR东海"],
    titlePattern: "\\b(nagoya|meitetsu|jr\\s*central)\\b|名古屋|名鉄|名铁|JR東海|JR东海",
  },
  {
    slug: "fukuoka",
    label: "福冈",
    continent: "apac",
    sourceIds: ["web-jp-fukuoka-subway", "rss-jp-jrkyushu-prtimes"],
    tags: ["福冈", "JR九州"],
    titlePattern: "\\b(fukuoka|jr\\s*kyushu|hakata)\\b|福岡|福冈|JR九州|博多",
  },
  {
    slug: "singapore",
    label: "新加坡",
    continent: "apac",
    sourceIds: ["web-sg-lta-news", "web-sg-smrt-media-releases", "web-sg-stellarace-news"],
    tags: ["新加坡", "SMRT", "LTA"],
    titlePattern: "\\b(singapore|smrt|sbs\\s*transit|cross\\s*island\\s*line|thomson[- ]east\\s*coast)\\b|新加坡",
  },
  {
    slug: "sydney",
    label: "悉尼",
    continent: "apac",
    sourceIds: ["web-au-sydney-metro-news", "web-au-tfnsw-news", "rss-au-oohmedia-news"],
    tags: ["悉尼", "Sydney Metro"],
    titlePattern: "\\b(sydney\\s*metro|tfnsw|transport\\s*for\\s*nsw)\\b|悉尼",
  },

  {
    slug: "delhi",
    label: "德里",
    continent: "apac",
    sourceIds: [],
    tags: ["德里地铁", "Delhi Metro", "DMRC"],
    titlePattern: "\\b(delhi\\s*metro|dmrc|delhi)\\b|德里|新德里",
  },
  {
    slug: "bengaluru",
    label: "班加罗尔",
    continent: "apac",
    sourceIds: [],
    tags: ["班加罗尔地铁", "Bengaluru Metro", "BMRCL"],
    titlePattern: "\\b(bengaluru|bangalore|bmrcl)\\b|班加罗尔|班加羅爾",
  },

  // North America (18)
  {
    slug: "new-york",
    label: "纽约",
    continent: "na",
    sourceIds: ["rss-us-gothamist-mta", "rss-us-nyc-streetsblog"],
    tags: ["纽约", "MTA", "NYC"],
    titlePattern: "\\b(new\\s*york|nyc\\s*subway|mta|omny|lirr|metro-north|second\\s*avenue\\s*subway)\\b|纽约",
  },
  {
    slug: "los-angeles",
    label: "洛杉矶",
    continent: "na",
    sourceIds: ["rss-us-la-metro-source"],
    tags: ["洛杉矶", "LA Metro"],
    titlePattern: "\\b(los\\s*angeles|la\\s*metro|lametro)\\b|洛杉矶",
  },
  {
    slug: "chicago",
    label: "芝加哥",
    continent: "na",
    sourceIds: ["rss-us-cta-news"],
    tags: ["芝加哥", "CTA"],
    titlePattern: "\\b(chicago|cta\\s+train|cta\\s+rail|chicago\\s+transit)\\b|芝加哥",
  },
  {
    slug: "san-francisco",
    label: "旧金山",
    continent: "na",
    sourceIds: ["web-us-sfmta-news", "rss-us-sf-streetsblog"],
    tags: ["旧金山", "SFMTA", "BART"],
    titlePattern: "\\b(san\\s*francisco|sfmta|muni\\s*metro|bart)\\b|旧金山",
  },
  {
    slug: "washington-dc",
    label: "华盛顿特区",
    continent: "na",
    sourceIds: ["rss-us-dc-wtop-metro"],
    tags: ["华盛顿", "WMATA"],
    titlePattern: "\\b(wmata|washington\\s*metro|dc\\s*metro)\\b|华盛顿地铁",
  },
  {
    slug: "boston",
    label: "波士顿",
    continent: "na",
    sourceIds: ["rss-us-mbta-news"],
    tags: ["波士顿", "MBTA"],
    titlePattern: "\\b(boston|mbta)\\b|波士顿",
  },
  {
    slug: "philadelphia",
    label: "费城",
    continent: "na",
    sourceIds: ["rss-us-septa-news"],
    tags: ["费城", "SEPTA"],
    titlePattern: "\\b(philadelphia|septa)\\b|费城",
  },
  {
    slug: "seattle",
    label: "西雅图",
    continent: "na",
    sourceIds: ["web-us-soundtransit-news"],
    tags: ["西雅图", "Sound Transit"],
    titlePattern: "\\b(seattle|sound\\s*transit|link\\s*light\\s*rail)\\b|西雅图",
  },
  {
    slug: "portland",
    label: "波特兰",
    continent: "na",
    sourceIds: ["rss-us-trimet-news"],
    tags: ["波特兰", "TriMet"],
    titlePattern: "\\b(portland|trimet|max\\s*light\\s*rail)\\b|波特兰",
  },
  {
    slug: "atlanta",
    label: "亚特兰大",
    continent: "na",
    sourceIds: ["rss-us-atlanta-urbanize"],
    tags: ["亚特兰大", "MARTA"],
    titlePattern: "\\b(atlanta|marta)\\b|亚特兰大",
  },
  {
    slug: "miami",
    label: "迈阿密",
    continent: "na",
    sourceIds: ["rss-us-miami-urbanize"],
    tags: ["迈阿密", "Metrorail"],
    titlePattern: "\\b(miami|miami-dade|metrorail|metromover)\\b|迈阿密",
  },
  {
    slug: "denver",
    label: "丹佛",
    continent: "na",
    sourceIds: ["rss-us-denver-denverite"],
    tags: ["丹佛", "RTD"],
    titlePattern: "\\b(denver|rtd\\s+rail|rtd\\s+train|rtd\\s+transit)\\b|丹佛",
  },
  {
    slug: "houston",
    label: "休斯顿",
    continent: "na",
    sourceIds: ["rss-us-houston-hpm"],
    tags: ["休斯顿", "METRORail"],
    titlePattern: "\\b(houston|metrorail\\s+houston|metro\\s+houston)\\b|休斯顿",
  },
  {
    slug: "cleveland",
    label: "克利夫兰",
    continent: "na",
    sourceIds: ["web-us-cleveland-rta"],
    tags: ["克利夫兰"],
    titlePattern: "\\b(cleveland|gcrta)\\b|克利夫兰",
  },
  {
    slug: "honolulu",
    label: "檀香山",
    continent: "na",
    sourceIds: ["rss-us-honolulu-hart"],
    tags: ["檀香山", "HART"],
    titlePattern: "\\b(honolulu|hart|skyline\\s+rail)\\b|檀香山",
  },
  {
    slug: "toronto",
    label: "多伦多",
    continent: "na",
    sourceIds: ["rss-ca-toronto-stevemunro"],
    tags: ["多伦多", "TTC"],
    titlePattern: "\\b(toronto|ttc|eglinton\\s*crosstown|ontario\\s*line)\\b|多伦多",
  },
  {
    slug: "vancouver",
    label: "温哥华",
    continent: "na",
    sourceIds: ["rss-ca-translink-buzzer"],
    tags: ["温哥华", "TransLink"],
    titlePattern: "\\b(vancouver|translink|skytrain)\\b|温哥华",
  },

  {
    slug: "detroit",
    label: "底特律",
    continent: "na",
    sourceIds: [],
    tags: ["底特律", "Detroit People Mover"],
    titlePattern: "\\b(detroit(?:\\s+people\\s+mover)?)\\b|底特律",
  },

  // Europe (20)
  {
    slug: "london",
    label: "伦敦",
    continent: "eu",
    sourceIds: [
      "rss-uk-ianvisits-transit",
      "rss-uk-london-reconnections",
      "rss-uk-standard-transport",
    ],
    tags: ["伦敦", "TfL", "London Underground"],
    titlePattern: "\\b(london|tfl|elizabeth\\s*line|london\\s*underground|overground|dlr|piccadilly|bakerloo)\\b|伦敦",
  },
  {
    slug: "newcastle",
    label: "纽卡斯尔",
    continent: "eu",
    sourceIds: ["web-uk-nexus-metro"],
    tags: ["纽卡斯尔", "Nexus"],
    titlePattern: "\\b(newcastle|tyne\\s*and\\s*wear\\s*metro|nexus\\s*metro)\\b|纽卡斯尔",
  },
  {
    slug: "paris",
    label: "巴黎",
    continent: "eu",
    sourceIds: ["web-eu-paris-sgp", "rss-fr-ville-rail-transports", "rss-eu-paris-mediatransports"],
    tags: ["巴黎", "RATP", "Grand Paris"],
    titlePattern: "\\b(paris|ratp|grand\\s*paris|ile-de-france|île-de-france|métro\\s*de\\s*paris)\\b|巴黎",
  },
  {
    slug: "berlin",
    label: "柏林",
    continent: "eu",
    sourceIds: ["rss-de-berlin-rbb-transit"],
    tags: ["柏林", "BVG"],
    titlePattern: "\\b(berlin|bvg|u-bahn\\s+berlin|s-bahn\\s+berlin)\\b|柏林",
  },
  {
    slug: "munich",
    label: "慕尼黑",
    continent: "eu",
    sourceIds: ["web-eu-munich-mvg"],
    tags: ["慕尼黑", "MVG"],
    titlePattern: "\\b(munich|münchen|mvg)\\b|慕尼黑",
  },
  {
    slug: "hamburg",
    label: "汉堡",
    continent: "eu",
    sourceIds: ["web-eu-hamburg-hochbahn"],
    tags: ["汉堡", "HOCHBAHN"],
    titlePattern: "\\b(hamburg|hochbahn)\\b|汉堡",
  },
  {
    slug: "amsterdam",
    label: "阿姆斯特丹",
    continent: "eu",
    sourceIds: ["web-eu-nl-gvb"],
    tags: ["阿姆斯特丹", "GVB"],
    titlePattern: "\\b(amsterdam|gvb)\\b|阿姆斯特丹",
  },
  {
    slug: "brussels",
    label: "布鲁塞尔",
    continent: "eu",
    sourceIds: ["rss-be-bruzz-transit"],
    tags: ["布鲁塞尔", "STIB", "MIVB"],
    titlePattern: "\\b(brussels|bruxelles|stib|mivb)\\b|布鲁塞尔",
  },
  {
    slug: "madrid",
    label: "马德里",
    continent: "eu",
    sourceIds: ["rss-es-madrid-espormadrid"],
    tags: ["马德里", "Metro de Madrid"],
    titlePattern: "\\b(madrid|metro\\s+de\\s+madrid)\\b|马德里",
  },
  {
    slug: "rome",
    label: "罗马",
    continent: "eu",
    sourceIds: ["rss-it-rome-odissea"],
    tags: ["罗马", "ATAC"],
    titlePattern: "\\b(rome|roma|atac)\\b|罗马",
  },
  {
    slug: "milan",
    label: "米兰",
    continent: "eu",
    sourceIds: ["rss-it-milan-urbanfile"],
    tags: ["米兰", "ATM"],
    titlePattern: "\\b(milan|milano|atm\\s+milan|metro\\s+m4)\\b|米兰",
  },
  {
    slug: "vienna",
    label: "维也纳",
    continent: "eu",
    sourceIds: ["rss-eu-vienna-stadt"],
    tags: ["维也纳", "Wiener Linien"],
    titlePattern: "\\b(vienna|wien|wiener\\s*linien)\\b|维也纳",
  },
  {
    slug: "zurich",
    label: "苏黎世",
    continent: "eu",
    sourceIds: ["rss-eu-zurich-vbz"],
    tags: ["苏黎世", "VBZ"],
    titlePattern: "\\b(zurich|zürich|vbz)\\b|苏黎世",
  },
  {
    slug: "stockholm",
    label: "斯德哥尔摩",
    continent: "eu",
    sourceIds: ["rss-eu-stockholm-tunnelbana"],
    tags: ["斯德哥尔摩", "Tunnelbana"],
    titlePattern: "\\b(stockholm|tunnelbana)\\b|斯德哥尔摩",
  },
  {
    slug: "oslo",
    label: "奥斯陆",
    continent: "eu",
    sourceIds: ["web-eu-oslo-sporveien"],
    tags: ["奥斯陆", "Sporveien"],
    titlePattern: "\\b(oslo|sporveien|t-bane)\\b|奥斯陆",
  },
  {
    slug: "helsinki",
    label: "赫尔辛基",
    continent: "eu",
    sourceIds: ["rss-eu-helsinki-metro"],
    tags: ["赫尔辛基", "HSL"],
    titlePattern: "\\b(helsinki|hsl\\s+metro)\\b|赫尔辛基",
  },
  {
    slug: "prague",
    label: "布拉格",
    continent: "eu",
    sourceIds: ["web-eu-prague-dpp"],
    tags: ["布拉格", "DPP"],
    titlePattern: "\\b(prague|praha|dpp)\\b|布拉格",
  },
  {
    slug: "warsaw",
    label: "华沙",
    continent: "eu",
    sourceIds: ["rss-eu-warsaw-metro"],
    tags: ["华沙", "Metro Warszawskie"],
    titlePattern: "\\b(warsaw|warszawa|metro\\s+warszawskie)\\b|华沙",
  },
  {
    slug: "lisbon",
    label: "里斯本",
    continent: "eu",
    sourceIds: ["rss-eu-lisbon-metro"],
    tags: ["里斯本"],
    titlePattern: "\\b(lisbon|lisboa|metropolitano\\s+de\\s+lisboa)\\b|里斯本",
  },
  {
    slug: "athens",
    label: "雅典",
    continent: "eu",
    sourceIds: ["rss-eu-athens-metro"],
    tags: ["雅典"],
    titlePattern: "\\b(athens|attiko\\s*metro|hellenic\\s*metro)\\b|雅典",
  },
];

/**
 * Exact PostgreSQL regex matching all overseas source IDs.
 * Important: requires the trailing hyphen after country/region prefixes so `web-camet-news`
 * (China Association of Metros) is NOT misclassified as Canadian (`ca-`).
 * HK/TW/MO (`-hk-`, `-tw-`, `-mo-`) are intentionally excluded and stay under `cn`.
 */
export const OVERSEAS_SOURCE_ID_REGEX_SQL =
  "^(?:(?:rss|web|json|search|x)-(?:jp|kr|sg|au|in|us|ca|uk|gb|eu|fr|de|es|it|nl|se|ch|at|dk|no|fi|ie|be|pl|ooh|intl|x-metro)-|web-(?:tetsudo-news|tokyu-news|jr-cross-retail|jeki-info)$|web-(?:tokyu|jr)-|search-metro-intl$|search-ooh-metro-global$|search-x-metro-global$|search-intl-station-retail$|web-ooh-|x-(?:alstom|jreast|railway-gazette|siemens-mobility|tokyo-metro)$)";

const OVERSEAS_SOURCE_ID_RE = new RegExp(OVERSEAS_SOURCE_ID_REGEX_SQL);

export type OverseasCitySlug = (typeof OVERSEAS_CITIES)[number]["slug"];
export type RegionKey = "all" | "cn" | "overseas" | OverseasCitySlug;

const CITY_BY_SLUG = new Map<string, OverseasCityDef>(
  OVERSEAS_CITIES.map((c) => [c.slug, c]),
);

const CITY_COMPILED = new Map<string, { sourceIds: Set<string>; tags: Set<string>; titleRe: RegExp | null }>(
  OVERSEAS_CITIES.map((c) => [
    c.slug,
    {
      sourceIds: new Set(c.sourceIds),
      tags: new Set((c.tags ?? []).map((t) => t.toLowerCase())),
      titleRe: c.titlePattern ? new RegExp(c.titlePattern, "i") : null,
    },
  ]),
);

export function findOverseasCity(slug: string | null | undefined): OverseasCityDef | null {
  if (!slug) return null;
  return CITY_BY_SLUG.get(slug) ?? null;
}

export function isRegionKey(value: unknown): value is RegionKey {
  if (typeof value !== "string") return false;
  return value === "all" || value === "cn" || value === "overseas" || CITY_BY_SLUG.has(value);
}

export function normalizeRegion(value: unknown): RegionKey {
  return isRegionKey(value) ? value : "all";
}

export function isOverseasSourceId(sourceId: string | null | undefined): boolean {
  if (!sourceId) return false;
  return OVERSEAS_SOURCE_ID_RE.test(sourceId);
}

/**
 * In-memory region predicate matching the SQL semantics in `publication/items.ts`.
 * A single overseas city matches:
 *   1. any dedicated `city.sourceIds`, OR
 *   2. any overseas source whose tags or title/originalTitle match the city.
 */
export function matchesRegion(
  region: RegionKey | null | undefined,
  sourceId: string | null | undefined,
  tags?: readonly string[] | null,
  title?: string | null,
  originalTitle?: string | null,
): boolean {
  if (!region || region === "all") return true;
  const overseas = isOverseasSourceId(sourceId);
  if (region === "overseas") return overseas;
  if (region === "cn") return !overseas;

  const compiled = CITY_COMPILED.get(region);
  if (!compiled) return true;
  if (sourceId && compiled.sourceIds.has(sourceId)) return true;
  if (!overseas) return false;
  if (tags && tags.length > 0 && compiled.tags.size > 0) {
    for (const tag of tags) {
      if (compiled.tags.has(tag.toLowerCase())) return true;
    }
  }
  if (compiled.titleRe) {
    if (title && compiled.titleRe.test(title)) return true;
    if (originalTitle && compiled.titleRe.test(originalTitle)) return true;
  }
  return false;
}

export function regionLabel(region: RegionKey | null | undefined): string {
  if (!region || region === "all") return "全部区域";
  if (region === "cn") return "中国内地及港澳台地区";
  if (region === "overseas") return "海外国家和地区";
  return CITY_BY_SLUG.get(region)?.label ?? "全部区域";
}

/**
 * Routes where the region switcher applies: 精选 (/), 全部动态 (/all),
 * 热点 (/hot, /stories, /stories/page/*), 主题 (/topics, /topics/*).
 * Daily/weekly/monthly reports and item/story detail pages remain unfiltered.
 */
const REGION_SCOPED_PATH_RE = /^(?:\/en\/?$|\/$|(?:\/en)?(?:\/all|\/hot|\/stories(?:\/page\/\d+)?|\/topics(?:\/[^/?#]+(?:\/page\/\d+)?)?)\/?$)/;

export function isRegionScopedPath(pathname: string): boolean {
  const path = pathname.split("?")[0]?.split("#")[0] ?? pathname;
  return REGION_SCOPED_PATH_RE.test(path);
}

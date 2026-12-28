// Annual observations contract: automatic yearly timeline starting 2026,
// 5 macro-regions (mainland / hk / tw_mo / jp_apac / eu_na), 3 tracks (overview / business / commercial),
// objective third-party framing (zero "official" claims), strict Beijing calendar-year windows, and shared DTOs.
import type { CategoryKey } from "./taxonomy.ts";
import { OVERSEAS_SOURCE_ID_REGEX_SQL } from "./regions.ts";
import { beijingDate } from "./time.ts";

export const ANNUAL_START_YEAR = 2026;
/** Beijing calendar month (1-12) when a year's annual observation opens (Dec 1). */
export const ANNUAL_OPEN_MONTH = 12;

export const ANNUAL_SLUGS = ["overview", "business", "commercial"] as const;
export type AnnualSlug = (typeof ANNUAL_SLUGS)[number];

export const MACRO_REGIONS = ["mainland", "hk", "tw_mo", "jp_apac", "eu_na"] as const;
export type MacroRegionKey = (typeof MACRO_REGIONS)[number];

export const ANNUAL_REGION_FILTERS = ["all", "cn", "overseas", ...MACRO_REGIONS, "hk_tw_mo", "europe", "americas", "other"] as const;
export type AnnualRegionFilter = (typeof ANNUAL_REGION_FILTERS)[number];

export const ANNUAL_DEFAULT_REGION: AnnualRegionFilter = "cn";
export const ANNUAL_REPORT_REGION_FILTERS: readonly AnnualRegionFilter[] = [
  "cn",
  "mainland",
  "hk_tw_mo",
  "jp_apac",
  "europe",
  "americas",
  "other",
  "all",
];

export interface MacroRegionMeta {
  key: MacroRegionKey;
  label: string;
  shortLabel: string;
  group: "cn" | "overseas";
  subtitle: string;
  /** Semantic color class token suffix for consistent Light/Dark styling. */
  tone: "accent" | "hot" | "amber" | "ok" | "note";
}

export const MACRO_REGION_META: Record<MacroRegionKey, MacroRegionMeta> = {
  mainland: {
    key: "mainland",
    label: "中国内地",
    shortLabel: "内地",
    group: "cn",
    subtitle: "内地各城轨集团、招采与行业信源（含京港/杭港/港铁深圳合资线）",
    tone: "accent",
  },
  hk: {
    key: "hk",
    label: "中国香港",
    shortLabel: "香港",
    group: "cn",
    subtitle: "港铁公司（00066.HK）、香港政务新闻与香港本地媒体",
    tone: "hot",
  },
  tw_mo: {
    key: "tw_mo",
    label: "台湾与澳门",
    shortLabel: "台澳",
    group: "cn",
    subtitle: "台北/高雄/桃园捷运及港澳台其他轨道交通公开动态",
    tone: "amber",
  },
  jp_apac: {
    key: "jp_apac",
    label: "日本与亚太",
    shortLabel: "日亚太",
    group: "overseas",
    subtitle: "东京/大阪/名古屋/福冈/新加坡/悉尼等亚太地铁与传媒主体",
    tone: "ok",
  },
  eu_na: {
    key: "eu_na",
    label: "欧美及其他",
    shortLabel: "欧美",
    group: "overseas",
    subtitle: "伦敦/巴黎/柏林/纽约/芝加哥等欧美城轨与全球 OOH 行业动态",
    tone: "note",
  },
};

export const MACRO_REGION_LIST: readonly MacroRegionMeta[] = MACRO_REGIONS.map((k) => MACRO_REGION_META[k]);

/**
 * Exact PostgreSQL regexes classifying source IDs into 5 macro-regions.
 * Order in SQL CASE WHEN MUST be: HK -> TW_MO -> JP_APAC -> OVERSEAS (eu_na) -> mainland.
 * HK intentionally excludes Mainland MTR joint ventures (web-mtr-bj-*, web-mtrhz-*, web-mtrsz-*, mc-wb-2286367212).
 */
export const HK_SOURCE_ID_REGEX_SQL = "^(?:(?:rss|web|json|search|x)-hk-|web-mtr-media-reports$)";
export const TW_MO_SOURCE_ID_REGEX_SQL = "^(?:rss|web|json|search|x)-(?:tw|mo)-";
export const JP_APAC_SOURCE_ID_REGEX_SQL =
  "^(?:(?:rss|web|json|search|x)-(?:jp|kr|sg|au|in)-|web-tetsudo-news$|x-(?:tokyo-metro|jreast)$)";

const HK_RE = new RegExp(HK_SOURCE_ID_REGEX_SQL);
const TW_MO_RE = new RegExp(TW_MO_SOURCE_ID_REGEX_SQL);
const JP_APAC_RE = new RegExp(JP_APAC_SOURCE_ID_REGEX_SQL);
const OVERSEAS_RE = new RegExp(OVERSEAS_SOURCE_ID_REGEX_SQL);

/** Classify a source ID into one of the 5 macro-regions (exact match to SQL CASE WHEN). */
export function classifyMacroRegion(sourceId: string | null | undefined): MacroRegionKey {
  if (!sourceId) return "mainland";
  if (HK_RE.test(sourceId)) return "hk";
  if (TW_MO_RE.test(sourceId)) return "tw_mo";
  if (JP_APAC_RE.test(sourceId)) return "jp_apac";
  if (OVERSEAS_RE.test(sourceId)) return "eu_na";
  return "mainland";
}

export function annualRegionFilterLabel(filter: AnnualRegionFilter): string {
  if (filter === "all") return "全部区域";
  if (filter === "cn") return "中国（含港澳台）";
  if (filter === "overseas") return "海外总计";
  if (filter === "hk_tw_mo") return "港澳台";
  if (filter === "europe") return "欧洲";
  if (filter === "americas") return "美洲";
  if (filter === "other") return "其他区域";
  return MACRO_REGION_META[filter].label;
}

export const ANNUAL_AREA_KEYS = [
  "cn_north",
  "cn_northeast",
  "cn_east",
  "cn_central",
  "cn_south",
  "cn_southwest",
  "cn_northwest",
  "mainland",
  "hk",
  "tw_mo",
  "jp_apac",
  "eu_na",
] as const;
export type AnnualAreaKey = (typeof ANNUAL_AREA_KEYS)[number];
export type AnnualAreaFilter = "all" | AnnualAreaKey;

export interface AnnualAreaMeta {
  key: AnnualAreaKey;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const ANNUAL_AREA_META: Record<AnnualAreaKey, AnnualAreaMeta> = {
  cn_north: { key: "cn_north", label: "华北片区", shortLabel: "华北", subtitle: "北京、天津、石家庄等华北城市公开项目" },
  cn_northeast: { key: "cn_northeast", label: "东北片区", shortLabel: "东北", subtitle: "哈尔滨、沈阳、大连等东北城市公开项目" },
  cn_east: { key: "cn_east", label: "华东片区", shortLabel: "华东", subtitle: "上海、南京、杭州、青岛等华东城市公开项目" },
  cn_central: { key: "cn_central", label: "华中片区", shortLabel: "华中", subtitle: "武汉、郑州、长沙等华中城市公开项目" },
  cn_south: { key: "cn_south", label: "华南片区", shortLabel: "华南", subtitle: "广州、深圳、佛山、东莞等华南城市公开项目" },
  cn_southwest: { key: "cn_southwest", label: "西南片区", shortLabel: "西南", subtitle: "成都、重庆、贵阳等西南城市公开项目" },
  cn_northwest: { key: "cn_northwest", label: "西北片区", shortLabel: "西北", subtitle: "西安、兰州、乌鲁木齐等西北城市公开项目" },
  mainland: { key: "mainland", label: "内地综合", shortLabel: "内地综合", subtitle: "全国性或未能明确到单一城市的内地公开动态" },
  hk: { key: "hk", label: "中国香港", shortLabel: "香港", subtitle: MACRO_REGION_META.hk.subtitle },
  tw_mo: { key: "tw_mo", label: "台湾与澳门", shortLabel: "台澳", subtitle: MACRO_REGION_META.tw_mo.subtitle },
  jp_apac: { key: "jp_apac", label: "日本与亚太", shortLabel: "日亚太", subtitle: MACRO_REGION_META.jp_apac.subtitle },
  eu_na: { key: "eu_na", label: "欧美及其他", shortLabel: "欧美", subtitle: MACRO_REGION_META.eu_na.subtitle },
};

const CITY_AREA: Readonly<Record<string, AnnualAreaKey>> = {
  北京: "cn_north", 天津: "cn_north", 石家庄: "cn_north", 太原: "cn_north", 呼和浩特: "cn_north",
  哈尔滨: "cn_northeast", 沈阳: "cn_northeast", 大连: "cn_northeast", 长春: "cn_northeast",
  上海: "cn_east", 杭州: "cn_east", 南京: "cn_east", 苏州: "cn_east", 宁波: "cn_east",
  合肥: "cn_east", 无锡: "cn_east", 厦门: "cn_east", 福州: "cn_east", 南昌: "cn_east",
  徐州: "cn_east", 南通: "cn_east", 青岛: "cn_east", 济南: "cn_east",
  武汉: "cn_central", 郑州: "cn_central", 长沙: "cn_central", 洛阳: "cn_central",
  广州: "cn_south", 深圳: "cn_south", 佛山: "cn_south", 东莞: "cn_south", 南宁: "cn_south", 柳州: "cn_south",
  成都: "cn_southwest", 重庆: "cn_southwest", 贵阳: "cn_southwest", 昆明: "cn_southwest",
  西安: "cn_northwest", 兰州: "cn_northwest", 乌鲁木齐: "cn_northwest", 银川: "cn_northwest",
};

/** Assign city indexes to geographic slices without splitting a multi-city event's evidence chain. */
export function annualAreaForCities(cities: readonly string[], macroRegion: MacroRegionKey): AnnualAreaKey {
  const areas = [...new Set(cities.map((city) => CITY_AREA[city]).filter((area) => area !== undefined))];
  if (areas.length === 1) return areas[0] ?? "mainland";
  if (areas.length > 1 || macroRegion === "mainland") return "mainland";
  return macroRegion;
}

export interface AnnualTrackDef {
  slug: AnnualSlug;
  shortName: string;
  tagline: string;
  scopeNote: string;
  categories: readonly CategoryKey[] | null;
  nameForYear: (year: number) => string;
}

export const ANNUAL_BUSINESS_TITLE_RE_SOURCE =
  "(地铁广告|媒体经营|广告经营权|数字屏|电子屏|灯箱|DOOH|程序化|PIS媒体|地铁传媒|广告招商|车身广告|主题列车|广告位|out[- ]?of[- ]?home|transit\\s+(?:media|ad|advertising)|digital\\s+screen|billboard|subway\\s+ad|駅(?:广告|広告)|交通広告|メトロアド|メディアガイド|車両広告|中吊り|サイネージ)";

/** Conservative station-retail exclusion: mixed TOD / property-development projects stay out of the commercial track. */
export const ANNUAL_TOD_PROJECT_RE_SOURCE =
  "(TOD|transit[- ]oriented|上盖|站城一体|站城开发|物业|商业体|综合体|土地出让|物业发展|房地产|住宅|公寓|车辆段.{0,12}开发|property development|over[- ]track)";

export const ANNUAL_TRACKS: Record<AnnualSlug, AnnualTrackDef> = {
  overview: {
    slug: "overview",
    shortName: "行业总览",
    tagline: "全行业客观年度盘点：线网建设、客流运行、业绩披露、治理政策与海内外跨区域对照",
    scopeNote: "作为独立第三方平台，覆盖当年全部达到浏览门槛的公开城轨资讯、主体业绩披露与月度回顾索引。",
    categories: null,
    nameForYear: (year) => `${year} 行业年度观察`,
  },
  business: {
    slug: "business",
    shortName: "广告与媒体经营",
    tagline: "以真实项目拆解广告投放、经营权与资源交易、媒体产品、场景创新及效果衡量",
    scopeNote: "聚合当年地铁广告与媒体经营公开动态；品牌投放与媒体资源出让分开归类，项目阶段按原始材料分别记录。",
    categories: ["metro-advertising"],
    nameForYear: (year) => `${year} 广告与媒体经营观察`,
  },
  commercial: {
    slug: "commercial",
    shortName: "车站商业观察",
    tagline: "聚焦站厅、通道、站台及车站附属空间内的商铺、餐饮零售、便民服务、文创快闪与空间运营",
    scopeNote: "仅观察站内及车站附属空间经营案例；不包含 TOD、上盖物业、土地或片区综合开发。未披露实际业态的招租项目单列，不推测未来经营类型。",
    categories: ["station-retail"],
    nameForYear: (year) => `${year} 车站商业观察`,
  },
};

export const ANNUAL_TRACK_LIST: readonly AnnualTrackDef[] = ANNUAL_SLUGS.map((s) => ANNUAL_TRACKS[s]);

export function isAnnualSlug(value: unknown): value is AnnualSlug {
  return value === "overview" || value === "business" || value === "commercial";
}

export function isAnnualYear(value: unknown): value is number {
  const n = typeof value === "number" ? value : typeof value === "string" && /^\d{4}$/.test(value) ? Number(value) : NaN;
  return Number.isInteger(n) && n >= ANNUAL_START_YEAR && n <= 2100;
}

export function isMacroRegionKey(value: unknown): value is MacroRegionKey {
  return typeof value === "string" && (MACRO_REGIONS as readonly string[]).includes(value);
}

export function isAnnualRegionFilter(value: unknown): value is AnnualRegionFilter {
  return typeof value === "string" && (ANNUAL_REGION_FILTERS as readonly string[]).includes(value);
}

/** Beijing calendar year window: [YYYY-01-01T00:00:00+08:00, (YYYY+1)-01-01T00:00:00+08:00). */
export function annualWindow(year: number): {
  year: number;
  startIso: string;
  endIso: string;
  start: Date;
  end: Date;
  startDate: string;
  endDateInclusive: string;
  windowLabel: string;
} {
  const startIso = `${year}-01-01T00:00:00+08:00`;
  const endIso = `${year + 1}-01-01T00:00:00+08:00`;
  return {
    year,
    startIso,
    endIso,
    start: new Date(Date.parse(startIso)),
    end: new Date(Date.parse(endIso)),
    startDate: `${year}-01-01`,
    endDateInclusive: `${year}-12-31`,
    windowLabel: `${year}-01-01 至 ${year}-12-31`,
  };
}

/** Beijing timestamp when a year's annual observation opens: YYYY-12-01T00:00:00+08:00. */
export function annualOpenAt(year: number): Date {
  return new Date(Date.parse(`${year}-${String(ANNUAL_OPEN_MONTH).padStart(2, "0")}-01T00:00:00+08:00`));
}

/** True once `year` is >= ANNUAL_START_YEAR and Beijing time has reached YYYY-12-01 00:00:00+08:00. */
export function isAnnualOpened(year: number, now: Date = new Date()): boolean {
  return isAnnualYear(year) && now.getTime() >= annualOpenAt(year).getTime();
}

/** True once Beijing time has reached or passed (year+1)-01-01 00:00:00+08:00. */
export function isAnnualFinalized(year: number, now: Date = new Date()): boolean {
  return now.getTime() >= annualWindow(year).end.getTime();
}

/** The cutoff Beijing date string (YYYY-MM-DD) for an annual observation. */
export function annualAsOfDate(year: number, now: Date = new Date()): string {
  if (isAnnualFinalized(year, now)) return `${year}-12-31`;
  const today = beijingDate(now);
  const start = `${year}-01-01`;
  return today < start ? start : today;
}

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

export interface AnnualCaseImage {
  /** Signed proxy URL generated at response time; never persist it in narrative content. */
  src: string;
  srcSet: string | null;
  alt: string;
  width: number | null;
  height: number | null;
}

export interface AnnualResearchGroup {
  key: string;
  label: string;
  definition: string;
  eventIds: string[];
}

export interface AnnualResearchMonth {
  month: string;
  eventIds: string[];
}

export interface AnnualResearchReport {
  title: string;
  scope: string;
  sampleLabel: string;
  groups: AnnualResearchGroup[];
  months: AnnualResearchMonth[];
}

export interface AnnualItemCard {
  id: string;
  title: string;
  originalTitle: string | null;
  summary: string | null;
  reason: string | null;
  sourceId: string;
  sourceName: string;
  url: string;
  category: string | null;
  tags: string[];
  /** Public entity IDs retained for city / operator attribution; never rendered as raw tags. */
  entityIds: string[];
  score: number | null;
  selected: boolean;
  firstParty: boolean;
  publishedAt: string;
  macroRegion: MacroRegionKey;
  /** Original article image, shown with a direct link back to this item. */
  image?: AnnualCaseImage;
}

const BUSINESS_TITLE_RE = new RegExp(ANNUAL_BUSINESS_TITLE_RE_SOURCE, "i");
const TOD_PROJECT_RE = new RegExp(ANNUAL_TOD_PROJECT_RE_SOURCE, "i");

/** Keep event-level filtering aligned with trackCondition() SQL in the publication layer. */
export function annualItemBelongsToTrack(
  slug: AnnualSlug,
  item: Pick<AnnualItemCard, "title" | "originalTitle" | "summary" | "category" | "tags">,
): boolean {
  if (slug === "overview") return true;
  if (slug === "commercial") {
    if (item.category !== "station-retail") return false;
    return !TOD_PROJECT_RE.test([item.title, item.originalTitle ?? "", item.summary ?? ""].join("\n"));
  }
  if (item.category === "station-retail" || item.category === "tod-development") return false;
  return item.category === "metro-advertising"
    || item.tags.includes("地铁广告")
    || BUSINESS_TITLE_RE.test([item.title, item.originalTitle ?? ""].join("\n"));
}

export const ANNUAL_PROJECT_STAGES = [
  "intent",
  "tender",
  "candidate",
  "award",
  "contract",
  "launch",
  "acceptance",
  "suspended",
  "unknown",
] as const;
export type AnnualProjectStage = (typeof ANNUAL_PROJECT_STAGES)[number];

export const ANNUAL_PROJECT_STAGE_LABELS: Record<AnnualProjectStage, string> = {
  intent: "意向 / 规划",
  tender: "招标 / 采购",
  candidate: "候选公示",
  award: "中标 / 成交",
  contract: "合同签署",
  launch: "上线 / 开业 / 通车",
  acceptance: "验收 / 效果反馈",
  suspended: "中止 / 撤销",
  unknown: "其他公开动态",
};

export interface AnnualProjectTimelineEntry {
  stage: AnnualProjectStage;
  stageLabel: string;
  /** Rule-backed attribution, not a claim that the whole project has reached this stage. */
  stageEvidence: "title" | "summary" | "unknown";
  item: AnnualItemCard;
}

export interface AnnualProjectEvent {
  id: string;
  storyId: string | null;
  grouping: "story" | "single";
  title: string;
  subject: string;
  fact: string;
  topicKey: string;
  topicLabel: string;
  city: string | null;
  cityAll: string[];
  cityEvidence: "entity" | "title" | "source" | "multiple" | "unknown";
  macroRegion: MacroRegionKey;
  firstReportedAt: string;
  lastReportedAt: string;
  reportedStages: AnnualProjectStage[];
  timeline: AnnualProjectTimelineEntry[];
  representativeItem: AnnualItemCard;
  evidenceGrade: "A" | "B";
  sourceNature: "first_party" | "mixed" | "secondary";
}

export interface AnnualIndustryTheme {
  key: string;
  title: string;
  question: string;
  summary: string;
  boundary: string;
  eventIds: string[];
}

export interface AnnualIndustryPlace {
  key: string;
  label: string;
  kind: "city" | "region";
  macroRegion: MacroRegionKey;
  area: AnnualAreaKey;
  evidence: AnnualProjectEvent["cityEvidence"];
  eventIds: string[];
}

export interface AnnualSourceEntry {
  label: string;
  url: string;
  eventId: string;
  scope: string;
  sourceNature: "first_party" | "secondary";
}

export interface AnnualIndustryReport {
  events: AnnualProjectEvent[];
  featuredEventIds: string[];
  themes: AnnualIndustryTheme[];
  places: AnnualIndustryPlace[];
  sources: AnnualSourceEntry[];
  /** Deterministic case blocks, distribution, timeline and table all use these same selected events. */
  research: AnnualResearchReport;
}

export interface AnnualCardSummary {
  year: number;
  slug: AnnualSlug;
  title: string;
  shortName: string;
  tagline: string;
  thesis: string;
  keySignals: Array<Pick<AnnualIndustryTheme, "key" | "title" | "question">>;
  leadEvent: Pick<AnnualProjectEvent, "id" | "title" | "fact" | "city" | "topicLabel" | "lastReportedAt"> | null;
  totalArticles: number;
  selectedArticles: number;
  firstPartyCount: number;
  domesticCount: number;
  hkCount: number;
  overseasCount: number;
  mainlandCount: number;
  twMoCount: number;
  jpApacCount: number;
  euNaCount: number;
  latestTitle: string | null;
  latestAt: string | null;
  hasAiNarrative: boolean;
  narrativeUpdatedAt: string | null;
}

export interface AnnualYearGroup {
  year: number;
  finalized: boolean;
  asOfDate: string;
  windowLabel: string;
  totalArticles: number;
  selectedArticles: number;
  overseasRatio: number;
  hkCount: number;
  domesticCount: number;
  overseasCount: number;
  cards: AnnualCardSummary[];
}

export interface AnnualIndexResponse {
  years: AnnualYearGroup[];
  currentYear: number;
  generatedAt: string;
}

export interface AnnualTrendItem {
  title: string;
  badge: string;
  /** The core issue this signal helps explain. */
  question?: string;
  /** Objective observation; must not overstate causality. */
  summary: string;
  /** Verifiable statistics or source-backed cases. */
  evidence: string;
  boundary: string;
  sampleItem?: { id: string; title: string; sourceName: string } | null;
  /** Project / case IDs from the industry evidence model; old count-only narratives are incompatible. */
  caseIds: string[];
}

export interface AnnualRegionalComparison {
  title: string;
  summary: string;
  focusRegions: MacroRegionKey[];
}

export interface AnnualExpertRecommendation {
  title: string;
  advice: string;
  rationale: string;
  caseIds: string[];
}

export interface AnnualFeaturedSelection {
  eventId: string;
  reason: string;
}

export interface AnnualNarrative {
  mode: "ai" | "data";
  updatedAt: string;
  model: string | null;
  executiveSummary: string;
  thesis: string;
  trends: AnnualTrendItem[];
  regionalComparisons: AnnualRegionalComparison[];
  observedSignals: string[];
  /** AI-curated Top 5 full-year representative events with short selection reasons. */
  featuredEvents?: AnnualFeaturedSelection[];
  /** Present in expert-mode AI narratives; older saved narratives and the rule fallback omit these. */
  expertAssessment?: string;
  recommendations?: AnnualExpertRecommendation[];
  boundaries: string[];
}

export interface AnnualPillar {
  kicker: string;
  title: string;
  desc: string;
}

export interface AnnualFramework {
  sectionTitle: string;
  sectionDesc: string;
  pillarsTitle: string;
  pillars: AnnualPillar[];
  capabilitiesTitle: string;
  capabilities: Array<{ num: string; tag: string; title: string; desc: string; topicKey?: string; eventId?: string | null }>;
  dualPanels: {
    leftTitle: string;
    leftItems: string[];
    rightTitle: string;
    rightItems: string[];
    principleTitle: string;
    principleBody: string;
  };
  flowTitle: string;
  flowSteps: Array<{ label: string; sub: string; core?: boolean }>;
}

export interface AnnualBenchmarkCard {
  tag: string;
  title: string;
  metricLabel: string;
  metricValue: string;
  summary: string;
  regionKeys: MacroRegionKey[];
  eventId?: string | null;
  sampleItem: AnnualItemCard | null;
}

export interface AnnualBenchmark {
  sectionTitle: string;
  sectionDesc: string;
  cards: AnnualBenchmarkCard[];
  learnTitle: string;
  learnItems: string[];
  boundaryTitle: string;
  boundaryItems: string[];
}

export interface AnnualMonthPoint {
  month: number;
  label: string;
  total: number;
  selected: number;
  domestic: number;
  hk: number;
  overseas: number;
}

export interface AnnualRegionSummary {
  key: MacroRegionKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  group: "cn" | "overseas";
  tone: MacroRegionMeta["tone"];
  total: number;
  share: number;
  selected: number;
  firstParty: number;
  firstPartyRate: number;
  topCategories: Array<{ label: string; share: number }>;
  topTags: Array<{ tag: string; count: number }>;
  sampleItems: AnnualItemCard[];
}

export interface AnnualDimensionItem {
  key: string;
  label: string;
  count: number;
  share: number;
  domestic?: number;
  overseas?: number;
}

export interface AnnualDimensionGroup {
  groupTitle: string;
  groupDesc: string;
  items: AnnualDimensionItem[];
}

export interface AnnualMonthlyReportRef {
  key: string;
  label: string;
  issueNumber: number;
  title: string | null;
  count: number;
}

export interface AnnualQuarterGroup {
  quarter: string;
  label: string;
  total: number;
  milestones: AnnualItemCard[];
}

export interface AnnualArchiveYear {
  year: number;
  finalized: boolean;
  asOfDate: string;
  tracks: Array<{ slug: AnnualSlug; shortName: string; title: string }>;
}

export interface AnnualDetailResponse {
  year: number;
  slug: AnnualSlug;
  region: AnnualRegionFilter;
  title: string;
  headline: string;
  shortName: string;
  tagline: string;
  scopeNote: string;
  finalized: boolean;
  windowLabel: string;
  asOfDate: string;
  availableYears: number[];
  archive: AnnualArchiveYear[];
  siblingTracks: Array<{ slug: AnnualSlug; shortName: string; title: string; totalArticles: number }>;
  kpis: {
    totalArticles: number;
    selectedArticles: number;
    sourcesCount: number;
    firstPartyCount: number;
    firstPartyRate: number;
    domesticCount: number;
    mainlandCount: number;
    hkCount: number;
    twMoCount: number;
    overseasCount: number;
    overseasRate: number;
  };
  industry: AnnualIndustryReport;
  narrative: AnnualNarrative;
  pullQuote: string;
  pillars: AnnualPillar[];
  framework: AnnualFramework;
  benchmark: AnnualBenchmark;
  thirdPartyStatement: string;
  monthly: AnnualMonthPoint[];
  regions: AnnualRegionSummary[];
  dimensions: AnnualDimensionGroup[];
  monthlyReports: AnnualMonthlyReportRef[];
  quarters: AnnualQuarterGroup[];
  highlights: AnnualItemCard[];
}

export interface AnnualItemsResponse {
  year: number;
  slug: AnnualSlug;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: AnnualItemCard[];
}

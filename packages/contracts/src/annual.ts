// Annual observations contract: automatic yearly timeline starting 2026,
// 5 macro-regions (mainland / hk / tw_mo / jp_apac / eu_na), 3 tracks (overview / business / commercial),
// objective third-party framing (zero "official" claims), strict Beijing calendar-year windows, and shared DTOs.
import type { CategoryKey } from "./taxonomy.ts";
import { OVERSEAS_SOURCE_ID_REGEX_SQL } from "./regions.ts";
import {
  HK_SOURCE_ID_REGEX_SQL,
  TW_MO_SOURCE_ID_REGEX_SQL,
  JP_APAC_SOURCE_ID_REGEX_SQL,
  type AnnualEventRegionFilterKey,
} from "./event-region.ts";
import { beijingDate } from "./time.ts";

export { HK_SOURCE_ID_REGEX_SQL, TW_MO_SOURCE_ID_REGEX_SQL, JP_APAC_SOURCE_ID_REGEX_SQL };

/** 统一的 AI 第三方观察免责声明（年报三篇专题共用，前后端同一份文案）。 */
export const ANNUAL_THIRD_PARTY_STATEMENT =
  "MetroHot（OOHForce 欧孚士）为独立第三方城轨行业信息聚合平台。本报告基于平台公开数据库与垂域知识库，由 AI 自动生成客观综述。AI 在此过程中作为第三方信息整理与观察工具，其归纳与参考观点不代表 MetroHot、OOHForce 或任何城轨运营主体、广告经营方、监管机构的立场，亦不构成任何官方结论。受公开信源完整性、披露时效及模型理解能力限制，内容可能存在偏差或遗漏，仅供参考，不构成投资、经营、采购或招商决策建议。事件事实、金额与阶段请以原始来源披露为准，原文版权归各来源所有。";

export const ANNUAL_THIRD_PARTY_SHORT = "本报告由 AI 基于公开数据库与垂域知识库自动生成，AI 作为第三方客观观察，观点与平台运营方立场无关，仅供参考。";

/** 平台采集时间覆盖说明：固定披露在口径区与月度图旁。 */
export const ANNUAL_SAMPLE_COVERAGE_NOTE = "平台自 2026 年 11 月起规模化系统采集，2026 年 1–10 月数据包含部分回溯补充样本，月度收录量差异不代表行业实际发生频率。";

/** 年报 7 区域归属口径说明：按事件发生地分，跨区域全球动态只计入全部区域。 */
export const ANNUAL_REGION_SCOPE_NOTE = "按事件发生地归属 · 跨区域或未明确地点的全球动态仅计入全部区域";

/** 年报 AI 综述生成与展示的最小样本量门槛（低于此数走结构化整理）。 */
export const ANNUAL_AI_MIN_ARTICLES = 30;

export const ANNUAL_START_YEAR = 2026;
/** Beijing calendar month (1-12) when a year's annual observation opens (Dec 1). */
export const ANNUAL_OPEN_MONTH = 12;

export const ANNUAL_SLUGS = ["overview", "business", "commercial"] as const;
export type AnnualSlug = (typeof ANNUAL_SLUGS)[number];

export const MACRO_REGIONS = ["mainland", "hk", "tw_mo", "jp_apac", "eu_na"] as const;
export type MacroRegionKey = (typeof MACRO_REGIONS)[number];

export const ANNUAL_REGION_FILTERS = ["all", "cn", "overseas", ...MACRO_REGIONS, "hk_tw_mo", "europe", "americas", "other"] as const;
export type AnnualRegionFilter = (typeof ANNUAL_REGION_FILTERS)[number];

export const ANNUAL_DEFAULT_REGION: AnnualRegionFilter = "all";
/** 高翔确认的 7 项区域分类标准顺序：全部区域 | 中国内地 | 中国港澳台地区 | 日本及其他亚太地区 | 欧洲 | 美洲 | 其他国家和地区。 */
export const ANNUAL_REPORT_REGION_FILTERS: readonly AnnualRegionFilter[] = [
  "all",
  "mainland",
  "hk_tw_mo",
  "jp_apac",
  "europe",
  "americas",
  "other",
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
    subtitle: "内地各城轨集团、广告与商业经营、建设运营与业绩披露信源（含京港/杭港/港铁深圳合资线）",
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
    label: "台湾及澳门",
    shortLabel: "台湾澳门",
    group: "cn",
    subtitle: "台北、高雄、桃园捷运及澳门轨道交通公开动态",
    tone: "amber",
  },
  jp_apac: {
    key: "jp_apac",
    label: "日本及其他亚太地区",
    shortLabel: "日亚太",
    group: "overseas",
    subtitle: "东京、大阪、名古屋、新加坡、悉尼等亚太城市轨道交通与传媒主体",
    tone: "ok",
  },
  eu_na: {
    key: "eu_na",
    label: "欧美及其他国家和地区",
    shortLabel: "欧美及其他",
    group: "overseas",
    subtitle: "欧洲、美洲及其他未单独分组国家或地区的城轨与交通广告媒体动态",
    tone: "note",
  },
};

export const MACRO_REGION_LIST: readonly MacroRegionMeta[] = MACRO_REGIONS.map((k) => MACRO_REGION_META[k]);

/**
 * Exact PostgreSQL regexes classifying source IDs into 5 macro-regions.
 * Order in SQL CASE WHEN MUST be: HK -> TW_MO -> JP_APAC -> OVERSEAS (eu_na) -> mainland.
 * HK intentionally excludes Mainland MTR joint ventures (web-mtr-bj-*, web-mtrhz-*, web-mtrsz-*, mc-wb-2286367212).
 */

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
  if (filter === "cn") return "中国内地及港澳台地区";
  if (filter === "overseas") return "海外国家和地区";
  if (filter === "hk_tw_mo") return "中国港澳台地区";
  if (filter === "mainland") return "中国内地";
  if (filter === "europe") return "欧洲";
  if (filter === "americas") return "美洲";
  if (filter === "other") return "其他国家和地区";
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
  cn_north: { key: "cn_north", label: "华北片区", shortLabel: "华北", subtitle: "北京、天津、石家庄等华北城市公开动态" },
  cn_northeast: { key: "cn_northeast", label: "东北片区", shortLabel: "东北", subtitle: "哈尔滨、沈阳、大连等东北城市公开动态" },
  cn_east: { key: "cn_east", label: "华东片区", shortLabel: "华东", subtitle: "上海、南京、杭州、青岛等华东城市公开动态" },
  cn_central: { key: "cn_central", label: "华中片区", shortLabel: "华中", subtitle: "武汉、郑州、长沙等华中城市公开动态" },
  cn_south: { key: "cn_south", label: "华南片区", shortLabel: "华南", subtitle: "广州、深圳、佛山、东莞等华南城市公开动态" },
  cn_southwest: { key: "cn_southwest", label: "西南片区", shortLabel: "西南", subtitle: "成都、重庆、贵阳等西南城市公开动态" },
  cn_northwest: { key: "cn_northwest", label: "西北片区", shortLabel: "西北", subtitle: "西安、兰州、乌鲁木齐等西北城市公开动态" },
  mainland: { key: "mainland", label: "内地综合", shortLabel: "内地综合", subtitle: "全国性或未能明确到单一城市的内地公开动态" },
  hk: { key: "hk", label: "中国香港", shortLabel: "香港", subtitle: MACRO_REGION_META.hk.subtitle },
  tw_mo: { key: "tw_mo", label: "台湾及澳门", shortLabel: "台湾澳门", subtitle: MACRO_REGION_META.tw_mo.subtitle },
  jp_apac: { key: "jp_apac", label: "日本及其他亚太地区", shortLabel: "日亚太", subtitle: MACRO_REGION_META.jp_apac.subtitle },
  eu_na: { key: "eu_na", label: "欧美及其他国家和地区", shortLabel: "欧美及其他", subtitle: MACRO_REGION_META.eu_na.subtitle },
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
    shortName: "行业年度观察",
    tagline: "全行业客观年度盘点：从行业全局穿透到车站经营（广告和商业），从内地到海外，从乘客到城市",
    scopeNote: "聚焦全球城市轨道交通动态，核心观察广告媒体与车站商业经营，兼看线网建设、客流运行、政策与主体业绩披露；常规招标、比选与工程设备采购不计入分析样本。",
    categories: null,
    nameForYear: (year) => `${year} 行业年度观察`,
  },
  business: {
    slug: "business",
    shortName: "广告与媒体经营",
    tagline: "以真实事件洞察地铁广告投放、经营模式、媒体产品、场景创新及效果衡量",
    scopeNote: "聚合当年地铁广告投放、媒体产品、代理与经营权交易、刊例与受众效果公开事件；常规工程与屏体硬件采购公告不计入分析样本。",
    categories: ["metro-advertising"],
    nameForYear: (year) => `${year} 广告与媒体经营观察`,
  },
  commercial: {
    slug: "commercial",
    shortName: "车站商业观察",
    tagline: "聚焦车站及车站附属空间内的商铺、自助机具、便民服务、文创快闪与空间运营",
    scopeNote: "仅观察站内及车站附属空间经营事件；不包含 TOD、上盖物业、土地或片区综合开发，也不计入常规招租程序性失败公告。未披露实际业态的招租事件单列，不推测未来经营类型。",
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
  /** 按事件发生地归属的区域键（7 项标准中的子区域或 global 跨区域），卡片地域标据此展示。 */
  eventRegion?: AnnualEventRegionFilterKey;
  /** Original article image, shown with a direct link back to this item. */
  image?: AnnualCaseImage;
}

const BUSINESS_TITLE_RE = new RegExp(ANNUAL_BUSINESS_TITLE_RE_SOURCE, "i");
const TOD_PROJECT_RE = new RegExp(ANNUAL_TOD_PROJECT_RE_SOURCE, "i");

// ---------------------------------------------------------------------------
// Routine tender / procurement exclusion (shared by SQL and in-memory rules)
// ---------------------------------------------------------------------------
// 常规招标、比选、流标澄清与工程/硬件采购不确定性高，不能当作真实已发生经营条件；
// 从年报 KPI、主题案例、事件链、归档检索与 AI 综述输入统一剔除（全站「全部动态」档案仍保留检索）。

/** 程序失败、重招、二次比选等，一律不作为年度分析样本（无商业豁免）。 */
export const ANNUAL_PROCUREMENT_FAIL_RE_SOURCE =
  "(流标|废标|比选失败|比选终止|竞选失败|询价失败|二次比选|二次招标|第二次招标|再次比选|重新比选|重新招标|终止招标|终止比选|中止比选)";

/** 纯招标/比选/候选/澄清类程序公告；有明确经营权或商铺出租动作的商业招租除外。 */
export const ANNUAL_PROCUREMENT_NOTICE_RE_SOURCE =
  "(招标|比选|询比|询价|采购公告|公开采购|采购意向|采购需求|资格预审|竞争性磋商|竞争性谈判|单一来源|候选人公示|中标候选|拟中标公示|评标结果公示|澄清|更正公告|补遗|答疑)";

/** 商业经营权、铺位出租、商业招租类程序公告可保留为经营线索。 */
export const ANNUAL_COMMERCIAL_TENDER_KEEP_RE_SOURCE =
  "(经营权|特许经营|商铺出租|铺位出租|商业招租|商业出租|点位出租)";

/** 工程、车辆、通用物资与媒体硬件采购（即便已中标或签约供货也不进经营分析）。 */
export const ANNUAL_EQUIPMENT_PROCUREMENT_RE_SOURCE =
  "((?:电客车|车辆|列车|信号|供电|接触网|接触轨|通信系统|综合监控|机电|土建|盾构|工程施工|工程总包|建安|监理|勘察|消防|通风|空调|自动扶梯|电梯|站台门|屏蔽门|AFC|售检票|票卡|安检设备|显示屏|LED屏|LED大屏|LED[^，。\n]{0,4}屏|电子屏|广告屏|灯箱|硬件设备|备品备件|备件|耗材|维保|检修|架修|大修|印刷|宣传物料|办公用品)[^\\n]{0,30}(?:招标|比选|询比|询价|采购|中标|候选|成交|合同|标段|标包|供货)|(?:招标|比选|询比|询价|采购|中标候选|候选人公示|中标结果|标段|标包)[^\\n]{0,30}(?:电客车|车辆|信号|供电|接触网|机电|土建|盾构|施工|监理|票卡|显示屏|LED屏|电子屏|灯箱|硬件设备|备件|耗材|维保|检修))";

/** 真实投放动作豁免硬件识别（例如标题同时提到屏体与广告投放）。 */
export const ANNUAL_AD_DELIVERY_KEEP_RE_SOURCE = "(广告投放|广告上刊|广告发布|上刊投放|品牌投放)";

const PROC_FAIL_RE = new RegExp(ANNUAL_PROCUREMENT_FAIL_RE_SOURCE);
const PROC_NOTICE_RE = new RegExp(ANNUAL_PROCUREMENT_NOTICE_RE_SOURCE);
const COMMERCIAL_TENDER_KEEP_RE = new RegExp(ANNUAL_COMMERCIAL_TENDER_KEEP_RE_SOURCE);
const EQUIPMENT_PROC_RE = new RegExp(ANNUAL_EQUIPMENT_PROCUREMENT_RE_SOURCE);
const AD_DELIVERY_KEEP_RE = new RegExp(ANNUAL_AD_DELIVERY_KEEP_RE_SOURCE);

/** True when an item is routine tender/procurement noise excluded from annual analysis samples. */
export function isRoutineAnnualProcurement(title: string | null | undefined): boolean {
  const text = (title ?? "").trim();
  if (!text) return false;
  if (PROC_FAIL_RE.test(text)) return true;
  if (EQUIPMENT_PROC_RE.test(text) && !AD_DELIVERY_KEEP_RE.test(text)) return true;
  if (PROC_NOTICE_RE.test(text) && !COMMERCIAL_TENDER_KEEP_RE.test(text)) return true;
  return false;
}

/** Keep event-level filtering aligned with trackCondition() SQL in the publication layer. */
export function annualItemBelongsToTrack(
  slug: AnnualSlug,
  item: Pick<AnnualItemCard, "title" | "originalTitle" | "summary" | "category" | "tags">,
): boolean {
  if (isRoutineAnnualProcurement(item.title)) return false;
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
  /** 按事件发生地归属的区域键（7 项标准中的子区域或 global 跨区域），卡片地域标据此展示。 */
  eventRegion?: AnnualEventRegionFilterKey;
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
  /** 按事件发生地归属的区域键（7 项标准中的子区域或 global 跨区域），卡片地域标据此展示。 */
  eventRegion?: AnnualEventRegionFilterKey;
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

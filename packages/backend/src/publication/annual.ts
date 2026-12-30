// Dynamic public read layer for「年度观察」(/annual, /annual/:year/:slug).
// Builds industry-first yearly reports from stories/facts/publications: named projects, event-chain stages,
// city evidence and original sources lead; article totals, ratios and monthly counts are appendix metadata only.
// Strict Beijing calendar-year windows start at ANNUAL_START_YEAR (2026) and scale automatically to 2027+.
// Follows the V9 / Guangzhou methodology with objective third-party positioning and no city ranking.
import {
  ANNUAL_AD_DELIVERY_KEEP_RE_SOURCE,
  ANNUAL_AI_MIN_ARTICLES,
  ANNUAL_BUSINESS_TITLE_RE_SOURCE,
  ANNUAL_COMMERCIAL_TENDER_KEEP_RE_SOURCE,
  ANNUAL_DEFAULT_REGION,
  ANNUAL_EQUIPMENT_PROCUREMENT_RE_SOURCE,
  ANNUAL_PROCUREMENT_FAIL_RE_SOURCE,
  ANNUAL_PROCUREMENT_NOTICE_RE_SOURCE,
  ANNUAL_SLUGS,
  ANNUAL_TOD_PROJECT_RE_SOURCE,
  ANNUAL_THIRD_PARTY_STATEMENT,
  ANNUAL_SAMPLE_COVERAGE_NOTE,
  annualItemBelongsToTrack,
  isRoutineAnnualProcurement,
  ANNUAL_PROJECT_STAGE_LABELS,
  ANNUAL_START_YEAR,
  ANNUAL_TRACKS,
  annualAsOfDate,
  annualRegionFilterLabel,
  annualWindow,
  isAnnualFinalized,
  isAnnualOpened,
  isAnnualRegionFilter,
  isAnnualSlug,
  isAnnualYear,
  MACRO_REGION_LIST,
  MACRO_REGION_META,
  MACRO_REGIONS,
  type AnnualArchiveYear,
  type AnnualBenchmark,
  type AnnualCardSummary,
  type AnnualDetailResponse,
  type AnnualDimensionGroup,
  type AnnualDimensionItem,
  type AnnualFramework,
  type AnnualIndustryReport,
  type AnnualIndexResponse,
  type AnnualItemCard,
  type AnnualItemsResponse,
  type AnnualMonthPoint,
  type AnnualMonthlyReportRef,
  type AnnualNarrative,
  type AnnualPillar,
  type AnnualProjectEvent,
  type AnnualQuarterGroup,
  type AnnualRegionFilter,
  type AnnualRegionSummary,
  type AnnualSlug,
  type AnnualYearGroup,
  type MacroRegionKey,
} from "@aihot/contracts/annual";
import {
  classifyAnnualEventRegion,
  eventRegionKeysForFilter,
  eventRegionToMacroRegion,
  EVENT_REGION_DECISION_STEPS,
  type EventRegionCondition,
  type EventRegionKey,
} from "@aihot/contracts/event-region";
import { CATEGORY_LABELS, displayTag, type CategoryKey } from "@aihot/contracts/taxonomy";
import { beijingParts } from "@aihot/contracts/time";
import { sql } from "../db.ts";
import { cached, cachedByKey } from "../lib/cache.ts";
import { matchesCacheScope, registerLocalCacheInvalidator } from "../lib/cache-notify.ts";
import { publicSourceName } from "./rules.ts";
import { promptVersion } from "../editorial/prompts.ts";
import { applyTerminologyFixes } from "../editorial/terminology.ts";
import { browsedCondition } from "./scope.ts";
import { buildAnnualIndustry, type AnnualStoryInput } from "./annual-industry.ts";
import { proxiedImage, proxiedImageSet } from "../media/imgproxy.ts";
import { isNonArticleImage } from "../lib/image-url.ts";

export const ANNUAL_NARRATIVE_PROMPT_VERSION = promptVersion("annual-observation");

export { ANNUAL_THIRD_PARTY_STATEMENT, ANNUAL_THIRD_PARTY_SHORT, ANNUAL_SAMPLE_COVERAGE_NOTE } from "@aihot/contracts/annual";

const NOISE_TAGS = new Set(["其他", "综合", "未分类", "行业动态", "其它", "other"]);

function cleanDisplayTag(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("entity:")) return null;
  const shown = displayTag(trimmed);
  if (!shown || shown.startsWith("entity:") || NOISE_TAGS.has(shown) || NOISE_TAGS.has(shown.toLowerCase())) {
    return null;
  }
  return shown;
}

function macroRegionSql() {
  const er = eventRegionCaseSql();
  return sql`CASE
    WHEN (${er}) = 'mainland' THEN 'mainland'
    WHEN (${er}) = 'hk' THEN 'hk'
    WHEN (${er}) = 'tw_mo' THEN 'tw_mo'
    WHEN (${er}) = 'jp_apac' THEN 'jp_apac'
    ELSE 'eu_na'
  END`;
}

/** SQL twin of isRoutineAnnualProcurement(title) for article-level queries (archive search). */
function routineProcurementExcludedSql() {
  const title = sql`coalesce(p.title, '')`;
  return sql`(${title} !~ ${ANNUAL_PROCUREMENT_FAIL_RE_SOURCE}::text
    AND (${title} !~ ${ANNUAL_EQUIPMENT_PROCUREMENT_RE_SOURCE}::text OR ${title} ~* ${ANNUAL_AD_DELIVERY_KEEP_RE_SOURCE}::text)
    AND (${title} !~ ${ANNUAL_PROCUREMENT_NOTICE_RE_SOURCE}::text OR ${title} ~* ${ANNUAL_COMMERCIAL_TENDER_KEEP_RE_SOURCE}::text))`;
}

function trackCondition(slug: AnnualSlug) {
  const base = trackBaseCondition(slug);
  return sql`(${routineProcurementExcludedSql()} AND ${base})`;
}

function trackBaseCondition(slug: AnnualSlug) {
  if (slug === "overview") return sql`TRUE`;
  if (slug === "business") {
    return sql`(
      p.category = 'metro-advertising'
      OR (
        p.category IS DISTINCT FROM 'station-retail'
        AND p.category IS DISTINCT FROM 'tod-development'
        AND (
          '地铁广告' = ANY(p.tags)
          OR coalesce(p.title, '') ~* ${ANNUAL_BUSINESS_TITLE_RE_SOURCE}::text
          OR coalesce(p.original_title, '') ~* ${ANNUAL_BUSINESS_TITLE_RE_SOURCE}::text
        )
      )
    )`;
  }
  return sql`(
    p.category = 'station-retail'
    AND NOT concat_ws(' ', p.title, p.original_title, p.summary) ~* ${ANNUAL_TOD_PROJECT_RE_SOURCE}::text
  )`;
}

function joinAnd(parts: ReturnType<typeof sql>[]): ReturnType<typeof sql> {
  return parts.reduce((acc, cur) => sql`(${acc} AND ${cur})`);
}

function stepConditionSql(cond: EventRegionCondition): ReturnType<typeof sql> {
  const col = cond.field === "title"
    ? sql`(coalesce(p.title, '') || E'\n' || coalesce(p.original_title, ''))`
    : cond.field === "tags"
      ? sql`coalesce(array_to_string(p.tags, ','), '')`
      : sql`coalesce(p.source_id, '')`;
  return cond.negate ? sql`${col} !~* ${cond.pattern}::text` : sql`${col} ~* ${cond.pattern}::text`;
}

/** SQL twin of classifyAnnualEventRegion, built from the exact same EVENT_REGION_DECISION_STEPS table. */
function eventRegionCaseSql(): ReturnType<typeof sql> {
  const body = EVENT_REGION_DECISION_STEPS.reduce((acc, step) => {
    const cond = step.all.length ? joinAnd(step.all.map(stepConditionSql)) : sql`TRUE`;
    return sql`${acc} WHEN ${cond} THEN ${step.then}`;
  }, sql`CASE`);
  return sql`(${body} ELSE 'global' END)`;
}

export interface AnnualFilterCandidate {
  source_id: string;
  title: string;
  original_title: string | null;
  tags: string[] | null;
}

export function matchesAnnualRegionFilter(row: AnnualFilterCandidate, filter: AnnualRegionFilter): boolean {
  const allowed = eventRegionKeysForFilter(filter);
  if (!allowed) return true;
  const key = classifyAnnualEventRegion({
    sourceId: row.source_id,
    title: row.title,
    originalTitle: row.original_title,
    tags: row.tags,
  });
  return allowed.includes(key);
}

interface CorpusRow extends RawItemRow {
  tags: string[];
  macroRegion: MacroRegionKey;
  eventRegion: EventRegionKey;
  isOverseas: boolean;
  beijingMonth: number;
  beijingQuarter: number;
  publishedMs: number;
  inBusiness: boolean;
  inCommercial: boolean;
  cleanTags: string[];
}

function matchesTrack(row: CorpusRow, slug: AnnualSlug): boolean {
  if (isRoutineAnnualProcurement(row.title)) return false;
  if (slug === "overview") return true;
  return slug === "business" ? row.inBusiness : row.inCommercial;
}

function compareSampleOrder(a: CorpusRow, b: CorpusRow): number {
  if (a.selected !== b.selected) return Number(b.selected) - Number(a.selected);
  if (a.first_party !== b.first_party) return Number(b.first_party) - Number(a.first_party);
  const scoreDiff = Number(b.score ?? 0) - Number(a.score ?? 0);
  if (scoreDiff !== 0) return scoreDiff;
  return b.publishedMs - a.publishedMs;
}

function regionFilterCondition(filter: AnnualRegionFilter) {
  const allowed = eventRegionKeysForFilter(filter);
  if (!allowed) return sql`TRUE`;
  return sql`(${eventRegionCaseSql()}) = ANY(${allowed}::text[])`;
}

function scopedCondition(slug: AnnualSlug, region: AnnualRegionFilter) {
  return sql`(${trackCondition(slug)} AND ${regionFilterCondition(region)})`;
}

function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

interface RawItemRow {
  id: string;
  title: string;
  original_title: string | null;
  summary: string | null;
  reason: string | null;
  source_id: string;
  source_name: string;
  url: string;
  category: string | null;
  tags: string[] | null;
  score: string | number | null;
  selected: boolean;
  first_party: boolean;
  published_at: Date;
  macro_region?: string;
  cover?: { url?: unknown; width?: unknown; height?: unknown; alt?: unknown } | null;
  media?: Array<{ kind?: unknown; url?: unknown; width?: unknown; height?: unknown; alt?: unknown }> | null;
  stripped_images?: string[] | null;
}

interface RawStoryItemRow extends RawItemRow {
  story_public_id: string;
  story_title: string;
  story_digest: string | null;
}

function annualImageForRow(r: RawItemRow): AnnualItemCard["image"] {
  const stripped = new Set((r.stripped_images ?? []).map((url) => url.trim()));
  const positiveNumber = (value: unknown) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const candidates = [
    ...(Array.isArray(r.media) ? r.media : []).filter((entry) => entry.kind === "image"),
    ...(r.cover ? [r.cover] : []),
  ].flatMap((entry) => {
    const url = typeof entry.url === "string" ? entry.url.trim() : "";
    if (!/^https?:\/\//i.test(url) || stripped.has(url)) return [];
    const width = positiveNumber(entry.width);
    const height = positiveNumber(entry.height);
    if (isNonArticleImage(url, width?.toString(), height?.toString())) return [];
    try {
      const path = new URL(url).pathname;
      if (/\.svg$/i.test(path) || /(?:^|[\/_-])(?:logo|icon|qrcode|qr-code|placeholder|avatar)(?:[\/_.-]|$)/i.test(path)) return [];
    } catch {
      return [];
    }
    return [{ url, width, height, alt: typeof entry.alt === "string" ? entry.alt.trim() : "" }];
  }).sort((a, b) => Number((b.width ?? 0) >= 480) - Number((a.width ?? 0) >= 480));
  const candidate = candidates[0];
  if (!candidate) return undefined;
  const src = proxiedImage(candidate.url, "card");
  if (!src) return undefined;
  return {
    src,
    srcSet: proxiedImageSet(candidate.url, "card"),
    alt: candidate.alt || `${r.title}（原文配图）`,
    width: candidate.width,
    height: candidate.height,
  };
}

function classifyAnnualEventRegionFilterKeySafe(r: RawItemRow) {
  const key = classifyAnnualEventRegion({
    sourceId: r.source_id, title: r.title, originalTitle: r.original_title, tags: r.tags,
  });
  return key === "hk" || key === "tw_mo" ? "hk_tw_mo" : key;
}

function rowToItemCard(r: RawItemRow): AnnualItemCard {
  const tags = (r.tags ?? [])
    .map((t) => cleanDisplayTag(t))
    .filter((t): t is string => t !== null)
    .slice(0, 4);
  const image = annualImageForRow(r);
  return {
    id: r.id,
    title: applyTerminologyFixes(r.title),
    originalTitle: r.original_title,
    summary: r.summary ? applyTerminologyFixes(r.summary) : null,
    reason: r.selected && r.reason ? applyTerminologyFixes(r.reason) : null,
    sourceId: r.source_id,
    sourceName: publicSourceName(r.source_name),
    url: r.url,
    category: r.category,
    tags,
    entityIds: (r.tags ?? []).flatMap((tag) => tag.startsWith("entity:") ? [tag.slice(7)] : []).slice(0, 8),
    score: r.score === null || r.score === undefined ? null : Math.round(Number(r.score)),
    selected: Boolean(r.selected),
    firstParty: Boolean(r.first_party),
    publishedAt: r.published_at instanceof Date ? r.published_at.toISOString() : String(r.published_at),
    macroRegion: eventRegionToMacroRegion(classifyAnnualEventRegion({
      sourceId: r.source_id, title: r.title, originalTitle: r.original_title, tags: r.tags,
    })),
    eventRegion: classifyAnnualEventRegionFilterKeySafe(r),
    ...(image ? { image } : {}),
  };
}

interface SavedNarrativeRow {
  year: number;
  slug: string;
  region: string;
  content: Record<string, unknown>;
  model: string | null;
  updated_at: Date;
}

function isMissingTableError(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && (err as { code?: string }).code === "42P01");
}

async function readSavedNarratives(year?: number): Promise<SavedNarrativeRow[]> {
  try {
    if (year !== undefined) {
      return await sql<SavedNarrativeRow[]>`
        SELECT year, slug, region, content, model, updated_at
        FROM annual_observations WHERE year = ${year} AND prompt_version = ${ANNUAL_NARRATIVE_PROMPT_VERSION}`;
    }
    return await sql<SavedNarrativeRow[]>`
      SELECT year, slug, region, content, model, updated_at
      FROM annual_observations WHERE prompt_version = ${ANNUAL_NARRATIVE_PROMPT_VERSION} ORDER BY year DESC, slug, region`;
  } catch (err) {
    if (isMissingTableError(err)) return [];
    throw err;
  }
}

function parseSavedNarrative(row: SavedNarrativeRow | undefined): AnnualNarrative | null {
  if (!row || !row.content || typeof row.content !== "object") return null;
  const c = row.content as Partial<AnnualNarrative>;
  if (!c.executiveSummary || !c.thesis || !Array.isArray(c.trends) || c.trends.length === 0) return null;
  // Count-only narratives predate the industry evidence model and must not override project-based reporting.
  if (c.trends.some((trend) => !Array.isArray(trend.caseIds) || trend.caseIds.length === 0)) return null;
  const validRegions = new Set<string>(MACRO_REGIONS);
  return {
    mode: "ai",
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
    model: row.model,
    executiveSummary: String(c.executiveSummary),
    thesis: String(c.thesis),
    trends: c.trends.slice(0, 6).map((t) => ({
      title: String(t.title ?? ""),
      badge: String(t.badge ?? "观察"),
      question: String(t.question ?? t.title ?? ""),
      summary: String(t.summary ?? ""),
      evidence: String(t.evidence ?? ""),
      boundary: String(t.boundary ?? ""),
      caseIds: (Array.isArray(t.caseIds) ? t.caseIds : []).map(String).slice(0, 4),
    })),
    regionalComparisons: (Array.isArray(c.regionalComparisons) ? c.regionalComparisons : []).slice(0, 4).map((rc) => ({
      title: String(rc.title ?? ""),
      summary: String(rc.summary ?? ""),
      focusRegions: (Array.isArray(rc.focusRegions) ? rc.focusRegions : [])
        .filter((k): k is MacroRegionKey => typeof k === "string" && validRegions.has(k)),
    })),
    observedSignals: (Array.isArray(c.observedSignals) ? c.observedSignals : []).map(String).slice(0, 6),
    ...(typeof c.expertAssessment === "string" && c.expertAssessment.trim() ? { expertAssessment: c.expertAssessment } : {}),
    ...(Array.isArray(c.recommendations) ? {
      recommendations: c.recommendations.slice(0, 4).map((recommendation) => ({
        title: String(recommendation.title ?? ""),
        advice: String(recommendation.advice ?? ""),
        rationale: String(recommendation.rationale ?? ""),
        caseIds: (Array.isArray(recommendation.caseIds) ? recommendation.caseIds : []).map(String).slice(0, 4),
      })),
    } : {}),
    ...(Array.isArray(c.featuredEvents) ? {
      featuredEvents: c.featuredEvents
        .filter((item): item is { eventId: string; reason: string } =>
          Boolean(item && typeof item === "object" && typeof item.eventId === "string" && typeof item.reason === "string" && item.eventId.trim() && item.reason.trim()))
        .slice(0, 5)
        .map((item) => ({ eventId: item.eventId.trim(), reason: item.reason.trim() })),
    } : {}),
    boundaries: (Array.isArray(c.boundaries) ? c.boundaries : []).map(String).slice(0, 6),
  };
}

/** Discover all opened annual years (>= 2026, opened on Dec 1 Beijing time), sorted DESC. */
export async function discoverAnnualYears(now = new Date()): Promise<number[]> {
  const currentYear = beijingParts(now).year;
  const minYear = ANNUAL_START_YEAR;
  const startBound = annualWindow(minYear).start;
  const rows = await sql<{ yr: number }[]>`
    SELECT DISTINCT EXTRACT(YEAR FROM p.published_at AT TIME ZONE 'Asia/Shanghai')::int AS yr
    FROM publications p
    WHERE ${browsedCondition(now)}
      AND p.published_at IS NOT NULL
      AND p.published_at >= ${startBound}
    ORDER BY 1 DESC`;
  const years = new Set<number>();
  if (isAnnualOpened(currentYear, now)) years.add(currentYear);
  for (const r of rows) {
    if (r.yr <= currentYear && isAnnualOpened(r.yr, now)) years.add(r.yr);
  }
  return [...years].sort((a, b) => b - a);
}

// ---------------------------------------------------------------------------
// Dimension definitions (pure SQL expressions for business & commercial tracks)
// ---------------------------------------------------------------------------

interface DimensionRule {
  key: string;
  label: string;
  pattern: string;
}

const BUSINESS_FORMAT_RULES: readonly DimensionRule[] = [
  { key: "lightbox", label: "灯箱与传统平面", pattern: "(灯箱|看板|海报|墙贴|平面媒体|lightbox|poster|static)" },
  { key: "digital", label: "数字屏与 DOOH", pattern: "(数字屏|电子屏|LED|LCD|大屏|DOOH|デジタル|サイネージ|digital\\s*screen)" },
  { key: "station_takeover", label: "站厅与主题车站", pattern: "(主题站|包站|站厅|通道|快闪展|ブランドスペース|takeover|domination)" },
  { key: "train_wrap", label: "车身与主题列车", pattern: "(车身|主题列车|专列|拉手|扶手|中吊り|車両|wrap|livery)" },
  { key: "pis_audio", label: "PIS 车载屏与语音", pattern: "(PIS|车载屏|语音播报|报站|广播|audio)" },
  { key: "programmatic_ai", label: "程序化与 AI 投放", pattern: "(程序化|AI投放|数据闭环|归因|精准投放|自助投放|programmatic|rtb|data[- ]?driven)" },
];

const COMMERCIAL_THEME_RULES: readonly DimensionRule[] = [
  { key: "retail_shop", label: "站内零售与商铺", pattern: "(商铺|铺位|便利店|餐饮|咖啡|零售|駅ナカ|エキナカ|retail|shop|store|kiosk)" },
  { key: "convenience", label: "便民与出行+", pattern: "(便民|临时进站|行李寄存|寄存柜|充电|共享|自助设备|locker|vending|service)" },
  { key: "culture_popup", label: "文创与快闪体验", pattern: "(文创|快闪|IP|联名|市集|展览|pop[- ]?up|exhibition|merch)" },
  { key: "leasing_biz", label: "商业招租与招商", pattern: "(招租|招商|租赁|特许经营|经营权|テナント|leasing|concession|tender|rfp)" },
  { key: "digital_member", label: "数字商业与会员", pattern: "(会员|小程序|积分|核销|生态|本地生活|アプリ|membership|loyalty|app)" },
];

const BUSINESS_STAGE_RULES: readonly DimensionRule[] = [
  { key: "tender", label: "招商与招标", pattern: "(招标|招商|询价|挂牌|竞拍|征集|公开募集|tender|rfp|bid|solicitation)" },
  { key: "award", label: "候选与中标", pattern: "(中标|候选|成交|签约|续约|award|contract\\s+win|signed|renew)" },
  { key: "launch", label: "上线与执行", pattern: "(上线|发布|推出|亮相|投放|启用|开刊|launch|rollout|unveil|deploy)" },
  { key: "policy_report", label: "业绩与规范", pattern: "(财报|年报|业绩|治理|规范|政策|刊例|ガイド|report|results|policy|regulation)" },
];

const COMMERCIAL_STAGE_RULES: readonly DimensionRule[] = [
  { key: "leasing", label: "招租与招商", pattern: "(招租|招商|招标|出租|公开募集|leasing|tender|rfp)" },
  { key: "award", label: "签约与中标", pattern: "(签约|中标|成交|入驻|引入|signed|award|deal)" },
  { key: "open", label: "开业与上线", pattern: "(开业|启用|开幕|试运营|落地|亮相|open|launch|debut)" },
  { key: "plan_report", label: "规划与业绩", pattern: "(规划|财报|年报|业绩|改造|升级|plan|report|results|renovat)" },
];

interface CompiledDimensionRule {
  key: string;
  label: string;
  regex: RegExp;
}

function compileRules(rules: readonly DimensionRule[]): CompiledDimensionRule[] {
  return rules.map((rule) => ({ key: rule.key, label: rule.label, regex: new RegExp(rule.pattern, "i") }));
}

function computeRuleDimensions(
  groupTitle: string,
  groupDesc: string,
  rules: readonly CompiledDimensionRule[],
  rows: readonly CorpusRow[],
  total: number,
): AnnualDimensionGroup {
  const counts = rules.map(() => ({ cnt: 0, domestic: 0, overseas: 0 }));
  for (const row of rows) {
    const title = row.title;
    const orig = row.original_title ?? "";
    const summary = row.summary ?? "";
    for (let i = 0; i < rules.length; i++) {
      const re = rules[i]!.regex;
      if (re.test(title) || re.test(orig) || re.test(summary)) {
        const entry = counts[i]!;
        entry.cnt += 1;
        if (row.isOverseas) entry.overseas += 1;
        else entry.domestic += 1;
      }
    }
  }
  const items: AnnualDimensionItem[] = rules
    .map((rule, i) => ({
      key: rule.key,
      label: rule.label,
      count: counts[i]!.cnt,
      share: pct(counts[i]!.cnt, total),
      domestic: counts[i]!.domestic,
      overseas: counts[i]!.overseas,
    }))
    .sort((a, b) => b.count - a.count);
  return { groupTitle, groupDesc, items };
}

const COMPILED_BUSINESS_FORMAT_RULES = compileRules(BUSINESS_FORMAT_RULES);
const COMPILED_BUSINESS_STAGE_RULES = compileRules(BUSINESS_STAGE_RULES);
const COMPILED_COMMERCIAL_THEME_RULES = compileRules(COMMERCIAL_THEME_RULES);
const COMPILED_COMMERCIAL_STAGE_RULES = compileRules(COMMERCIAL_STAGE_RULES);

// ---------------------------------------------------------------------------
// Guangzhou / V9 methodology frameworks (industry-general, zero single-city bias)
// ---------------------------------------------------------------------------

function buildMethodologyFramework(slug: AnnualSlug): {
  headline: string;
  pullQuote: string;
  pillars: AnnualPillar[];
  framework: AnnualFramework;
  thirdPartyStatement: string;
} {
  if (slug === "business") {
    const pillars: AnnualPillar[] = [
      { kicker: "01", title: "资源透明", desc: "观察点位位置、规格、状态与刊例口径如何在公开材料中呈现。" },
      { kicker: "02", title: "产品标准", desc: "观察物理点位如何被组合为场景产品、数字联播与跨线产品包。" },
      { kicker: "03", title: "价格清晰", desc: "区分刊例、采购限价、成交价与代理额度，不混用价格口径。" },
      { kicker: "04", title: "数据闭环", desc: "区分触达、互动、到店与销售关联，保留测量模型与归因边界。" },
    ];
    return {
      headline: "从资源、产品、交易与履约拆解媒体经营。",
      pullQuote: "招商、候选、中标、签约、上线与验收各自成链，资源形态、报价口径与履约记录分项呈现。",
      pillars,
      framework: {
        sectionTitle: "经营体系观察框架：资源、产品、交易与履约",
        sectionDesc: "按八项能力坐标归类全年广告经营案例，帮助从资源组织看到履约闭环。",
        pillarsTitle: "经营体系的四个观察维度",
        pillars,
        capabilitiesTitle: "八项经营能力与年度对应案例",
        capabilities: [
          { num: "01", tag: "资源治理", title: "资源与经营权边界", desc: "观察点位、资源包、经营期限、代理关系及公告状态如何在公开材料中表达。" },
          { num: "02", tag: "产品设计", title: "媒体产品与场景组合", desc: "观察数字屏、主题站、列车与其他点位如何组合为具体投放产品。" },
          { num: "03", tag: "价格交易", title: "报价与交易机制", desc: "区分刊例、采购限价、成交价格、代理额度和程序化交易等不同公开口径。" },
          { num: "04", tag: "销售客户", title: "客户与合作方式", desc: "记录品牌、代理、媒体主体与平台在公开案例中的合作角色。" },
          { num: "05", tag: "数据闭环", title: "受众与效果证据", desc: "区分曝光、客流、互动、到店与销售关联，保留指标归属和测量边界。" },
          { num: "06", tag: "技术环节", title: "数字化与自动化环节", desc: "观察数字联播、程序化购买、受众测量与内容执行在真实事件中的应用。" },
          { num: "07", tag: "组织协同", title: "合同与履约协同", desc: "通过招商、候选、签约、上线和验收材料还原事件协同节点。" },
          { num: "08", tag: "公共价值", title: "公共空间与内容治理", desc: "记录广告密度、内容审核、乘客体验与环境要求等公开治理事件。" },
        ],
        dualPanels: {
          leftTitle: "经营前端：案例观察维度",
          leftItems: [
            "资源与客群：公开材料如何描述点位、线路、站点、受众与资源状态。",
            "产品与方案：媒体形态、内容主题、投放周期和合作角色如何组合。",
            "交易与价格：公开采购、代理、刊例、成交和程序化机制分别采用什么口径。",
          ],
          rightTitle: "经营中后台：案例观察维度",
          rightItems: [
            "排期与合规：上线、下刊、内容审核和公共空间要求如何被披露。",
            "监播与履约：公开材料是否记录实际投放、验收、效果反馈或合同执行。",
            "复盘与归因：曝光、互动、到店和销售指标分别来自谁、采用什么测量口径。",
          ],
          principleTitle: "方法框架与实际经营现状分开。",
          principleBody: "八项能力与经营链是年度案例的分析坐标，不代表某一城市或企业的组织架构；事实等级仍回到每个事件的原始材料。",
        },
        flowTitle: "经营链观察坐标（6 个环节）",
        flowSteps: [
          { label: "资源台账", sub: "点位、期限与状态" },
          { label: "产品打包", sub: "形态、内容与组合" },
          { label: "报价交易", sub: "刊例、报价与成交" },
          { label: "排期上刊与履约", sub: "合同与执行节点", core: true },
          { label: "监播核验", sub: "投放、验收与反馈" },
          { label: "复盘与复投", sub: "指标与归因边界" },
        ],
      },
      thirdPartyStatement: ANNUAL_THIRD_PARTY_STATEMENT,
    };
  }

  if (slug === "commercial") {
    const pillars: AnnualPillar[] = [
      { kicker: "01", title: "乘客需求", desc: "观察通勤、文旅、餐饮与便民服务等非交通需求如何进入车站商业。" },
      { kicker: "02", title: "车站场景", desc: "观察站内零售、便民服务、文创内容与地下商业如何使用车站空间。" },
      { kicker: "03", title: "站点差异", desc: "按事件所在地、周边业态与具体空间条件理解商业组合，不作城市排名。" },
      { kicker: "04", title: "数据边界", desc: "区分客流、进店、核销与复购，不把客流直接解释为商业转化。" },
    ];
    return {
      headline: "从站内消费、便民服务与空间运营拆解车站商业。",
      pullQuote: "车站商业聚焦空间、业态、服务与执行阶段，各类事件事实按原始披露口径呈现。",
      pillars,
      framework: {
        sectionTitle: "车站商业观察框架：“出行+消费”与空间经营",
        sectionDesc: "按车站场景、商业业态与事件节点归纳全年案例，聚焦站内及附属空间经营。",
        pillarsTitle: "车站商业的四个观察维度",
        pillars,
        capabilitiesTitle: "八项商业经营能力与年度对应案例",
        capabilities: [
          { num: "01", tag: "车站场景", title: "新站与存量空间", desc: "区分新线开通、枢纽焕新与既有商业空间调整的不同事件背景。" },
          { num: "02", tag: "车站日常", title: "高频生活服务", desc: "观察餐饮、零售、导视与便民服务如何进入日常出行场景。" },
          { num: "03", tag: "乘客需求", title: "多目的出行需求", desc: "记录通勤、文旅、娱乐与本地生活等需求在公开事件中的体现。" },
          { num: "04", tag: "出行+便民", title: "便民服务入口", desc: "覆盖临时进站、行李寄存、充电与自助设施等具体服务节点。" },
          { num: "05", tag: "出行+消费", title: "零售与文创联动", desc: "观察餐饮零售、主题快闪、IP 联名与地铁文创的组合方式。" },
          { num: "06", tag: "空间边界", title: "站内商业与开发边界", desc: "只观察站内及车站附属空间经营；TOD、上盖物业和土地综合开发不纳入本专题。" },
          { num: "07", tag: "铺位全周期", title: "招商、签约与开业", desc: "按公开材料分别记录铺位招租、品牌签约、开业与运营调整。" },
          { num: "08", tag: "安全与边界", title: "商业密度与通行约束", desc: "保留消防、通行、空间改造与公共安全等事件边界。" },
        ],
        dualPanels: {
          leftTitle: "供需两侧：案例观察维度",
          leftItems: [
            "商业主体：业主、承租方、品牌与运营方在事件中分别承担什么角色。",
            "乘客服务：餐饮零售、便民设施、文创内容与出行需求如何组合。",
            "空间联动：站内导视、广告、快闪与线上入口如何出现在同一事件。",
          ],
          rightTitle: "数据与事件：案例观察维度",
          rightItems: [
            "站点与事件范围：区分单站、线网、地下街和跨城事件，不混入上盖物业或片区开发。",
            "经营指标边界：客流、租金、合同额、进店、核销与复购不相互替代。",
            "事件执行节点：招租、签约、开业、运营调整与效果反馈分别记录。",
          ],
          principleTitle: "商业事实、方法框架与经营判断分开。",
          principleBody: "本节只提供车站商业的分析坐标；具体事件是否改善体验或经营结果，仍以对应主体的公开材料与其统计口径为准。",
        },
        flowTitle: "车站商业事件观察链（6 个环节）",
        flowSteps: [
          { label: "空间与主体", sub: "铺位、资产与角色" },
          { label: "站点与需求", sub: "位置、场景与人群" },
          { label: "业态与产品", sub: "零售、服务与内容" },
          { label: "招商与开业", sub: "事件核心节点", core: true },
          { label: "运营与核销", sub: "实际执行与指标" },
          { label: "调整与反馈", sub: "空间与业态变化" },
        ],
      },
      thirdPartyStatement: ANNUAL_THIRD_PARTY_STATEMENT,
    };
  }

  const pillars: AnnualPillar[] = [
    { kicker: "01", title: "线网与供给", desc: "追踪新线开通、枢纽改造与建设批复节奏，还原年度供给脉络。" },
    { kicker: "02", title: "客流与效率", desc: "聚焦客流变化、运力组织与安全治理，衡量行业真实运行底座。" },
    { kicker: "03", title: "经营与拓展", desc: "对照广告媒体、车站商业与资源经营的经营动作（三条曲线分别按口径呈现）。" },
    { kicker: "04", title: "跨区域对标", desc: "以统一口径对比中国内地、中国港澳台地区、日本及其他亚太地区、欧洲、美洲及其他国家和地区（跨区域全球动态单列于全部区域）。" },
  ];
  return {
    headline: "把建设、运营与多元经营放进同一观察坐标系。",
    pullQuote: "在同一自然年内，按统一区域与阶段口径梳理全球城轨公开动态的结构与差异。",
    pillars,
    framework: {
      sectionTitle: "行业观察方法论：六维全景与跨区域坐标系",
      sectionDesc: "以统一分类与跨区域对照坐标，还原全年城轨线网建设、客流运行与非票务业务与资源经营事实。",
      pillarsTitle: "年度观察四大维度",
      pillars,
      capabilitiesTitle: "全行业观察 6 项核心议题",
      capabilities: [
        { num: "01", tag: "线网建设", title: "新线开通与存量更新", desc: "跟踪规划批复、在建节点、通车里程与既有线信号/车辆升级节奏。" },
        { num: "02", tag: "运营安全", title: "安全韧性与服务品质", desc: "记录运行效率、应急治理、无障碍改造与乘客出行体验改善举措。" },
        { num: "03", tag: "客流与收益", title: "客流结构与票务压力", desc: "关注通勤与文旅结构变化，以及运营补贴与票务收入平衡议题。" },
        { num: "04", tag: "业绩披露", title: "透明披露与财务韧性", desc: "汇总上市主体业绩报告与经营指标，观察非票务业务对利润的支撑。" },
        { num: "05", tag: "非票务", title: "广告、商业与资源经营", desc: "衔接「广告与媒体经营」与「车站商业观察」，跟踪非票务业务与资源经营的实际动作。" },
        { num: "06", tag: "政策与技术", title: "治理规范与数智化转型", desc: "监测行业标准、环保低碳、AI 运维及跨区域数字化合作进展。" },
      ],
      dualPanels: {
        leftTitle: "跨周期观察维度",
        leftItems: [
          "新增供给：规划、批复、建设、开通与验收分别记录，不以规划代替投运。",
          "存量运营：运力、客流、安全、服务与设施更新按具体场景呈现。",
          "非票务业务与资源经营：广告、站内商业、出行服务与物业资源分别按其口径与指标拆分。",
        ],
        rightTitle: "跨区域对照口径",
        rightItems: [
          "中国内地：多城事件并列呈现，不按报道量推断城市或运营商实力。",
          "中国香港：港铁及香港本地材料独立归类，内地合资线仍计入中国内地。",
          "海外国家与地区（日本及其他亚太地区、欧洲、美洲、其他国家和地区）按各自背景、财年和披露制度阅读。",
        ],
        principleTitle: "第三方观察原则：先对齐口径，再讨论趋势。",
        principleBody: "不同国家和地区的统计制度、语种信源与披露习惯存在客观差异；本平台坚持保留原发链接与证据等级，不做主观排行榜。",
      },
      flowTitle: "城轨行业运转主链（5 个关键环节）",
      flowSteps: [
        { label: "规划与批复", sub: "线网增量与政策立项" },
        { label: "建设与开通", sub: "工程节点与新线投运" },
        { label: "客流与安全运营", sub: "运力调度与服务底座" },
        { label: "广告与商业经营", sub: "非票务业务核心观察面", core: true },
        { label: "财报披露与更新", sub: "经营验证与存量焕新" },
      ],
    },
    thirdPartyStatement: ANNUAL_THIRD_PARTY_STATEMENT,

  };
}

function buildCrossMarketBenchmark(slug: AnnualSlug, events: AnnualProjectEvent[]): AnnualBenchmark {
  const ranked = [...events].sort((a, b) => {
    const selected = Number(b.representativeItem.selected) - Number(a.representativeItem.selected);
    if (selected) return selected;
    const firstParty = Number(b.representativeItem.firstParty) - Number(a.representativeItem.firstParty);
    if (firstParty) return firstParty;
    return (b.representativeItem.score ?? 0) - (a.representativeItem.score ?? 0);
  });
  const chosen: AnnualProjectEvent[] = [];
  const take = (event: AnnualProjectEvent | undefined) => {
    if (event && !chosen.some((item) => item.id === event.id)) chosen.push(event);
  };
  take(ranked.find((event) => event.macroRegion === "mainland"));
  take(ranked.find((event) => event.macroRegion === "hk"));
  take(ranked.find((event) => event.macroRegion === "jp_apac" || event.macroRegion === "eu_na"));
  for (const event of ranked) {
    if (chosen.length >= 3) break;
    take(event);
  }
  const cards = chosen.slice(0, 3).map((event) => ({
    tag: `${MACRO_REGION_META[event.macroRegion].shortLabel} · ${event.city ?? "区域样本"}`,
    title: event.subject,
    metricLabel: "年度公开路径",
    metricValue: event.topicLabel,
    summary: event.fact,
    regionKeys: [event.macroRegion],
    eventId: event.id,
    sampleItem: event.representativeItem,
  }));
  const titleBySlug: Record<AnnualSlug, string> = {
    overview: "具名主体与区域事件路径",
    business: "从公开事件，看媒体经营主体路径",
    commercial: "从公开事件，看车站商业运营路径",
  };
  return {
    sectionTitle: titleBySlug[slug],
    sectionDesc: "以具名主体和真实事件为对照单位，呈现其业务议题、事件阶段与公开表达；不以报道量或区域占比推导经营优劣。",
    cards,
    learnTitle: "事件事实与报道阶段",
    learnItems: chosen.slice(0, 3).map((event) => `${event.subject}：《${event.title}》；公开材料记录的阶段为${event.reportedStages.map((stage) => ANNUAL_PROJECT_STAGE_LABELS[stage]).join("、")}。`),
    boundaryTitle: "路径对标的阅读边界",
    boundaryItems: [
      "各主体的经营周期、合同关系、披露义务与原始材料不同，路径并列不等于模式排名。",
      "企业自述的曝光、客流、销售或受众指标按原口径保留，不视为独立审计结论。",
      "不同自然年、财年和事件执行期不混写；案例中的金额与效果数字只用于对应事件。",
    ],
  };
}

// ---------------------------------------------------------------------------
// Deterministic analytical data-summary narrative (leads with industry findings!)
// ---------------------------------------------------------------------------

function buildDataDrivenNarrative(args: {
  year: number;
  slug: AnnualSlug;
  finalized: boolean;
  asOfDate: string;
  industry: AnnualIndustryReport;
  updatedAt: string;
  region: AnnualRegionFilter;
}): AnnualNarrative {
  const { year, slug, finalized, asOfDate, industry, updatedAt, region } = args;
  const events = new Map(industry.events.map((event) => [event.id, event]));
  const statusText = finalized ? "全年已定格" : `截至 ${asOfDate}`;
  const thesisBySlug: Record<AnnualSlug, string> = {
    overview: "从线网开通与票价调整、广告媒体经营和车站商业动作，回看行业一年的公开事实。",
    business: "从经营权、媒体产品、受众数据与公共空间治理，回看地铁广告经营。",
    commercial: "从站内零售、便民服务、文创内容与商铺空间运营，回看车站商业。",
  };

  const trends = industry.themes.slice(0, 6).map((theme) => {
    const cases = theme.eventIds.flatMap((id) => events.get(id) ?? []).slice(0, 3);
    return {
      title: theme.title,
      badge: "年度信号",
      question: theme.question,
      summary: theme.summary,
      evidence: cases.map((event) => {
        const place = event.city ?? MACRO_REGION_META[event.macroRegion].label;
        return `《${event.title}》（${place}，${event.lastReportedAt.slice(0, 10)}）`;
      }).join("；"),
      boundary: theme.boundary,
      caseIds: cases.map((event) => event.id),
    };
  });

  const featured = industry.featuredEventIds.flatMap((id) => events.get(id) ?? []);
  const themeNames = industry.themes.slice(0, 4).map((theme) => theme.title).join("、");
  const leadNames = featured.slice(0, 2).map((event) => `${event.subject}的《${event.title}》`).join("、");
  const executiveSummary = `${year} 年（${statusText}）的公开行业事件涉及${themeNames || "行业经营与公共动态"}。${leadNames ? `${leadNames}等具名事件构成本次观察的主要案例。` : ""}报告按事件链、报道阶段与原始出处组织材料，不以平台收录量替代行业事实。`;

  const comparison = (title: string, regionKeys: MacroRegionKey[]) => {
    const cases = industry.events.filter((event) => regionKeys.includes(event.macroRegion)).slice(0, 4);
    if (!cases.length) return null;
    const coveredRegions = [...new Set(cases.map((event) => event.macroRegion))];
    return {
      title,
      summary: cases.map((event) => `${event.subject}：《${event.title}》`).join("；") + "。各事件按自身阶段与披露口径并列呈现。",
      focusRegions: coveredRegions,
    };
  };
  const regionalComparisons = (region === "all" ? [
    comparison("中国内地与中国港澳台地区事件对照", ["mainland", "hk", "tw_mo"]),
    comparison("日本及其他亚太地区与欧美国家和地区事件对照", ["jp_apac", "eu_na"]),
    comparison("不同经营主体的公开路径", ["mainland", "hk", "jp_apac", "eu_na"]),
  ] : [
    comparison(`${annualRegionFilterLabel(region)}事件观察`, ["mainland", "hk", "tw_mo", "jp_apac", "eu_na"]),
  ]).filter((item): item is AnnualNarrative["regionalComparisons"][number] => item !== null);

  return {
    mode: "data",
    updatedAt,
    model: null,
    executiveSummary,
    thesis: thesisBySlug[slug],
    trends,
    regionalComparisons,
    observedSignals: featured.map((event) => `${event.subject}：《${event.title}》。${event.fact}`),
    boundaries: [
      "报告以行业事件和公开材料为主语，公开资讯数量只用于说明样本范围，不代表行业规模或市场热度。",
      "意向、招商、成交、签约、上刊/开业与中止分别记录；同一事件不同工作包不自动合并状态，常规招标与比选程序不计入分析样本。",
      "客流、刊例价、合同额、确认收入、实际回款与利润属于不同口径，不相互换算。",
      "城市由主体标签、标题或来源明确识别；全国、跨城与无法确认城市的事件保留在城市组合或区域层。",
      ANNUAL_SAMPLE_COVERAGE_NOTE,
      "区域对照不作城市或运营商排名，方法框架用于组织事实，不代表任何主体的实际组织架构。",
    ],
  };
}

// ---------------------------------------------------------------------------
// Public loaders (cached with automatic invalidation on `lists` and `reports`)
// ---------------------------------------------------------------------------

const YEAR_CORPUS_CACHE = cachedByKey<number, CorpusRow[]>(
  (year) => String(year),
  async (year) => {
    const now = new Date();
    const win = annualWindow(year);
    const rows = await sql<RawItemRow[]>`
      SELECT
        p.article_id AS id, p.title, p.original_title, p.summary, p.reason,
        p.source_id, s.name AS source_name, p.url, p.category, p.tags, p.score,
        p.selected, p.first_party, p.published_at
      FROM publications p
      JOIN sources s ON s.id = p.source_id
      WHERE ${browsedCondition(now)}
        AND p.published_at IS NOT NULL
        AND p.published_at >= ${win.start}
        AND p.published_at < ${win.end}`;
    return rows.map((row) => {
      const tags = row.tags ?? [];
      const publishedAt = row.published_at instanceof Date ? row.published_at : new Date(row.published_at);
      const parts = beijingParts(publishedAt);
      const beijingMonth = parts.month;
      const beijingQuarter = Math.floor((beijingMonth - 1) / 3) + 1;
      const cardShape = { title: row.title, originalTitle: row.original_title, summary: row.summary, category: row.category, tags };
      const inBusiness = annualItemBelongsToTrack("business", cardShape);
      const inCommercial = annualItemBelongsToTrack("commercial", cardShape);
      const cleanTags = tags
        .map((tag) => cleanDisplayTag(tag))
        .filter((tag): tag is string => tag !== null);
      const eventKey = classifyAnnualEventRegion({
        sourceId: row.source_id, title: row.title, originalTitle: row.original_title, tags,
      });
      return {
        ...row,
        published_at: publishedAt,
        tags,
        eventRegion: eventKey,
        macroRegion: eventRegionToMacroRegion(eventKey),
        isOverseas: eventRegionToMacroRegion(eventKey) === "eu_na" || eventRegionToMacroRegion(eventKey) === "jp_apac",
        beijingMonth,
        beijingQuarter,
        publishedMs: publishedAt.getTime(),
        inBusiness,
        inCommercial,
        cleanTags,
      };
    });
  },
  { freshMs: 120_000, maxStaleMs: 600_000, connectedFreshMs: 300_000, maxKeys: 8 },
);

const INDEX_CACHE = cached(
  async () => computeAnnualIndex(new Date()),
  { freshMs: 120_000, maxStaleMs: 600_000, connectedFreshMs: 300_000 },
);

const DETAIL_CACHE = cachedByKey<string, AnnualDetailResponse | null>(
  (key) => key,
  async (key) => {
    const [yearStr, slugStr, regionStr] = key.split(":");
    const year = Number(yearStr);
    if (!isAnnualYear(year) || !isAnnualSlug(slugStr) || !isAnnualRegionFilter(regionStr)) return null;
    return computeAnnualDetail(year, slugStr, new Date(), regionStr);
  },
  { freshMs: 120_000, maxStaleMs: 600_000, connectedFreshMs: 300_000, maxKeys: 64 },
);

registerLocalCacheInvalidator((scope) => {
  if (matchesCacheScope(scope, ["lists", "reports"])) {
    YEAR_CORPUS_CACHE.clear();
    INDEX_CACHE.clear();
    DETAIL_CACHE.clear();
  }
});

export function loadAnnualIndex(): Promise<AnnualIndexResponse> {
  return INDEX_CACHE.get();
}

export function loadAnnualDetail(year: number, slug: AnnualSlug, region: AnnualRegionFilter = ANNUAL_DEFAULT_REGION): Promise<AnnualDetailResponse | null> {
  return DETAIL_CACHE(`${year}:${slug}:${region}`);
}

export async function loadLatestAnnualDetail(now = new Date()): Promise<AnnualDetailResponse | null> {
  const years = await discoverAnnualYears(now);
  const latestYear = years[0];
  if (!latestYear) return null;
  return loadAnnualDetail(latestYear, "overview");
}

/** Bypass cache (used by worker AI composer to read fresh stats before generating narrative). */
export async function computeAnnualIndex(now = new Date()): Promise<AnnualIndexResponse> {
  const currentYear = beijingParts(now).year;
  const years = await discoverAnnualYears(now);
  const narratives = await readSavedNarratives();
  const narrativeMap = new Map<string, SavedNarrativeRow>(narratives.map((r) => [`${r.year}:${r.slug}:${r.region}`, r]));

  const yearGroups: AnnualYearGroup[] = [];
  for (const year of years) {
    const finalized = isAnnualFinalized(year, now);
    const asOfDate = annualAsOfDate(year, now);
    const win = annualWindow(year);

    const details = await Promise.all(
      ANNUAL_SLUGS.map((slug) => loadAnnualDetail(year, slug, "all")),
    );

    const cards: AnnualCardSummary[] = ANNUAL_SLUGS.map((slug, idx) => {
      const track = ANNUAL_TRACKS[slug];
      const d = details[idx];
      const saved = narrativeMap.get(`${year}:${slug}:${ANNUAL_DEFAULT_REGION}`) ?? narrativeMap.get(`${year}:${slug}:all`);
      const latestItem = d?.quarters[0]?.milestones[0] ?? d?.highlights[0] ?? null;
      const leadEvent = d?.industry.events.find((event) => event.id === d.industry.featuredEventIds[0]) ?? d?.industry.events[0] ?? null;

      return {
        year,
        slug,
        title: track.nameForYear(year),
        shortName: track.shortName,
        tagline: track.tagline,
        thesis: d?.narrative.thesis ?? track.tagline,
        keySignals: (d?.industry.themes ?? []).slice(0, 3).map(({ key, title, question }) => ({ key, title, question })),
        leadEvent: leadEvent ? {
          id: leadEvent.id,
          title: leadEvent.title,
          fact: leadEvent.fact,
          city: leadEvent.city,
          topicLabel: leadEvent.topicLabel,
          lastReportedAt: leadEvent.lastReportedAt,
        } : null,
        totalArticles: d?.kpis.totalArticles ?? 0,
        selectedArticles: d?.kpis.selectedArticles ?? 0,
        firstPartyCount: d?.kpis.firstPartyCount ?? 0,
        domesticCount: d?.kpis.domesticCount ?? 0,
        hkCount: d?.kpis.hkCount ?? 0,
        overseasCount: d?.kpis.overseasCount ?? 0,
        mainlandCount: d?.kpis.mainlandCount ?? 0,
        twMoCount: d?.kpis.twMoCount ?? 0,
        jpApacCount: d?.regions.find((r) => r.key === "jp_apac")?.total ?? 0,
        euNaCount: d?.regions.find((r) => r.key === "eu_na")?.total ?? 0,
        latestTitle: latestItem?.title ?? null,
        latestAt: latestItem?.publishedAt ?? null,
        hasAiNarrative: Boolean(saved && parseSavedNarrative(saved)),
        narrativeUpdatedAt: saved?.updated_at ? saved.updated_at.toISOString() : null,
      } satisfies AnnualCardSummary;
    });

    const overview = cards.find((c) => c.slug === "overview")!;
    yearGroups.push({
      year,
      finalized,
      asOfDate,
      windowLabel: win.windowLabel,
      totalArticles: overview.totalArticles,
      selectedArticles: overview.selectedArticles,
      overseasRatio: pct(overview.overseasCount, overview.totalArticles),
      hkCount: overview.hkCount,
      domesticCount: overview.domesticCount,
      overseasCount: overview.overseasCount,
      cards,
    });
  }

  return {
    years: yearGroups,
    currentYear,
    generatedAt: now.toISOString(),
  };
}

export async function computeAnnualDetail(
  year: number,
  slug: AnnualSlug,
  now = new Date(),
  region: AnnualRegionFilter = "all",
): Promise<AnnualDetailResponse | null> {
  const availableYears = await discoverAnnualYears(now);
  if (!availableYears.includes(year)) return null;

  const win = annualWindow(year);
  const track = ANNUAL_TRACKS[slug];
  const finalized = isAnnualFinalized(year, now);
  const asOfDate = annualAsOfDate(year, now);
  const regionExpr = macroRegionSql();

  const [corpus, monthlyReportsRaw, savedNarratives] = await Promise.all([
    YEAR_CORPUS_CACHE(year),
    slug === "overview"
      ? sql<{ key: string; issue_number: number; title: string | null; cnt: number }[]>`
          SELECT
            key,
            issue_number,
            content->>'headline' AS title,
            coalesce((content->'metrics'->>'totalStories')::int, jsonb_array_length(coalesce(content->'storyOrder', '[]'::jsonb)), 0) AS cnt
          FROM reports
          WHERE kind = 'monthly' AND key LIKE ${`${year}-%`}
          ORDER BY key DESC`
      : Promise.resolve([]),
    readSavedNarratives(year),
  ]);

  const cleanCorpus = corpus.filter((row) => !isRoutineAnnualProcurement(row.title));
  const regionRowsAll = region === "all" ? cleanCorpus : cleanCorpus.filter((row) => matchesAnnualRegionFilter(row, region));
  const scoped = slug === "overview" ? regionRowsAll : regionRowsAll.filter((row) => matchesTrack(row, slug));
  const scopedIds = scoped.map((row) => row.id);

  // In-memory KPI, macro-region, category, tag, monthly, sibling, and dimension aggregations.
  let selectedArticles = 0;
  let firstPartyCount = 0;
  const sourceIds = new Set<string>();
  const regionStats = new Map<MacroRegionKey, { total: number; selected: number; firstParty: number }>();
  const regionCats = new Map<MacroRegionKey, Map<string, number>>();
  const regionTags = new Map<MacroRegionKey, Map<string, number>>();
  const regionBuckets = new Map<MacroRegionKey, CorpusRow[]>();
  const quarterBuckets = new Map<number, CorpusRow[]>();
  const monthStats = Array.from({ length: 12 }, () => ({ total: 0, selected: 0, domestic: 0, hk: 0, overseas: 0 }));
  const overviewCatStats = new Map<string, { cnt: number; domestic: number; overseas: number }>();

  for (const row of scoped) {
    sourceIds.add(row.source_id);
    if (row.selected) selectedArticles += 1;
    if (row.first_party) firstPartyCount += 1;

    const mr = row.macroRegion;
    const rs = regionStats.get(mr) ?? { total: 0, selected: 0, firstParty: 0 };
    rs.total += 1;
    if (row.selected) rs.selected += 1;
    if (row.first_party) rs.firstParty += 1;
    regionStats.set(mr, rs);

    if (row.category) {
      const cmap = regionCats.get(mr) ?? new Map<string, number>();
      cmap.set(row.category, (cmap.get(row.category) ?? 0) + 1);
      regionCats.set(mr, cmap);
    }

    const tmap = regionTags.get(mr) ?? new Map<string, number>();
    for (const clean of row.cleanTags) {
      tmap.set(clean, (tmap.get(clean) ?? 0) + 1);
    }
    regionTags.set(mr, tmap);

    const rBucket = regionBuckets.get(mr) ?? [];
    rBucket.push(row);
    regionBuckets.set(mr, rBucket);

    const qBucket = quarterBuckets.get(row.beijingQuarter) ?? [];
    qBucket.push(row);
    quarterBuckets.set(row.beijingQuarter, qBucket);

    const m = monthStats[row.beijingMonth - 1];
    if (m) {
      m.total += 1;
      if (row.selected) m.selected += 1;
      if (mr === "mainland" || mr === "hk" || mr === "tw_mo") m.domestic += 1;
      if (mr === "hk") m.hk += 1;
      if (mr === "jp_apac" || mr === "eu_na") m.overseas += 1;
    }

    if (slug === "overview") {
      const catKey = row.category ?? "__none__";
      const cs = overviewCatStats.get(catKey) ?? { cnt: 0, domestic: 0, overseas: 0 };
      cs.cnt += 1;
      if (row.isOverseas) cs.overseas += 1;
      else cs.domestic += 1;
      overviewCatStats.set(catKey, cs);
    }
  }

  const totalArticles = scoped.length;
  const sourcesCount = sourceIds.size;

  const sampleIds = new Set<string>();
  const topRegionRows = new Map<MacroRegionKey, CorpusRow[]>();
  for (const [mr, bucket] of regionBuckets) {
    bucket.sort(compareSampleOrder);
    const top = bucket.slice(0, 4);
    topRegionRows.set(mr, top);
    for (const row of top) sampleIds.add(row.id);
  }
  const topQuarterRows = new Map<number, CorpusRow[]>();
  for (const [q, bucket] of quarterBuckets) {
    bucket.sort(compareSampleOrder);
    const top = bucket.slice(0, 4);
    topQuarterRows.set(q, top);
    for (const row of top) sampleIds.add(row.id);
  }
  const sampleIdList = [...sampleIds];

  // Only 3 small indexed queries (zero regex scans over publications).
  const [sampleMediaRows, storyRows, visualRows] = scopedIds.length === 0
    ? [[], [], []]
    : await Promise.all([
      sampleIdList.length === 0
        ? Promise.resolve([])
        : sql<{ id: string; cover: RawItemRow["cover"]; media: RawItemRow["media"]; stripped_images: string[] | null }[]>`
            SELECT p.article_id AS id, a.cover, a.media, p.stripped_images
            FROM publications p
            JOIN articles a ON a.id = p.article_id
            WHERE p.article_id = ANY(${sampleIdList}::text[])`,

      // Existing story identity supplies the project layer. Each article remains a separate dated evidence node.
      sql<RawStoryItemRow[]>`
        WITH story_candidates AS (
          SELECT
            f.story_id,
            st.public_id::text AS story_public_id,
            st.title AS story_title,
            st.digest AS story_digest,
            bool_or(p.selected) AS has_selected,
            (coalesce(max(p.score), 0)
              + ln(1 + count(DISTINCT p.article_id)) * 11
              + CASE WHEN bool_or(p.first_party) THEN 8 ELSE 0 END
              + LEAST(count(DISTINCT p.source_id), 10) * 2.5
              + LEAST(count(DISTINCT p.article_id) FILTER (WHERE p.selected), 20) * 1.5) AS rank_score,
            max(p.published_at) AS latest_at
          FROM publications p
          JOIN fact_articles fa ON fa.article_id = p.article_id AND fa.role IN ('primary', 'report')
          JOIN facts f ON f.id = fa.fact_id
          JOIN stories st ON st.id = f.story_id AND st.merged_into IS NULL
          WHERE p.article_id = ANY(${scopedIds}::text[])
          GROUP BY f.story_id, st.public_id, st.title, st.digest
          ORDER BY has_selected DESC, rank_score DESC, latest_at DESC
          LIMIT 120
        ),
        scoped AS (
          SELECT DISTINCT ON (c.story_id, p.article_id)
            c.story_public_id, c.story_title, c.story_digest,
            p.article_id AS id, p.title, p.original_title, p.summary, p.reason,
            p.source_id, s.name AS source_name, p.url, p.category, p.tags, p.score,
            p.selected, p.first_party, p.published_at,
            a.cover, a.media, p.stripped_images,
            ${regionExpr} AS macro_region
          FROM story_candidates c
          JOIN facts f ON f.story_id = c.story_id
          JOIN fact_articles fa ON fa.fact_id = f.id AND fa.role IN ('primary', 'report')
          JOIN publications p ON p.article_id = fa.article_id
          JOIN sources s ON s.id = p.source_id
          JOIN articles a ON a.id = p.article_id
          WHERE p.article_id = ANY(${scopedIds}::text[])
          ORDER BY c.story_id, p.article_id, (fa.role = 'primary') DESC, f.id
        )
        SELECT * FROM scoped`,

      // Original-image candidates are sampled separately by quarter and region. They enrich visual case slots,
      // never the KPI denominator, and are deduplicated against story evidence in buildAnnualIndustry().
      slug === "overview"
        ? Promise.resolve([])
        : sql<RawItemRow[]>`
            WITH scoped AS (
              SELECT
                EXTRACT(QUARTER FROM p.published_at AT TIME ZONE 'Asia/Shanghai')::int AS q,
                p.article_id AS id, p.title, p.original_title, p.summary, p.reason,
                p.source_id, s.name AS source_name, p.url, p.category, p.tags, p.score,
                p.selected, p.first_party, p.published_at,
                a.cover, a.media, p.stripped_images,
                ${regionExpr} AS macro_region
              FROM publications p
              JOIN sources s ON s.id = p.source_id
              JOIN articles a ON a.id = p.article_id
              WHERE p.article_id = ANY(${scopedIds}::text[])
                AND (
                  (
                    coalesce(a.cover->>'url', '') ~* '^https?://'
                    AND NOT (btrim(a.cover->>'url') = ANY(p.stripped_images))
                  )
                  OR EXISTS (
                    SELECT 1 FROM jsonb_array_elements(coalesce(a.media, '[]'::jsonb)) m
                    WHERE m->>'kind' = 'image'
                      AND coalesce(m->>'url', '') ~* '^https?://'
                      AND NOT (btrim(m->>'url') = ANY(p.stripped_images))
                  )
                )
            ),
            ranked AS (
              SELECT *,
                ROW_NUMBER() OVER (
                  PARTITION BY macro_region, q, first_party
                  ORDER BY
                    (coalesce(title, '') ~* '(开业|上线|投放|推出|启用|开出|亮相|开幕|首发|opened|launch|debut)') DESC,
                    selected DESC, coalesce(score, 0) DESC, published_at DESC
                ) AS rn
              FROM scoped
            )
            SELECT id, title, original_title, summary, reason, source_id, source_name, url,
                   category, tags, score, selected, first_party, published_at, cover, media, stripped_images, macro_region
            FROM ranked
            WHERE rn <= 2
            ORDER BY macro_region, q, rn`,
    ]);

  const mediaById = new Map(sampleMediaRows.map((row) => [row.id, row]));
  const hydrateRow = (row: CorpusRow): RawItemRow => {
    const media = mediaById.get(row.id);
    if (!media) return row;
    return { ...row, cover: media.cover, media: media.media, stripped_images: media.stripped_images };
  };

  const sampleMap = new Map<string, AnnualItemCard[]>();
  const regions: AnnualRegionSummary[] = MACRO_REGION_LIST.map((meta) => {
    const r = regionStats.get(meta.key);
    const total = r?.total ?? 0;
    const selected = r?.selected ?? 0;
    const firstParty = r?.firstParty ?? 0;

    const catEntries = [...(regionCats.get(meta.key)?.entries() ?? [])]
      .filter(([cat]) => cat in CATEGORY_LABELS)
      .sort((a, b) => b[1] - a[1]);
    const catTotal = catEntries.reduce((acc, [, cnt]) => acc + cnt, 0);
    const topCategories = catEntries.slice(0, 3).map(([cat, cnt]) => ({
      label: CATEGORY_LABELS[cat as CategoryKey],
      share: pct(cnt, catTotal),
    }));

    const topTags = [...(regionTags.get(meta.key)?.entries() ?? [])]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([tag, count]) => ({ tag, count }));

    const sampleItems = (topRegionRows.get(meta.key) ?? []).slice(0, 3).map((row) => rowToItemCard(hydrateRow(row)));
    sampleMap.set(meta.key, sampleItems);

    return {
      key: meta.key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      subtitle: meta.subtitle,
      group: meta.group,
      tone: meta.tone,
      total,
      share: pct(total, totalArticles),
      selected,
      firstParty,
      firstPartyRate: pct(firstParty, total),
      topCategories,
      topTags,
      sampleItems,
    };
  });

  const siblingRows = ANNUAL_SLUGS.map((s) => ({
    slug: s,
    shortName: ANNUAL_TRACKS[s].shortName,
    title: ANNUAL_TRACKS[s].nameForYear(year),
    totalArticles: s === "overview"
      ? regionRowsAll.length
      : regionRowsAll.reduce((acc, row) => acc + Number(matchesTrack(row, s)), 0),
  }));

  const mainlandCount = regions.find((r) => r.key === "mainland")!.total;
  const hkCount = regions.find((r) => r.key === "hk")!.total;
  const twMoCount = regions.find((r) => r.key === "tw_mo")!.total;
  const jpApacCount = regions.find((r) => r.key === "jp_apac")!.total;
  const euNaCount = regions.find((r) => r.key === "eu_na")!.total;
  const domesticCount = mainlandCount + hkCount + twMoCount;
  const overseasCount = jpApacCount + euNaCount;

  const kpis: AnnualDetailResponse["kpis"] = {
    totalArticles,
    selectedArticles,
    sourcesCount,
    firstPartyCount,
    firstPartyRate: pct(firstPartyCount, totalArticles),
    domesticCount,
    mainlandCount,
    hkCount,
    twMoCount,
    overseasCount,
    overseasRate: pct(overseasCount, totalArticles),
  };

  const monthly: AnnualMonthPoint[] = monthStats.map((m, idx) => ({
    month: idx + 1,
    label: `${idx + 1}月`,
    total: m.total,
    selected: m.selected,
    domestic: m.domestic,
    hk: m.hk,
    overseas: m.overseas,
  }));

  let dimensions: AnnualDimensionGroup[] = [];
  if (slug === "overview") {
    const items: AnnualDimensionItem[] = [...overviewCatStats.entries()]
      .filter(([cat]) => cat !== "__none__" && cat in CATEGORY_LABELS)
      .sort((a, b) => b[1].cnt - a[1].cnt)
      .map(([cat, stats]) => ({
        key: cat,
        label: CATEGORY_LABELS[cat as CategoryKey],
        count: stats.cnt,
        share: pct(stats.cnt, totalArticles),
        domestic: stats.domestic,
        overseas: stats.overseas,
      }));
    const uncategorized = overviewCatStats.get("__none__");
    if (uncategorized && uncategorized.cnt > 0) {
      items.push({
        key: "uncategorized",
        label: "其他/待分类",
        count: uncategorized.cnt,
        share: pct(uncategorized.cnt, totalArticles),
        domestic: uncategorized.domestic,
        overseas: uncategorized.overseas,
      });
    }
    dimensions = [
      {
        groupTitle: "行业板块结构",
        groupDesc: "按 MetroHot 统一行业分类统计，并拆分中国内地及港澳台地区与海外国家和地区结构对比。",
        items,
      },
    ];
  } else if (slug === "business") {
    dimensions = [
      computeRuleDimensions(
        "媒体形态结构",
        "基于标题与摘要规则识别（仅反映提及分布，存在交叉命中）。",
        COMPILED_BUSINESS_FORMAT_RULES,
        scoped,
        totalArticles,
      ),
      computeRuleDimensions(
        "事件阶段分布",
        "仅对已入选事件区分招商合作、成交签约、上线上刊与业绩披露，常规招标与比选程序已剔除。",
        COMPILED_BUSINESS_STAGE_RULES,
        scoped,
        totalArticles,
      ),
    ];
  } else {
    dimensions = [
      computeRuleDimensions(
        "车站商业业态",
        "仅统计站内及车站附属空间商业，不含 TOD 与上盖物业；规则可交叉命中，不等同实际业态份额。",
        COMPILED_COMMERCIAL_THEME_RULES,
        scoped,
        totalArticles,
      ),
      computeRuleDimensions(
        "事件阶段分布",
        "区分招租招商、签约入驻、开业上线与经营披露。",
        COMPILED_COMMERCIAL_STAGE_RULES,
        scoped,
        totalArticles,
      ),
    ];
  }

  const monthlyReports: AnnualMonthlyReportRef[] = monthlyReportsRaw.map((r) => ({
    key: r.key,
    label: `${Number(r.key.slice(5, 7))}月月报`,
    issueNumber: r.issue_number,
    title: r.title,
    count: r.cnt,
  }));

  const quarters: AnnualQuarterGroup[] = [4, 3, 2, 1]
    .map((q) => {
      const startM = (q - 1) * 3 + 1;
      const total = monthly.slice(startM - 1, startM + 2).reduce((acc, m) => acc + m.total, 0);
      const milestones = (topQuarterRows.get(q) ?? []).map((row) => rowToItemCard(hydrateRow(row)));
      const labels: Record<number, string> = {
        4: `${year} Q4（10—12月）`,
        3: `${year} Q3（7—9月）`,
        2: `${year} Q2（4—6月）`,
        1: `${year} Q1（1—3月）`,
      };
      return {
        quarter: `${year}-Q${q}`,
        label: labels[q]!,
        total,
        milestones,
      };
    })
    .filter((qg) => qg.total > 0 || qg.milestones.length > 0);

  const pickRoundRobin = (lists: AnnualItemCard[][], max: number): AnnualItemCard[] => {
    const out: AnnualItemCard[] = [];
    const seen = new Set<string>();
    let idx = 0;
    while (out.length < max) {
      let added = false;
      for (const list of lists) {
        const item = list[idx];
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          out.push(item);
          added = true;
          if (out.length >= max) break;
        }
      }
      if (!added) break;
      idx++;
    }
    return out;
  };
  const highlights = pickRoundRobin(
    [
      sampleMap.get("mainland") ?? [],
      sampleMap.get("hk") ?? [],
      sampleMap.get("jp_apac") ?? [],
      sampleMap.get("eu_na") ?? [],
      sampleMap.get("tw_mo") ?? [],
    ],
    12,
  );

  const storyMap = new Map<string, AnnualStoryInput>();
  for (const row of storyRows) {
    const story = storyMap.get(row.story_public_id) ?? {
      publicId: row.story_public_id,
      title: row.story_title,
      digest: row.story_digest,
      items: [],
    };
    story.items.push(rowToItemCard(row));
    storyMap.set(row.story_public_id, story);
  }
  const industry = buildAnnualIndustry({
    slug,
    maxEvents: 36,
    imageEventQuota: slug === "overview" ? 0 : 12,
    stories: [...storyMap.values()],
    standaloneItems: [
      ...quarters.flatMap((quarter) => quarter.milestones),
      ...highlights,
      ...regions.flatMap((r) => r.sampleItems),
      ...visualRows.map(rowToItemCard),
    ],
  });

  const savedRow = savedNarratives.find((r) => r.slug === slug && r.region === region);
  const parsedNarrative = parseSavedNarrative(savedRow);
  // 样本量不足 AI 门槛或样本已被口径过滤缩水时，不展示旧 AI 存稿，改走诚实的数据驱动整理
  const savedNarrative = parsedNarrative && totalArticles >= ANNUAL_AI_MIN_ARTICLES ? parsedNarrative : null;
  const narrative = savedNarrative ?? buildDataDrivenNarrative({
    year,
    slug,
    finalized,
    asOfDate,
    industry,
    updatedAt: now.toISOString(),
    region,
  });

  // Align hero featured Top 5 with the AI's curated selections when valid; backfill from sector-balanced defaults.
  if (narrative.mode === "ai" && narrative.featuredEvents?.length) {
    const validIds = new Set(industry.events.map((event) => event.id));
    const merged: string[] = [];
    for (const entry of narrative.featuredEvents) {
      if (merged.length >= 5) break;
      if (validIds.has(entry.eventId) && !merged.includes(entry.eventId)) merged.push(entry.eventId);
    }
    for (const fallbackId of industry.featuredEventIds) {
      if (merged.length >= 5) break;
      if (!merged.includes(fallbackId)) merged.push(fallbackId);
    }
    if (merged.length > 0) industry.featuredEventIds = merged;
  }

  const baseMethod = buildMethodologyFramework(slug);
  const capabilityTopics: Record<AnnualSlug, string[]> = {
    overview: ["construction", "operations", "operations", "finance", "business", "governance"],
    business: ["rights", "media", "rights", "measurement", "measurement", "digital", "rights", "governance"],
    commercial: ["retail", "service", "service", "culture", "retail", "leasing", "leasing", "retail"],
  };
  const usedFrameworkEvents = new Set<string>();
  const method = {
    ...baseMethod,
    framework: {
      ...baseMethod.framework,
      capabilities: baseMethod.framework.capabilities.map((capability, index) => {
        const topicKey = capabilityTopics[slug][index];
        const event = industry.events.find((candidate) => candidate.topicKey === topicKey && !usedFrameworkEvents.has(candidate.id))
          ?? industry.events.find((candidate) => !usedFrameworkEvents.has(candidate.id));
        if (event) usedFrameworkEvents.add(event.id);
        return { ...capability, topicKey, eventId: event?.id ?? null };
      }),
    },
  };
  const benchmark = buildCrossMarketBenchmark(slug, industry.events);
  const archive: AnnualArchiveYear[] = availableYears.map((y) => ({
    year: y,
    finalized: isAnnualFinalized(y, now),
    asOfDate: annualAsOfDate(y, now),
    tracks: ANNUAL_SLUGS.map((s) => ({
      slug: s,
      shortName: ANNUAL_TRACKS[s].shortName,
      title: ANNUAL_TRACKS[s].nameForYear(y),
    })),
  }));

  return {
    year,
    slug,
    region,
    title: track.nameForYear(year),
    headline: method.headline,
    shortName: track.shortName,
    tagline: track.tagline,
    scopeNote: track.scopeNote,
    finalized,
    windowLabel: win.windowLabel,
    asOfDate,
    availableYears,
    archive,
    siblingTracks: siblingRows,
    kpis,
    industry,
    narrative,
    pullQuote: method.pullQuote,
    pillars: method.pillars,
    framework: method.framework,
    benchmark,
    thirdPartyStatement: method.thirdPartyStatement,
    monthly,
    regions,
    dimensions,
    monthlyReports,
    quarters,
    highlights,
  };
}

export async function loadAnnualItems(
  year: number,
  slug: AnnualSlug,
  opts: {
    region?: AnnualRegionFilter;
    month?: number | null;
    selectedOnly?: boolean;
    q?: string | null;
    page?: number;
    pageSize?: number;
  } = {},
  now = new Date(),
): Promise<AnnualItemsResponse> {
  const pageSize = Math.min(40, Math.max(5, opts.pageSize ?? 20));
  const page = Math.max(1, Math.min(200, opts.page ?? 1));
  if (!isAnnualOpened(year, now)) {
    return { year, slug, total: 0, page, pageSize, totalPages: 1, items: [] };
  }
  const win = annualWindow(year);
  const region = opts.region ?? "all";
  const offset = (page - 1) * pageSize;
  const monthCond =
    opts.month && opts.month >= 1 && opts.month <= 12
      ? sql`EXTRACT(MONTH FROM p.published_at AT TIME ZONE 'Asia/Shanghai')::int = ${opts.month}::int`
      : sql`TRUE`;
  const selectedCond = opts.selectedOnly ? sql`p.selected = true` : sql`TRUE`;
  const query = opts.q?.trim().slice(0, 80) ?? "";
  const searchPattern = query ? `%${query}%` : "";
  const searchCond = query
    ? sql`(p.title ILIKE ${searchPattern}::text OR coalesce(p.original_title, '') ILIKE ${searchPattern}::text OR coalesce(p.summary, '') ILIKE ${searchPattern}::text OR s.name ILIKE ${searchPattern}::text)`
    : sql`TRUE`;

  const regionExpr = macroRegionSql();

  const [countRow] = await sql<{ total: number }[]>`
    SELECT COUNT(*)::int AS total
    FROM publications p
    JOIN sources s ON s.id = p.source_id
    WHERE ${browsedCondition(now)}
      AND p.published_at IS NOT NULL
      AND p.published_at >= ${win.start}
      AND p.published_at < ${win.end}
      AND ${scopedCondition(slug, region)}
      AND ${monthCond}
      AND ${selectedCond}
      AND ${searchCond}`;

  const rows = await sql<RawItemRow[]>`
    SELECT
      p.article_id AS id, p.title, p.original_title, p.summary, p.reason,
      p.source_id, s.name AS source_name, p.url, p.category, p.tags, p.score,
      p.selected, p.first_party, p.published_at,
      ${regionExpr} AS macro_region
    FROM publications p
    JOIN sources s ON s.id = p.source_id
    WHERE ${browsedCondition(now)}
      AND p.published_at IS NOT NULL
      AND p.published_at >= ${win.start}
      AND p.published_at < ${win.end}
      AND ${scopedCondition(slug, region)}
      AND ${monthCond}
      AND ${selectedCond}
      AND ${searchCond}
    ORDER BY p.selected DESC, p.published_at DESC, p.article_id DESC
    LIMIT ${pageSize}::int OFFSET ${offset}::int`;

  const total = countRow?.total ?? 0;
  return {
    year,
    slug,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    items: rows.map(rowToItemCard),
  };
}

// Industry-year evidence: stories become project event chains; ungrouped reports stay single-case observations.
// All labels are deterministic and traceable to public item fields. No article-count inference lives here.
import { ENTITIES } from "@aihot/industry/taxonomy";
import {
  ANNUAL_AREA_KEYS,
  ANNUAL_PROJECT_STAGE_LABELS,
  ANNUAL_PROJECT_STAGES,
  annualAreaForCities,
  annualItemBelongsToTrack,
  MACRO_REGION_META,
  MACRO_REGIONS,
  type AnnualIndustryPlace,
  type AnnualIndustryReport,
  type AnnualIndustryTheme,
  type AnnualItemCard,
  type AnnualProjectEvent,
  type AnnualProjectStage,
  type AnnualProjectTimelineEntry,
  type AnnualSlug,
} from "@aihot/contracts/annual";
import { EVENT_CITY_LABEL_PATTERNS } from "@aihot/contracts/event-region";
import { beijingParts } from "@aihot/contracts/time";
import { annualResearchGroupKeyForEvent, buildAnnualResearch } from "./annual-research.ts";

export interface AnnualStoryInput {
  publicId: string;
  title: string;
  digest: string | null;
  items: AnnualItemCard[];
}

interface TopicDefinition extends Omit<AnnualIndustryTheme, "eventIds"> {
  patterns?: RegExp[];
  categories?: string[];
}

const sharedBoundary = "这里归纳公开事件涉及的行业行为，不把个案外推为市场普及率、营收变化或经营成效。";
const FINANCE_PERF_RE = /财报|年报|年度业绩|经审核业绩|中期业绩|季报|半年报|营收|营业收入|净利润|净利|亏损|盈利|年亏|月亏|利润|税前|股东应占|股息|分红|票务收入|非票务收入|广告收入|商业收入|租赁收入|租金收入|经营业绩|财政补[贴助]|债券发行|发债|融资规模|资产重组/;

const OVERVIEW_TOPICS: TopicDefinition[] = [
  { key: "construction", title: "线网建设与存量更新", question: "年度建设、开通与更新事件推进到什么阶段？", summary: "公开事件覆盖规划批复、工程建设、新线开通与既有设施更新，各事件按原文披露节点呈现。", boundary: "规划、开工、通车与验收是不同节点，不能相互替代。", categories: ["planning-construction"] },
  { key: "operations", title: "运营服务与客流组织", question: "运营主体在运力、服务和安全方面做了什么？", summary: "公开事件涉及运行组织、客流保障、服务调整与安全治理，反映不同场景下的运营动作。", boundary: "单次客流或保障安排不代表全年运营效率，也不构成城市间优劣比较。", categories: ["operations-safety", "passenger-flow"] },
  { key: "business", title: "非票务 / 资源经营", question: "广告媒体、车站商业与资源经营出现了哪些实际动作？", summary: "广告媒体与站内商业共同构成非票务业务的事件观察面；TOD 及物业相关动作纳入资源经营视角并列观察。", boundary: "非票务业务（偏港铁商业与广告口径，一般不含 TOD）与资源经营（国内口径常含 TOD）边界不同、并列呈现不作合并；单宗交易不等于收入确认。", categories: ["metro-advertising", "station-retail", "tod-development"] },
  { key: "finance", title: "经营主体与业绩披露", question: "运营与上市主体公开了哪些业绩、票价与财务指标？", summary: "上市主体与运营集团披露财报业绩、票务与非票务业务收入、票价调整及融资信息。", boundary: "合同额、营业收入、回款与净利润属于不同口径；票价调整的预期影响为主体测算值，保持分列。", categories: ["industry"], patterns: [FINANCE_PERF_RE] },
  { key: "governance", title: "政策标准与行业治理", question: "年度政策、标准与治理要求涉及哪些领域？", summary: "公开文件与治理事件覆盖行业政策、技术标准、公共安全和运营规范。", boundary: "单一主体或单一城市的治理动作不直接代表全国制度普及。", categories: ["policy-standard"] },
  { key: "industry", title: "行业合作与公共动态", question: "还有哪些行业主体协作与公共事件值得记录？", summary: "未能归入单一板块的行业合作、主体动态与公共信息保留为综合观察。", boundary: sharedBoundary },
];

const BUSINESS_TOPICS: TopicDefinition[] = [
  { key: "governance", title: "公共空间与广告治理", question: "广告内容、密度与公共空间边界如何被处理？", summary: "公开事件涉及广告审核、密度整改、下刊、内容规范与环境要求，呈现经营与公共空间的边界。", boundary: "单一城市的整改或规范不能直接外推为全国统一制度。", patterns: [/整改|广告密度|广告美学|广告审核|下刊|合规|公共空间|公益广告|环境足迹|规范|标准|政策|regulation|compliance/i] },
  { key: "measurement", title: "受众数据与效果衡量", question: "媒体经营如何描述受众、触达与效果？", summary: "公开案例涉及人流数据、受众测量、广告曝光、销售关联与活动分析，数据口径随项目原文保留。", boundary: "企业或平台自述指标不等于独立审计结果，曝光、互动与销售转化保持区分。", patterns: [/受众|人流数据|客流数据|归因|效果衡量|销售数据|测量|监测|来场|analytics|measurement|attribution|audience|sales data/i] },
  { key: "rights", title: "经营权与合作机制", question: "经营权、代理与合作事项经历了哪些公开节点？", summary: "公开事件覆盖经营权出让、合作代理、成交签约、合同续签与独家经营等安排。", boundary: "招商、成交、签约和履约分别记录，不将单宗成交解释为普遍成交率。", patterns: [/经营权|特许经营|合作代理|代理项目|独家经营|续签|合同|中标|成交|选定|授予|concession|contract|awarded|renew/i] },
  { key: "digital", title: "数字媒体与程序化交易", question: "数字媒体、联播与程序化产品如何进入实际经营？", summary: "公开案例覆盖数字媒体网络、DOOH 产品、程序化购买与实时优化，保留具体产品和交易主体。", boundary: "产品上线或技术可用不等于实际渗透率，也不直接证明收入提升。", patterns: [/数字屏|电子屏|数字广告|数字媒体|LED|LCD|大屏|DOOH|程序化|DV360|VIOOH|实时优化|数字联播|digital screen|programmatic|digital out.of.home/i] },
  { key: "scene", title: "场景媒体与内容联动", question: "车站、列车与内容 IP 如何组合成媒体产品？", summary: "公开案例把主题车站、列车、站台门、车厢与品牌内容或文化活动组合在同一事件中。", boundary: "展示型案例不代表日常库存结构，也不直接证明品牌偏好或传播效果。", patterns: [/主题站|主题列车|专列|彩绘|车身|车厢|包站|站台门|联名|集章|展览|品牌活动|takeover|wrap|museum train|station domination/i] },
  { key: "media", title: "媒体产品与服务创新", question: "媒体主体还推出了哪些产品与服务？", summary: "其他公开案例涉及媒体产品、客户服务、创意执行与投放形态，按具体项目事实保留。", boundary: sharedBoundary },
];

const COMMERCIAL_TOPICS: TopicDefinition[] = [
  { key: "culture", title: "文创 IP 与场景消费", question: "文创、联名与快闪内容如何进入车站？", summary: "公开案例涉及文创商品、IP 联名、主题快闪、市集与展览，呈现车站空间的内容化使用。", boundary: "活动案例不代表长期业态结构，也不直接证明销售转化或复购。", patterns: [/文创|(?<![A-Za-z])IP(?![A-Za-z])|联名|快闪|市集|展览|巡展|主题商品|纪念商品|pop[- ]?up|exhibition|merch/i] },
  { key: "service", title: "便民服务与出行+", question: "车站在交通之外增加了哪些高频服务？", summary: "公开事件覆盖行李寄存、临时进站、充电、自助设备与其他便民服务。", boundary: "服务上线不等于使用规模，单一站点服务不代表全网覆盖。", patterns: [/便民|临时进站|行李寄存|寄存柜|充电|共享|自助设备|自动售卖|locker|vending|service/i] },
  { key: "digital", title: "会员连接与数字商业", question: "线上入口、会员与站内消费如何连接？", summary: "公开案例涉及会员、小程序、积分、优惠券与线上核销等数字连接方式。", boundary: "线上功能披露不等于实际使用率、核销率或复购率。", patterns: [/会员|小程序|积分|核销|优惠券|本地生活|LINE|membership|loyalty|(?<![A-Za-z])app(?![A-Za-z])/i] },
  { key: "leasing", title: "商业招商与空间运营", question: "商铺与商业空间经历了哪些招商和运营节点？", summary: "公开事件涉及商铺招租、品牌签约入驻、空间改造与经营调整，各阶段按原始公告区分；未披露业态时不作推测。", boundary: "招租、签约和开业不相互替代，公告结构不能解释为出租率或坪效。", patterns: [/招租|招商|租赁|出租|品牌入驻|空间改造|经营调整|leasing|concession|tenant/i] },
  { key: "retail", title: "站内零售与商业网络", question: "站内零售、餐饮与地下商业出现了哪些实际落地事件？", summary: "公开事件涉及站内商铺、餐饮零售、地下街与车站商业网络，呈现具体品牌和空间组合。", boundary: "门店或品牌数量只在原事件口径内使用，不外推为行业商业规模。", patterns: [/商铺|便利店|餐饮|咖啡|零售|地下街|地下商场|车站商业|站内商业|花店|无人店|饮品店|门店|奶茶|retail|shop|store|駅ナカ|エキナカ/i] },
];

function topicsFor(slug: AnnualSlug): TopicDefinition[] {
  return slug === "overview" ? OVERVIEW_TOPICS : slug === "business" ? BUSINESS_TOPICS : COMMERCIAL_TOPICS;
}

const STAGE_PATTERNS: Array<{ stage: AnnualProjectStage; pattern: RegExp }> = [
  { stage: "suspended", pattern: /流标|废标|终止|中止|撤销|失败|cancelled|suspended|withdrawn/i },
  { stage: "candidate", pattern: /候选人|候选公示|拟成交|拟中标|评标结果|首选投标|preferred bidder|shortlist/i },
  { stage: "contract", pattern: /签约|签署|续签|合同.*签|签订|signed|contract.*sign|renewed/i },
  { stage: "award", pattern: /中标|成交|中选|授予|选定|获得.*合同|awarded|contract win|won the|selected by/i },
  { stage: "acceptance", pattern: /验收|效果反馈|效果评估|复盘|监测报告|评估结果|completion|evaluation|results/i },
  { stage: "launch", pattern: /上线|开业|开通|通车|初期运营|启用|推出|投放|亮相|开幕|首发|首航|开出|启幕|launch|opened|rollout|debut/i },
  { stage: "tender", pattern: /招标|招商|招租|采购|询价|挂牌|竞拍|比选|竞争性磋商|竞争性谈判|资格预审|公开募集|tender|rfp|bid|procurement/i },
  { stage: "intent", pattern: /意向|预招商|征集|规划|批复|计划|拟建|筹备|proposal|planning|planned/i },
];

function isNationalOperationsDigest(item: Pick<AnnualItemCard, "title" | "summary">): boolean {
  const text = `${item.title}\n${item.summary ?? ""}`;
  return /城市轨道交通运营数据速报/.test(text)
    || (/^(?:\d{1,2}月)?全国城轨客运量/.test(item.title) && /客运量/.test(text));
}

export function annualProjectStageForItem(item: Pick<AnnualItemCard, "title" | "summary">): Pick<AnnualProjectTimelineEntry, "stage" | "stageLabel" | "stageEvidence"> {
  if (isNationalOperationsDigest(item)) {
    return { stage: "unknown", stageLabel: ANNUAL_PROJECT_STAGE_LABELS.unknown, stageEvidence: "unknown" };
  }
  const titleMatch = STAGE_PATTERNS.find(({ pattern }) => pattern.test(item.title));
  if (titleMatch) return { stage: titleMatch.stage, stageLabel: ANNUAL_PROJECT_STAGE_LABELS[titleMatch.stage], stageEvidence: "title" };
  // Awards and incidental future plans in a summary are not project launch or intent evidence.
  if (/获奖|获\d+项|荣获|大奖|awards?\b/i.test(item.title)) {
    return { stage: "unknown", stageLabel: ANNUAL_PROJECT_STAGE_LABELS.unknown, stageEvidence: "unknown" };
  }
  const summaryMatch = STAGE_PATTERNS.find(({ stage, pattern }) => stage !== "intent" && pattern.test(item.summary ?? ""));
  if (summaryMatch) return { stage: summaryMatch.stage, stageLabel: ANNUAL_PROJECT_STAGE_LABELS[summaryMatch.stage], stageEvidence: "summary" };
  return { stage: "unknown", stageLabel: ANNUAL_PROJECT_STAGE_LABELS.unknown, stageEvidence: "unknown" };
}

const ENTITY_CITY: Record<string, string> = {
  shmetro: "上海", bjsubway: "北京", bjmoa: "北京", "mtr-bj": "北京", bii: "北京", "bii-dev": "北京",
  gzmtr: "广州", szmc: "深圳", mtrsz: "深圳", "szmc-comm": "深圳", "szmc-prop": "深圳",
  cdmetro: "成都", "cdmetro-tod": "成都", whrt: "武汉", hzmetro: "杭州", "mtr-hz": "杭州",
  njmetro: "南京", cqmetro: "重庆", xianrail: "西安", szmtr: "苏州", zzmetro: "郑州",
  csmtr: "长沙", qdmetro: "青岛", tjgdjt: "天津", symtc: "沈阳", nbmetro: "宁波",
  hfgdjt: "合肥", wxmetro: "无锡", fmtr: "佛山", dggdjt: "东莞", xmgdjt: "厦门", fzmetro: "福州",
  hrbdt: "哈尔滨", lzgdjt: "兰州", sjzmetro: "石家庄", ncmtr: "南昌", urumqi: "乌鲁木齐",
  lysubway: "洛阳", xzmetro: "徐州", ntmetro: "南通", dltransgrp: "大连", gyurt: "贵阳",
  mtr: "香港", tokyometro: "东京", toei: "东京",
};

const CITY_PATTERNS: Array<[string, RegExp]> = EVENT_CITY_LABEL_PATTERNS.map(
  ([label, source]) => [label, new RegExp(source, "i")],
);

export function itemCities(item: AnnualItemCard): { cities: string[]; evidence: AnnualProjectEvent["cityEvidence"] } {
  const mainlandMtr = item.entityIds.some((id) => id === "mtr-bj" || id === "mtr-hz" || id === "mtrsz");
  const fromEntities = [...new Set(item.entityIds.flatMap((id) => {
    if (id === "mtr" && (mainlandMtr || item.eventRegion === "mainland")) return [];
    return ENTITY_CITY[id] ? [ENTITY_CITY[id]] : [];
  }))];
  if (fromEntities.length) return { cities: fromEntities, evidence: "entity" };
  const fromTitle = CITY_PATTERNS.filter(([, pattern]) => pattern.test(item.title)).map(([city]) => city);
  if (fromTitle.length) return { cities: [...new Set(fromTitle)], evidence: fromTitle.length > 1 ? "multiple" : "title" };
  if (/港铁|港鐵|香港铁路/.test(item.title) && item.eventRegion !== "mainland") {
    return { cities: ["香港"], evidence: "entity" };
  }
  const fromSource = CITY_PATTERNS.filter(([, pattern]) => pattern.test(item.sourceName)).map(([city]) => city);
  if (fromSource.length) return { cities: [...new Set(fromSource)], evidence: fromSource.length > 1 ? "multiple" : "source" };
  return { cities: [], evidence: "unknown" };
}

function quality(item: AnnualItemCard): number {
  return (item.selected ? 1000 : 0) + (item.firstParty ? 15 : 0) + (item.score ?? 0) + Date.parse(item.publishedAt) / 1e13;
}

function representative(items: AnnualItemCard[]): AnnualItemCard {
  return [...items].sort((a, b) => quality(b) - quality(a) || b.publishedAt.localeCompare(a.publishedAt))[0]!;
}

function topicFor(slug: AnnualSlug, title: string, items: AnnualItemCard[]): TopicDefinition {
  const definitions = topicsFor(slug);
  const primary = representative(items);
  if (slug === "overview") {
    const financeDef = definitions.find((definition) => definition.key === "finance")!;
    const perfTitle = `${title}\n${primary.title}`;
    const nonPerfNoise = /活动|落幕|汉服|免费乘车|演出|市集|游园|比选|招标|采购|中标候选|候选人|流标|废标|澄清|更正公告|招聘公告/.test(perfTitle) && !/财报|年报|经审核业绩|营业收入|净利润/.test(perfTitle);
    if (!nonPerfNoise && FINANCE_PERF_RE.test(title)) {
      return financeDef;
    }
    const categoryMatch = definitions.find((definition) => definition.key !== "finance" && definition.categories?.includes(primary.category ?? ""));
    if (categoryMatch) return categoryMatch;
  }
  const text = [title, ...items.flatMap((item) => [item.title, item.summary ?? "", ...item.tags])].join("\n");
  if (slug === "business") {
    const rights = definitions.find((definition) => definition.key === "rights")!;
    const titleText = [title, primary.title].join("\n");
    // A named concession / agency / contract leads with its operating mechanism; otherwise classify the media itself first.
    if (rights.patterns?.some((pattern) => pattern.test(titleText))) return rights;
    const mediaTopic = definitions.find((definition) => definition.key !== "rights" && definition.patterns?.some((pattern) => pattern.test(text)));
    if (mediaTopic) return mediaTopic;
    if (rights.patterns?.some((pattern) => pattern.test(text)) || /招标|采购|招商|招租|tender|procurement/i.test(text)) return rights;
    return definitions.at(-1)!;
  }
  if (slug === "commercial") {
    const titleText = [title, ...items.map((item) => item.title)].join("\n");
    const titleTopic = definitions.find((definition) => definition.patterns?.some((pattern) => pattern.test(titleText)));
    if (titleTopic) return titleTopic;
  }
  const fallbackPatterns = definitions.filter((definition) => !(slug === "overview" && definition.key === "finance"));
  return fallbackPatterns.find((definition) => definition.patterns?.some((pattern) => pattern.test(text))) ?? definitions.at(-1)!;
}

function timelineFor(items: AnnualItemCard[]): AnnualProjectTimelineEntry[] {
  const byStage = new Map<AnnualProjectStage, AnnualItemCard[]>();
  for (const item of items) {
    const { stage } = annualProjectStageForItem(item);
    const list = byStage.get(stage) ?? [];
    list.push(item);
    byStage.set(stage, list);
  }
  // One representative per reported stage preserves the event chain without repeating a cluster of same-stage reports.
  const known = ANNUAL_PROJECT_STAGES.filter((stage) => stage !== "unknown" && byStage.has(stage));
  const stages = known.length ? known : (["unknown"] as AnnualProjectStage[]);
  const restartedTender = byStage.get("tender")?.some((item) => /第二次|二次|再次|重新|重启|再启/.test(item.title))
    && byStage.has("suspended");
  return stages.flatMap((stage) => {
    const candidates = byStage.get(stage);
    if (!candidates?.length) return [];
    const item = representative(candidates);
    return [{ ...annualProjectStageForItem(item), item }];
  }).sort((a, b) => {
    const dateOrder = a.item.publishedAt.localeCompare(b.item.publishedAt);
    if (dateOrder) return dateOrder;
    // When failure and an explicitly restarted tender share a publication date, preserve the project sequence.
    if (restartedTender && a.stage === "suspended" && b.stage === "tender") return -1;
    if (restartedTender && a.stage === "tender" && b.stage === "suspended") return 1;
    return ANNUAL_PROJECT_STAGES.indexOf(a.stage) - ANNUAL_PROJECT_STAGES.indexOf(b.stage);
  });
}

function eventFromItems(args: {
  slug: AnnualSlug;
  story: AnnualStoryInput | null;
  items: AnnualItemCard[];
}): AnnualProjectEvent {
  const { slug, story, items } = args;
  const rep = representative(items);
  const title = story?.title || rep.title;
  const topic = topicFor(slug, title, items);
  const nationalOperationsDigest = items.some(isNationalOperationsDigest)
    || !!story && /^\d{1,2}月(?:全国)?城轨客运量/.test(story.title);
  const timeline = nationalOperationsDigest
    ? [{ stage: "unknown" as const, stageLabel: ANNUAL_PROJECT_STAGE_LABELS.unknown, stageEvidence: "unknown" as const, item: rep }]
    : timelineFor(items);
  const dates = items.map((item) => item.publishedAt).sort();
  const cityResults = nationalOperationsDigest ? [] : items.map(itemCities);
  const cities = [...new Set(cityResults.flatMap((result) => result.cities))];
  const cityEvidence: AnnualProjectEvent["cityEvidence"] = nationalOperationsDigest
    ? "unknown"
    : cities.length > 1
      ? "multiple"
      : cityResults.find((result) => result.cities.length)?.evidence ?? "unknown";
  const firstParty = items.filter((item) => item.firstParty).length;
  const subjectEntity = rep.entityIds.map((id) => ENTITIES[id]?.name).find(Boolean);
  return {
    id: story ? `story:${story.publicId}` : `item:${rep.id}`,
    storyId: story?.publicId ?? null,
    grouping: story ? "story" : "single",
    title,
    subject: subjectEntity ?? rep.sourceName.split(" · ")[0]!,
    fact: story?.digest?.trim() || rep.summary?.trim() || rep.reason?.trim() || rep.title,
    topicKey: topic.key,
    topicLabel: topic.title,
    city: cities.length ? cities.join(" / ") : null,
    cityAll: cities,
    cityEvidence,
    macroRegion: rep.macroRegion,
    ...(rep.eventRegion ? { eventRegion: rep.eventRegion } : {}),
    firstReportedAt: dates[0]!,
    lastReportedAt: dates.at(-1)!,
    reportedStages: timeline.map((entry) => entry.stage),
    timeline,
    representativeItem: rep,
    evidenceGrade: firstParty > 0 ? "A" : "B",
    sourceNature: firstParty === items.length ? "first_party" : firstParty > 0 ? "mixed" : "secondary",
  };
}

interface EventMetrics {
  totalCount: number;
  sourceCount: number;
  selectedCount: number;
  maxScore: number;
  spanDays: number;
}

function annualImpact(event: AnnualProjectEvent, metrics: EventMetrics): number {
  const rep = event.representativeItem;
  return (rep.selected ? 1000 : 0)
    + metrics.maxScore
    + Math.log2(1 + metrics.totalCount) * 8
    + Math.min(metrics.selectedCount, 20) * 1.5
    + Math.min(metrics.sourceCount, 10) * 2.5
    + Math.min(metrics.spanDays, 90) * 0.15
    + event.reportedStages.length * 4
    + (event.evidenceGrade === "A" ? 6 : 0)
    + (event.grouping === "story" ? 15 : 0)
    + Date.parse(event.lastReportedAt) / 1e13;
}

function beijingQuarterOf(iso: string): number {
  const month = beijingParts(new Date(iso)).month;
  return Math.floor((month - 1) / 3) + 1;
}

function buildPlaces(events: AnnualProjectEvent[]): AnnualIndustryPlace[] {
  const map = new Map<string, AnnualIndustryPlace>();
  for (const event of events) {
    const cities: Array<string | null> = event.cityAll.length > 0 ? event.cityAll : [null];
    for (const city of cities) {
      const key = city ? `city:${city}` : `region:${event.macroRegion}`;
      const existing = map.get(key);
      if (existing) existing.eventIds.push(event.id);
      else map.set(key, {
        key,
        label: city ?? MACRO_REGION_META[event.macroRegion].label,
        kind: city ? "city" : "region",
        macroRegion: event.macroRegion,
        area: annualAreaForCities(city ? [city] : [], event.macroRegion),
        evidence: event.cityEvidence,
        eventIds: [event.id],
      });
    }
  }
  return [...map.values()].sort((a, b) => {
    const areaOrder = ANNUAL_AREA_KEYS.indexOf(a.area) - ANNUAL_AREA_KEYS.indexOf(b.area);
    if (areaOrder !== 0) return areaOrder;
    if (a.kind !== b.kind) return a.kind === "city" ? -1 : 1;
    return a.label.localeCompare(b.label, "zh-CN");
  });
}

export function buildAnnualIndustry(args: {
  slug: AnnualSlug;
  stories: AnnualStoryInput[];
  standaloneItems: AnnualItemCard[];
  maxEvents?: number;
  /** Extra slots reserved for evidence-backed visual cases without replacing the core diversity sample. */
  imageEventQuota?: number;
}): AnnualIndustryReport {
  const { slug, stories, standaloneItems, maxEvents = 24, imageEventQuota = 0 } = args;
  const inTrack = (item: AnnualItemCard) => annualItemBelongsToTrack(slug, item);
  const scopedStories = stories.map((story) => ({ ...story, items: story.items.filter(inTrack) })).filter((story) => story.items.length > 0);
  const scopedStandaloneItems = standaloneItems.filter(inTrack);
  const metricsByEventId = new Map<string, EventMetrics>();
  const spanDaysOf = (event: AnnualProjectEvent) =>
    Math.max(0, Math.round((Date.parse(event.lastReportedAt) - Date.parse(event.firstReportedAt)) / 86_400_000));
  const storyEvents = scopedStories.map((story) => {
    const event = eventFromItems({ slug, story, items: story.items });
    metricsByEventId.set(event.id, {
      totalCount: story.items.length,
      sourceCount: new Set(story.items.map((item) => item.sourceId)).size,
      selectedCount: story.items.filter((item) => item.selected).length,
      maxScore: Math.max(0, ...story.items.map((item) => item.score ?? 0)),
      spanDays: spanDaysOf(event),
    });
    return event;
  });
  const coveredItems = new Set(scopedStories.flatMap((story) => story.items.map((item) => item.id)));
  const seenSingles = new Set<string>();
  const singleEvents = scopedStandaloneItems.flatMap((item) => {
    if (coveredItems.has(item.id) || seenSingles.has(item.id)) return [];
    seenSingles.add(item.id);
    const event = eventFromItems({ slug, story: null, items: [item] });
    metricsByEventId.set(event.id, {
      totalCount: 1,
      sourceCount: 1,
      selectedCount: item.selected ? 1 : 0,
      maxScore: item.score ?? 0,
      spanDays: 0,
    });
    return [event];
  });
  const defaultMetrics: EventMetrics = { totalCount: 1, sourceCount: 1, selectedCount: 0, maxScore: 0, spanDays: 0 };
  const candidates = [...storyEvents, ...singleEvents];
  const byQuality = [...candidates].sort((a, b) =>
    annualImpact(b, metricsByEventId.get(b.id) ?? defaultMetrics) - annualImpact(a, metricsByEventId.get(a.id) ?? defaultMetrics)
    || b.lastReportedAt.localeCompare(a.lastReportedAt));
  const selected: AnnualProjectEvent[] = [];
  const selectedIds = new Set<string>();
  const imageQuota = Math.max(0, Math.min(maxEvents, imageEventQuota));
  const baseTarget = maxEvents - imageQuota;
  const hasImage = (event: AnnualProjectEvent) => [event.representativeItem, ...event.timeline.map((entry) => entry.item)].some((item) => item.image);
  const take = (event: AnnualProjectEvent | undefined, cap = maxEvents) => {
    if (!event || selectedIds.has(event.id) || selected.length >= cap) return;
    selectedIds.add(event.id);
    selected.push(event);
  };

  // Pass 1: sector-normalized seed (top 1 event per topic).
  const topicDefs = topicsFor(slug);
  for (const topic of topicDefs) take(byQuality.find((event) => event.topicKey === topic.key), baseTarget);
  // Pass 2: macro-region seed (top 1 event per region).
  for (const region of MACRO_REGIONS) take(byQuality.find((event) => event.macroRegion === region), baseTarget);
  // Pass 3: Q1-Q4 full-year balance (up to 2 top selected events per quarter).
  if (baseTarget >= 12) {
    for (const q of [1, 2, 3, 4]) {
      let qTaken = selected.filter((event) => beijingQuarterOf(event.lastReportedAt) === q).length;
      for (const event of byQuality) {
        if (qTaken >= 2) break;
        if (!event.representativeItem.selected || selectedIds.has(event.id)) continue;
        if (beijingQuarterOf(event.lastReportedAt) !== q) continue;
        take(event, baseTarget);
        if (selectedIds.has(event.id)) qTaken += 1;
      }
    }
  }
  // Pass 4: modest latest-14-day seed so late-year developments enter the candidate pool without hijacking the hero slot.
  const latestTs = candidates.reduce((max, event) => Math.max(max, Date.parse(event.lastReportedAt) || 0), 0);
  const recentCutoff = latestTs - 14 * 24 * 3600 * 1000;
  const recentQuota = Math.min(3, Math.floor(baseTarget / 8));
  if (recentQuota > 0 && latestTs > 0) {
    let recentTaken = 0;
    for (const event of byQuality) {
      if (recentTaken >= recentQuota) break;
      if (selectedIds.has(event.id) || !event.representativeItem.selected) continue;
      if ((Date.parse(event.lastReportedAt) || 0) < recentCutoff) continue;
      take(event, baseTarget);
      if (selectedIds.has(event.id)) recentTaken += 1;
    }
  }
  // Pass 5: sector-normalized round-robin fill so no single topic starves other sectors.
  for (let round = 1; round <= 7; round++) {
    for (const topic of topicDefs) {
      if (selected.filter((item) => item.topicKey === topic.key).length >= 8) continue;
      const next = byQuality.find((event) => !selectedIds.has(event.id) && event.topicKey === topic.key);
      if (next) take(next, baseTarget);
    }
  }
  // Pass 6: fill remaining slots by full-year impact, then visual case quota.
  for (const event of byQuality) take(event, baseTarget);
  const imageGroupKeys = [...new Set(byQuality.filter(hasImage).map((event) => annualResearchGroupKeyForEvent(slug, event)))];
  while (selected.filter(hasImage).length < imageQuota) {
    let added = false;
    for (const groupKey of imageGroupKeys) {
      if (selected.filter(hasImage).length >= imageQuota) break;
      const event = byQuality.find((candidate) => !selectedIds.has(candidate.id) && hasImage(candidate) && annualResearchGroupKeyForEvent(slug, candidate) === groupKey);
      if (!event) continue;
      take(event);
      added = added || selectedIds.has(event.id);
    }
    if (!added) break;
  }
  for (const event of byQuality) take(event);

  const events = selected.sort((a, b) => b.lastReportedAt.localeCompare(a.lastReportedAt));
  // Deterministic fallback Top 5: sector-balanced (1 top event per distinct topic first, then backfill by full-year impact).
  const featured: AnnualProjectEvent[] = [];
  const featuredTopics = new Set<string>();
  for (const event of byQuality) {
    if (featured.length === 5) break;
    if (!selectedIds.has(event.id) || featuredTopics.has(event.topicKey)) continue;
    featuredTopics.add(event.topicKey);
    featured.push(event);
  }
  for (const event of byQuality) {
    if (featured.length === 5) break;
    if (selectedIds.has(event.id) && !featured.some((item) => item.id === event.id)) featured.push(event);
  }

  const themes = topicsFor(slug).flatMap(({ patterns: _patterns, categories: _categories, ...definition }) => {
    const eventIds = byQuality.filter((event) => selectedIds.has(event.id) && event.topicKey === definition.key).map((event) => event.id);
    return eventIds.length ? [{ ...definition, eventIds }] : [];
  });
  const sources = events.flatMap((event) => {
    const item = event.representativeItem;
    return [{
      label: item.sourceName,
      url: item.url,
      eventId: event.id,
      scope: `${event.topicLabel}${event.city ? ` · ${event.city}` : ""}`,
      sourceNature: item.firstParty ? "first_party" as const : "secondary" as const,
    }];
  }).filter((entry, index, list) => list.findIndex((other) => other.url === entry.url) === index);

  return {
    events,
    featuredEventIds: featured.map((event) => event.id),
    themes,
    places: buildPlaces(events),
    sources,
    research: buildAnnualResearch(slug, events, themes),
  };
}


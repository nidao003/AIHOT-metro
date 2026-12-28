// Deterministic research views over the exact same selected project events used by the annual report.
// A case has one primary research group so the distribution sums to the sample; other evidence stays on its timeline.
import {
  type AnnualIndustryTheme,
  type AnnualProjectEvent,
  type AnnualResearchGroup,
  type AnnualResearchReport,
  type AnnualSlug,
} from "@aihot/contracts/annual";
import { beijingDate } from "@aihot/contracts/time";

interface ResearchDefinition {
  key: string;
  label: string;
  definition: string;
  patterns?: RegExp[];
}

const ADVERTISING_GROUPS: ResearchDefinition[] = [
  {
    key: "rights",
    label: "经营权与资源交易",
    definition: "媒体业主或授权运营方出让广告经营权、代理权、租赁权或资源包；招商、候选、中标、签约仍分别记录。",
    patterns: [/经营权|代理权|租赁权|特许经营|独家经营|续签|续约|刊例|广告代理|合作代理|媒体资源|全媒体资源|广告.*(?:招商|招租|经营权)|concession|media rights/i],
  },
  {
    key: "measurement",
    label: "受众测量与效果反馈",
    definition: "公开材料涉及受众、触达、曝光、互动、到店或销售关联；指标归属和测量口径随原文保留。",
    patterns: [/受众|人流数据|客流数据|归因|效果衡量|销售数据|效果评估|监测报告|测量|监播|analytics|measurement|attribution|audience|sales data/i],
  },
  {
    key: "governance",
    label: "治理与公共空间",
    definition: "记录广告内容、密度、下刊、审核、公益内容与公共空间要求，不把单个城市动作外推为统一制度。",
    patterns: [/整改|广告密度|广告美学|广告审核|下刊|合规|公共空间|公益广告|环境足迹|内容规范|regulation|compliance/i],
  },
  {
    key: "campaign",
    label: "广告投放与品牌执行",
    definition: "品牌、公共机构或采购方为传播执行发起的投放、主题包装、联名与互动项目；甲方采购不属于媒体经营权出让。",
    patterns: [/广告投放|投放.*广告|品牌|广告主|促销|推广|联名|主题列车|主题站|专列|车身广告|灯箱广告|快闪|campaign|brand/i],
  },
  {
    key: "digital",
    label: "数字媒体与程序化交易",
    definition: "数字屏网络、DOOH 产品、联播、程序化购买与实时优化等媒体产品和交易机制。",
    patterns: [/数字屏|电子屏|数字广告|数字媒体|(?<![A-Za-z])LED(?![A-Za-z])|(?<![A-Za-z])LCD(?![A-Za-z])|大屏|DOOH|程序化|DV360|VIOOH|实时优化|数字联播|digital screen|programmatic|digital out.of.home/i],
  },
  {
    key: "scene",
    label: "场景媒体与内容创新",
    definition: "车站、列车、站台门、车厢、展览与内容 IP 形成的媒体产品及创意场景；未明确品牌投放的产品案例归入此处。",
    patterns: [/主题站|主题列车|专列|彩绘|车身|车厢|包站|站台门|集章|展览|创意|媒体产品|takeover|wrap|museum train|station domination/i],
  },
  {
    key: "media",
    label: "其他媒体产品与服务",
    definition: "无法归入上述主类的媒体经营、客户服务与创意执行案例；保留原始事实，不强行贴标签。",
  },
];

const COMMERCIAL_GROUPS: ResearchDefinition[] = [
  {
    key: "leasing",
    label: "商铺招商与空间运营",
    definition: "商铺、铺位与站内商业空间的招租、签约和运营调整；未披露实际业态时不推测未来经营类型。",
    patterns: [/招租|招商|租赁|出租|铺位|商铺.*(?:招标|挂牌|公募)|商业空间|商业点位|车站空间|场地|经营者公募|空间改造|经营调整|leasing|tenant|concession/i],
  },
  {
    key: "service",
    label: "生活与便民服务",
    definition: "理发、寄存、充电、洗衣、维修、临时进站及其他车站生活服务；服务上线不代表使用规模。",
    patterns: [/便民|理发|快剪|寄存|充电|洗衣|维修|自助设备|临时进站|行李|运动馆|健身|购票|票务|ticket|ticketing|locker|service/i],
  },
  {
    key: "food",
    label: "餐饮与食品",
    definition: "站内餐厅、咖啡、茶饮、早餐、烘焙、食品门店及其自动化售卖形态。",
    patterns: [/餐饮|咖啡|茶饮|鲜包|点心|烘焙|餐厅|食堂|早餐|饮品|奶茶|食品|冰淇淋|雪糕|restaurant|cafe|food|bakery/i],
  },
  {
    key: "retail",
    label: "便利零售与自助售卖",
    definition: "便利店、超市、花店、无人店、自动售货及其他日常零售；门店数量只按原项目口径记录。",
    patterns: [/零售|便利店|超市|商店|花店|商铺|自动售货|自助售卖|售卖机|开售|无人店|门店|联名水|shop|store|retail|vending|kiosk/i],
  },
  {
    key: "culture",
    label: "文创、快闪与体验",
    definition: "文创商品、IP 联名、主题快闪、市集、展览与文化体验；活动案例不代表长期业态结构。",
    patterns: [/文创|(?<![A-Za-z])IP(?![A-Za-z])|联名|快闪|市集|展览|巡展|科普|体验|主题店|pop[- ]?up|exhibition|merch/i],
  },
  {
    key: "other",
    label: "其他站内商业",
    definition: "公开材料尚不足以确定具体业态的站内商业事件；保留为独立类别，不作主观补全。",
  },
];

function eventText(event: AnnualProjectEvent): string {
  const item = event.representativeItem;
  // The current event leads its primary group. Background in other timeline items or broad classifier tags must not take over.
  return [event.title, event.fact, item.title, item.originalTitle ?? "", item.summary ?? ""].join("\n");
}

export function annualResearchGroupKeyForEvent(slug: AnnualSlug, event: AnnualProjectEvent): string {
  if (slug === "overview") return event.topicKey;
  const definitions = slug === "business" ? ADVERTISING_GROUPS : COMMERCIAL_GROUPS;
  const title = [event.title, event.representativeItem.title].join("\n");
  if (slug === "business") {
    // Awards are outcome / recognition items; background about a concession does not turn them into a rights transaction.
    if (/获奖|获\d+项|荣获|大奖|Awards?\b/i.test(title)) return "media";
    const explicitRights = /经营权|代理权|租赁权|特许经营|独家经营|广告代理|合作代理|媒体资源|全媒体资源|concession|media rights/i.test(title);
    if (!explicitRights && /广告投放|投放.*广告|广告媒体投放|营销服务/i.test(title)) return "campaign";
  }
  const text = eventText(event);
  const definition = definitions.find((candidate) => candidate.patterns?.some((pattern) => pattern.test(text))) ?? definitions.at(-1)!;
  return definition.key;
}

function groupedEvents(events: AnnualProjectEvent[], definitions: ResearchDefinition[]): AnnualResearchGroup[] {
  const groups = new Map<string, AnnualResearchGroup>();
  for (const definition of definitions) {
    groups.set(definition.key, { key: definition.key, label: definition.label, definition: definition.definition, eventIds: [] });
  }
  for (const event of events) {
    const key = annualResearchGroupKeyForEvent(definitions === ADVERTISING_GROUPS ? "business" : "commercial", event);
    groups.get(key)!.eventIds.push(event.id);
  }
  return definitions.flatMap((definition) => {
    const group = groups.get(definition.key)!;
    return group.eventIds.length ? [group] : [];
  });
}

export function buildAnnualResearch(
  slug: AnnualSlug,
  events: AnnualProjectEvent[],
  themes: AnnualIndustryTheme[],
): AnnualResearchReport {
  const groups = slug === "overview"
    ? themes.map((theme) => ({ key: theme.key, label: theme.title, definition: theme.summary, eventIds: [...theme.eventIds] }))
    : groupedEvents(events, slug === "business" ? ADVERTISING_GROUPS : COMMERCIAL_GROUPS);
  const monthMap = new Map<string, string[]>();
  for (const event of events) {
    // Publication month is explicit: it is not represented as the business occurrence date.
    const month = beijingDate(new Date(event.firstReportedAt)).slice(0, 7);
    monthMap.set(month, [...(monthMap.get(month) ?? []), event.id]);
  }
  const title = slug === "business" ? "广告经营案例研究" : slug === "commercial" ? "车站商业案例研究" : "年度项目事件研究";
  const scope = slug === "business"
    ? "按主要交易角色与项目事实单选归类；同一事件的数字屏、品牌和场景等信息仍保留在案例详情，不重复计数。"
    : slug === "commercial"
      ? "仅含站内及车站附属空间经营事件，不含 TOD、上盖物业和土地综合开发；按已披露实际业态归类，招租未明业态的单列。"
      : "按年度议题对精选项目事件单选归类，分布用于查看研究样本构成。";
  return {
    title,
    scope,
    sampleLabel: `精选 ${events.length} 个项目事件，经议题、区域与图文可读性分层选样；每个事件只进入一个主分类，数量与占比不代表行业规模、自然发生频率或市场份额。`,
    groups,
    months: [...monthMap.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, eventIds]) => ({ month, eventIds })),
  };
}

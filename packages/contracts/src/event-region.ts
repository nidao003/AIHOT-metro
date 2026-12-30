// Event-place geography classification for the annual report's 7 standard regions.
// 口径（2026-12-30 用户确认）：
// 1. 按「事件发生地」分，而不是按「发布信源所在地」分（外媒或全球聚合源报道的北京/成都项目归中国内地）。
// 2. 跨区域或未明确单一地点的全球新闻只计入「全部区域」（region = 'global'），不塞进「其他国家和地区」。
// 3. 港澳台永不进入海外/其他桶；「港铁」是企业名不是香港地名（港铁在成都项目归内地，港铁公司业绩归香港）。
// SQL（CASE WHEN ~*）与 JS（RegExp.test）共用同一份有序步骤表 EVENT_REGION_STEPS，保证逐条一致。

import { OVERSEAS_CITIES, OVERSEAS_SOURCE_ID_REGEX_SQL } from "./regions.ts";

export const HK_SOURCE_ID_REGEX_SQL = "^(?:(?:rss|web|json|search|x)-hk-|web-mtr-media-reports$)";
export const TW_MO_SOURCE_ID_REGEX_SQL = "^(?:rss|web|json|search|x)-(?:tw|mo)-";
export const JP_APAC_SOURCE_ID_REGEX_SQL =
  "^(?:(?:rss|web|json|search|x)-(?:jp|kr|sg|au|in)-|web-(?:tetsudo-news|tokyu-news|jr-cross-retail|jeki-info)$|web-(?:tokyu|jr)-|x-(?:tokyo-metro|jreast)$)";

export type EventRegionKey =
  | "mainland"
  | "hk"
  | "tw_mo"
  | "jp_apac"
  | "europe"
  | "americas"
  | "other"
  | "global";

export type AnnualEventRegionFilterKey =
  | "mainland"
  | "hk_tw_mo"
  | "jp_apac"
  | "europe"
  | "americas"
  | "other"
  | "global";

export function eventRegionFilterKey(key: EventRegionKey): AnnualEventRegionFilterKey {
  return key === "hk" || key === "tw_mo" ? "hk_tw_mo" : key;
}

/** 卡片与事件上的地域小标签：与 7 个区域按钮文字保持一致，跨区域单独如实标注。 */
export const ANNUAL_EVENT_REGION_LABEL: Record<AnnualEventRegionFilterKey, string> = {
  mainland: "中国内地",
  hk_tw_mo: "中国港澳台地区",
  jp_apac: "日本及其他亚太地区",
  europe: "欧洲",
  americas: "美洲",
  other: "其他国家和地区",
  global: "全球 / 跨区域",
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** POSIX ARE 与 JS RegExp 双兼容的正则源串：不用 \b 和环视，拉丁词用非字母边界。 */
function placeRegexSource(cn: readonly string[], en: readonly string[] = []): string {
  const parts: string[] = [];
  if (cn.length) parts.push(`(?:${cn.join("|")})`);
  if (en.length) parts.push(`(?:^|[^A-Za-z])(?:${en.map(escapeRegExp).join("|")})(?:[^A-Za-z]|$)`);
  return parts.join("|");
}

const HK_PLACE_RE = placeRegexSource(
  ["香港", "港岛", "港島", "九龙", "九龍", "新界", "屯马线", "屯馬綫", "屯马綫", "东铁线", "東鐵綫"],
  ["Hong Kong", "HongKong"],
);

const TW_MO_PLACE_RE = placeRegexSource(
  [
    "台湾", "台灣", "台北", "臺北", "新北", "桃园", "桃園", "台中", "臺中", "台南", "臺南", "高雄",
    "基隆", "新竹", "嘉义", "嘉義", "台东", "臺東", "花莲", "花蓮", "彰化", "屏东", "屏東",
    "澳门", "澳門", "氹仔", "凼仔",
  ],
  ["Taiwan", "Taipei", "New Taipei", "Kaohsiung", "Taichung", "Tainan", "Taoyuan", "Keelung", "Hsinchu", "Macau", "Macao"],
);

const MAINLAND_PLACE_RE = placeRegexSource(
  [
    "北京", "上海", "天津", "重庆", "廣州", "广州", "深圳", "武汉", "武漢", "成都", "杭州", "南京", "苏州", "蘇州",
    "西安", "郑州", "鄭州", "长沙", "長沙", "青岛", "青島", "沈阳", "沈陽", "大连", "大連", "宁波", "寧波",
    "无锡", "無錫", "合肥", "福州", "厦门", "廈門", "南昌", "济南", "濟南", "昆明", "南宁", "南寧", "贵阳", "貴陽",
    "兰州", "蘭州", "乌鲁木齐", "烏魯木齊", "哈尔滨", "哈爾濱", "长春", "長春", "石家庄", "石家莊", "太原",
    "呼和浩特", "徐州", "南通", "洛阳", "洛陽", "温州", "溫州", "常州", "绍兴", "紹興", "台州", "嘉兴", "嘉興",
    "金华", "金華", "佛山", "东莞", "東莞", "芜湖", "蕪湖", "泉州", "珠海", "中山", "惠州", "唐山", "烟台", "煙台",
    "内地", "內地",
  ],
  [
    "Beijing", "Shanghai", "Tianjin", "Chongqing", "Guangzhou", "Shenzhen", "Wuhan", "Chengdu", "Hangzhou",
    "Nanjing", "Suzhou", "Xi an", "Xi'an", "Xian", "Zhengzhou", "Changsha", "Qingdao", "Shenyang", "Dalian",
    "Ningbo", "Wuxi", "Hefei", "Fuzhou", "Xiamen", "Nanchang", "Jinan", "Kunming", "Nanning", "Guiyang",
    "Lanzhou", "Urumqi", "Harbin", "Changchun", "Shijiazhuang", "Taiyuan", "Hohhot", "Xuzhou", "Nantong", "Luoyang",
  ],
);

const JP_APAC_PLACE_RE = placeRegexSource(
  [
    "东京", "東京", "大阪", "名古屋", "京都", "横滨", "橫濱", "福冈", "福岡", "札幌", "仙台", "神户", "神戶",
    "广岛", "広島", "埼玉", "千叶", "千葉", "登户", "登戶", "首尔", "首爾", "釜山", "大邱", "仁川", "京畿", "济州", "濟州",
    "新加坡", "吉隆坡", "曼谷", "雅加达", "雅加達", "马尼拉", "馬尼拉", "河内", "河內", "胡志明", "岘港", "峴港",
    "新德里", "德里", "孟买", "孟買", "班加罗尔", "班加羅爾", "浦那", "海得拉巴", "加尔各答", "加爾各答", "金奈",
    "艾哈迈达巴德", "斋普尔", "齋普爾",
    "悉尼", "墨尔本", "墨爾本", "布里斯班", "珀斯", "阿德莱德", "阿德萊德", "奥克兰", "奧克蘭", "惠灵顿", "惠靈頓", "黄金海岸",
    "日本", "韩国", "南韓", "南韩", "马来西亚", "馬來西亞", "泰国", "泰國", "印尼", "印度尼西亚", "印尼", "越南",
    "菲律宾", "菲律賓", "印度", "澳大利亚", "澳洲", "新西兰", "新西蘭",
  ],
  [
    "Tokyo", "Osaka", "Nagoya", "Kyoto", "Yokohama", "Fukuoka", "Sapporo", "Sendai", "Kobe", "Hiroshima", "Chiba",
    "Seoul", "Busan", "Daegu", "Incheon", "Singapore", "Kuala Lumpur", "Bangkok", "Jakarta", "Manila", "Hanoi",
    "Ho Chi Minh", "Delhi", "Mumbai", "Bengaluru", "Bangalore", "Pune", "Hyderabad", "Kolkata", "Chennai",
    "Sydney", "Melbourne", "Brisbane", "Perth", "Auckland", "Wellington", "Japan", "Japanese", "Korea", "Korean",
    "Malaysia", "Thailand", "Indonesia", "Vietnam", "Vietnamese", "Philippines", "Philippine", "India", "Indian",
    "Australia", "Australian", "New Zealand",
  ],
);

const EUROPE_PLACE_RE = placeRegexSource(
  [
    "伦敦", "倫敦", "巴黎", "柏林", "慕尼黑", "汉堡", "漢堡", "法兰克福", "法蘭克福", "科隆", "杜塞尔多夫", "杜塞道夫",
    "斯图加特", "斯圖加特", "纽伦堡", "紐倫堡", "阿姆斯特丹", "鹿特丹", "海牙", "布鲁塞尔", "布魯塞爾", "安特卫普",
    "马德里", "馬德里", "巴塞罗那", "巴塞隆納", "罗马", "羅馬", "米兰", "米蘭", "都灵", "都靈", "那不勒斯", "佛罗伦萨",
    "威尼斯", "维也纳", "維也納", "苏黎世", "蘇黎世", "日内瓦", "日內瓦", "卢森堡", "盧森堡", "斯德哥尔摩", "斯德哥爾摩",
    "哥德堡", "奥斯陆", "奧斯陸", "哥本哈根", "赫尔辛基", "赫爾辛基", "华沙", "華沙", "克拉科夫", "布拉格", "布达佩斯",
    "布達佩斯", "布加勒斯特", "贝尔格莱德", "貝爾格萊德", "雅典", "塞萨洛尼基", "塞薩洛尼基", "里斯本", "波尔图",
    "波爾圖", "都柏林", "格拉斯哥", "曼彻斯特", "曼徹斯特", "伯明翰", "纽卡斯尔", "紐卡斯爾", "利物浦", "爱丁堡", "愛丁堡",
    "英国", "英國", "德国", "德國", "法国", "法國", "意大利", "西班牙", "荷兰", "荷蘭", "比利时", "比利時", "瑞士",
    "奥地利", "奧地利", "瑞典", "挪威", "丹麦", "丹麥", "芬兰", "芬蘭", "波兰", "波蘭", "捷克", "匈牙利", "罗马尼亚",
    "羅馬尼亞", "塞尔维亚", "塞爾維亞", "希腊", "希臘", "葡萄牙", "爱尔兰", "愛爾蘭", "乌克兰", "烏克蘭", "俄罗斯", "俄羅斯",
    "欧洲", "歐洲", "欧盟", "歐盟",
  ],
  [
    "London", "Paris", "Berlin", "Munich", "Hamburg", "Frankfurt", "Cologne", "Dusseldorf", "Stuttgart", "Amsterdam",
    "Rotterdam", "Brussels", "Madrid", "Barcelona", "Rome", "Milan", "Turin", "Naples", "Vienna", "Zurich", "Geneva",
    "Luxembourg", "Stockholm", "Oslo", "Copenhagen", "Helsinki", "Warsaw", "Prague", "Budapest", "Bucharest", "Belgrade",
    "Athens", "Lisbon", "Dublin", "Glasgow", "Manchester", "Birmingham", "Newcastle", "Liverpool", "Edinburgh",
    "United Kingdom", "Britain", "British", "England", "English", "Germany", "German", "France", "French", "Italy",
    "Italian", "Spain", "Spanish", "Netherlands", "Dutch", "Belgium", "Switzerland", "Swiss", "Austria", "Sweden",
    "Swedish", "Norway", "Norwegian", "Denmark", "Finland", "Poland", "Polish", "Czech", "Hungary", "Serbia", "Serbian",
    "Greece", "Greek", "Portugal", "Ireland", "Ireland", "Europe", "European",
  ],
);

const AMERICAS_PLACE_RE = placeRegexSource(
  [
    "纽约", "紐約", "洛杉矶", "洛杉磯", "芝加哥", "旧金山", "舊金山", "三藩市", "华盛顿", "華盛頓", "波士顿", "波士頓",
    "费城", "費城", "西雅图", "西雅圖", "波特兰", "波特蘭", "亚特兰大", "亞特蘭大", "迈阿密", "邁阿密", "丹佛", "休斯顿",
    "休斯頓", "达拉斯", "達拉斯", "克利夫兰", "檀香山", "凤凰城", "鳳凰城", "圣保罗", "聖保羅", "圣迭戈", "聖迭戈",
    "圣地亚哥", "聖地亞哥", "圣地牙哥", "里约热内卢", "里約熱內盧", "巴西利亚", "巴西利亞", "布宜诺斯艾利斯", "利马", "利馬",
    "波哥大", "麦德林", "墨西哥城", "蒙特雷", "瓜达拉哈拉", "多伦多", "多倫多", "蒙特利尔", "蒙特利爾", "温哥华", "溫哥華",
    "渥太华", "渥太華", "卡尔加里", "卡爾加里", "美国", "美國", "加拿大", "墨西哥", "巴西", "阿根廷", "智利", "秘鲁", "祕魯",
    "哥伦比亚", "哥倫比亞", "乌拉圭", "巴拉圭", "哥斯达黎加", "巴拿马", "厄瓜多尔", "委内瑞拉", "拉美", "拉丁美洲", "北美", "南美",
  ],
  [
    "New York", "Los Angeles", "Chicago", "San Francisco", "Washington", "Boston", "Philadelphia", "Seattle",
    "Portland", "Atlanta", "Miami", "Denver", "Houston", "Dallas", "Cleveland", "Honolulu", "San Diego", "Santiago",
    "Sao Paulo", "São Paulo", "Buenos Aires", "Lima", "Bogota", "Bogotá", "Mexico City", "Monterrey", "Toronto",
    "Montreal", "Vancouver", "Ottawa", "United States", "America", "American", "Canada", "Canadian", "Mexico",
    "Mexican", "Brazil", "Brazilian", "Argentina", "Argentine", "Chile", "Chilean", "Peru", "Colombia", "Latin America",
  ],
);

const OTHER_PLACE_RE = placeRegexSource(
  [
    "迪拜", "杜拜", "阿布扎比", "多哈", "利雅得", "吉达", "吉達", "麦加", "麥加", "特拉维夫", "特拉維夫", "耶路撒冷",
    "伊斯坦布尔", "伊斯坦堡", "安卡拉", "伊兹密尔", "开罗", "開羅", "约翰内斯堡", "約翰內斯堡", "开普敦", "開普敦",
    "比勒陀利亚", "德班", "拉各斯", "阿布贾", "内罗毕", "內羅畢", "卡萨布兰卡", "卡薩布蘭卡", "阿尔及尔", "阿爾及爾",
    "突尼斯", "亚的斯亚贝巴", "亚的斯亞貝巴", "阿拉木图", "阿拉木圖", "阿斯塔纳", "阿斯塔納", "塔什干", "塔什幹",
    "阿什哈巴德", "比什凯克", "杜尚别", "巴库", "巴庫", "第比利斯", "埃里温",
    "阿联酋", "阿聯酋", "沙特", "卡塔尔", "卡塔爾", "科威特", "巴林", "阿曼", "以色列", "土耳其", "伊朗", "伊拉克",
    "约旦", "約旦", "黎巴嫩", "埃及", "南非", "尼日利亚", "尼日利亞", "肯尼亚", "肯尼亞", "摩洛哥", "阿尔及利亚",
    "阿爾及利亞", "埃塞俄比亚", "加纳", "坦桑尼亚", "哈萨克斯坦", "哈薩克斯坦", "乌兹别克斯坦", "烏茲別克斯坦",
    "土库曼斯坦", "吉尔吉斯斯坦", "阿塞拜疆", "格鲁吉亚", "亚美尼亚", "中东", "中東", "西亚", "西亞", "非洲", "中亚", "中亞",
  ],
  [
    "Dubai", "Abu Dhabi", "Doha", "Riyadh", "Jeddah", "Tel Aviv", "Jerusalem", "Istanbul", "Ankara", "Cairo",
    "Johannesburg", "Cape Town", "Lagos", "Nairobi", "Casablanca", "Algiers", "Tunis", "Almaty", "Astana", "Tashkent",
    "Baku", "Tbilisi", "Saudi", "Qatar", "Kuwait", "Bahrain", "Oman", "Israel", "Israeli", "Turkey", "Turkish",
    "Iran", "Iraq", "Egypt", "Egyptian", "Africa", "African", "Morocco", "Moroccan", "Nigeria", "Kenya", "Kazakhstan",
    "Uzbekistan", "Middle East",
  ],
);

export const EVENT_REGION_PLACE_RE_SOURCE: Record<Exclude<EventRegionKey, "global">, string> = {
  hk: HK_PLACE_RE,
  tw_mo: TW_MO_PLACE_RE,
  mainland: MAINLAND_PLACE_RE,
  jp_apac: JP_APAC_PLACE_RE,
  europe: EUROPE_PLACE_RE,
  americas: AMERICAS_PLACE_RE,
  other: OTHER_PLACE_RE,
};

/** 标题阶段优先级：港澳台本地地名最优先（绝不漏去海外），其后内地城市，再各大洲与其他国家地区。 */
const TITLE_PLACE_PRIORITY = ["hk", "tw_mo", "mainland", "jp_apac", "europe", "americas", "other"] as const;

export interface EventRegionCondition {
  field: "title" | "tags" | "sourceId";
  pattern: string;
  negate?: boolean;
}

export interface EventRegionStep {
  then: EventRegionKey;
  all: EventRegionCondition[];
}

const titleOrTags = (field: "title" | "tags"): EventRegionStep[] =>
  TITLE_PLACE_PRIORITY.map((key) => ({
    then: key,
    all: [{ field, pattern: EVENT_REGION_PLACE_RE_SOURCE[key] }],
  }));

const EUROPE_SOURCE_PREFIX_SQL = "^(?:(?:rss|web|json|search|x)-(?:uk|gb|fr|de|es|it|nl|be|ch|at|se|no|dk|fi|ie|pt|lu|pl|cz|gr|ro|bg|hu|si|sk|hr|ee|lv|lt|eu|rs)-)";
const AMERICAS_SOURCE_PREFIX_SQL = "^(?:(?:rss|web|json|search|x)-(?:us|ca|mx|br|ar|cl|pe|co|uy|cr|py|pa|ec)-)";
const EUROPE_DEDICATED_SOURCE_IDS = [...new Set(OVERSEAS_CITIES.filter((c) => c.continent === "eu").flatMap((c) => c.sourceIds))];
const AMERICAS_DEDICATED_SOURCE_IDS = [...new Set(OVERSEAS_CITIES.filter((c) => c.continent === "na").flatMap((c) => c.sourceIds))];
const SOURCE_IDS_SQL_RE_ESCAPE = (s: string) => escapeRegExp(s);
const EUROPE_DEDICATED_RE = EUROPE_DEDICATED_SOURCE_IDS.length
  ? `^(?:${EUROPE_DEDICATED_SOURCE_IDS.map(SOURCE_IDS_SQL_RE_ESCAPE).join("|")})$`
  : "a^";
const AMERICAS_DEDICATED_RE = AMERICAS_DEDICATED_SOURCE_IDS.length
  ? `^(?:${AMERICAS_DEDICATED_SOURCE_IDS.map(SOURCE_IDS_SQL_RE_ESCAPE).join("|")})$`
  : "a^";

const MAINLAND_ENTITY_TAG_RE =
  "(?:^|,)entity:(?:shmetro|bjsubway|bjmoa|mtr-bj|bii|bii-dev|gzmtr|szmc|mtrsz|szmc-comm|szmc-prop|cdmetro|cdmetro-tod|whrt|hzmetro|mtr-hz|njmetro|cqmetro|xianrail|szmtr|zzmetro|csmtr|qdmetro|tjgdjt|symtc|nbmetro|hfgdjt|wxmetro|fmtr|dggdjt|xmgdjt|fzmetro|hrbdt|lzgdjt|sjzmetro|ncmtr|urumqi|lysubway|xzmetro|ntmetro|dltransgrp|gyurt)(?:,|$)";
const HK_ENTITY_TAG_RE = "(?:^|,)entity:(?:mtr|hk-mtr)(?:,|$)";
const APAC_ENTITY_TAG_RE = "(?:^|,)entity:(?:tokyometro|toei)(?:,|$)";

/** 标题含“海外/全球/国际”时，国内综合源稿件视为跨区域全球议题而非中国内地事件。 */
export const GLOBAL_SCOPE_TITLE_RE_SOURCE = "海外|境外|全球|国际|国外|國際|Global";

const EUROPE_SOURCE_STEPS: EventRegionStep[] = [
  { then: "europe", all: [{ field: "sourceId", pattern: EUROPE_SOURCE_PREFIX_SQL }] },
  { then: "europe", all: [{ field: "sourceId", pattern: EUROPE_DEDICATED_RE }] },
];
const AMERICAS_SOURCE_STEPS: EventRegionStep[] = [
  { then: "americas", all: [{ field: "sourceId", pattern: AMERICAS_SOURCE_PREFIX_SQL }] },
  { then: "americas", all: [{ field: "sourceId", pattern: AMERICAS_DEDICATED_RE }] },
];

/**
 * Ordered decision steps shared verbatim by JS classifier and SQL CASE.
 * Tags are joined with "," in both implementations so entity regexes using (?:^|,) work identically.
 */
export const EVENT_REGION_DECISION_STEPS: readonly EventRegionStep[] = [
  // 1. 标题明确地名（最可信的事件发生地信号）
  ...titleOrTags("title"),
  // 2. 标签与实体（内地运营主体标签优先于港铁母公司标签，避免港铁内地合资项目误归香港）
  { then: "mainland", all: [{ field: "tags", pattern: MAINLAND_ENTITY_TAG_RE }] },
  { then: "hk", all: [{ field: "tags", pattern: HK_ENTITY_TAG_RE }] },
  { then: "jp_apac", all: [{ field: "tags", pattern: APAC_ENTITY_TAG_RE }] },
  ...titleOrTags("tags"),
  // 3. 无具体城市时的企业/全国行业锚点
  { then: "hk", all: [{ field: "title", pattern: "港铁|港鐵|香港铁路|香港鐵路" }] },
  { then: "mainland", all: [{ field: "title", pattern: "中国城市轨道交通协会|中國城市軌道交通協會|全国城市轨道交通|全国城轨|城轨协会" }] },
  // 4. 信源兜底：仅对地域明确的专属信源回退（标题与标签完全无可识别地点时）
  { then: "hk", all: [{ field: "sourceId", pattern: HK_SOURCE_ID_REGEX_SQL }] },
  { then: "tw_mo", all: [{ field: "sourceId", pattern: TW_MO_SOURCE_ID_REGEX_SQL }] },
  { then: "jp_apac", all: [{ field: "sourceId", pattern: JP_APAC_SOURCE_ID_REGEX_SQL }] },
  ...EUROPE_SOURCE_STEPS,
  ...AMERICAS_SOURCE_STEPS,
  // 国内非海外信源且无具体地名：标题讲海外/全球趋势 → 跨区域（只进全部区域），否则视为国内行业动态 → 中国内地
  {
    then: "global",
    all: [
      { field: "sourceId", pattern: OVERSEAS_SOURCE_ID_REGEX_SQL, negate: true },
      { field: "title", pattern: GLOBAL_SCOPE_TITLE_RE_SOURCE },
    ],
  },
  {
    then: "mainland",
    all: [{ field: "sourceId", pattern: OVERSEAS_SOURCE_ID_REGEX_SQL, negate: true }],
  },
  // 全球聚合源（海外地铁资讯、全球 OOH 媒体、UITP 全球等）无明确地点 → 跨区域，绝不塞进「其他国家和地区」
  { then: "global", all: [] },
];

export interface EventRegionInput {
  sourceId: string;
  title: string;
  originalTitle?: string | null;
  tags?: readonly string[] | null;
}

const compiledStepRegex = new Map<EventRegionCondition, RegExp>();
function conditionRegex(cond: EventRegionCondition): RegExp {
  let re = compiledStepRegex.get(cond);
  if (!re) {
    re = new RegExp(cond.pattern, "i");
    compiledStepRegex.set(cond, re);
  }
  return re;
}

function stepMatches(step: EventRegionStep, input: EventRegionInput): boolean {
  const titleText = `${input.title}\n${input.originalTitle ?? ""}`;
  const tagText = (input.tags ?? []).join(",");
  return step.all.every((cond) => {
    const value = cond.field === "title" ? titleText : cond.field === "tags" ? tagText : input.sourceId;
    const hit = conditionRegex(cond).test(value);
    return cond.negate ? !hit : hit;
  });
}

export function classifyAnnualEventRegion(input: EventRegionInput): EventRegionKey {
  for (const step of EVENT_REGION_DECISION_STEPS) {
    if (stepMatches(step, input)) return step.then;
  }
  return "global";
}

/** 供 SQL 复用：将有序步骤交给后端用 sql 模板拼成 CASE WHEN（参数绑定正则，零拼接注入）。 */
export function classifyAnnualEventRegionFilterKey(input: EventRegionInput): AnnualEventRegionFilterKey {
  return eventRegionFilterKey(classifyAnnualEventRegion(input));
}

/** 事件级 MacroRegionKey 映射（供沿用旧 5 宏区类型的研究结构聚合使用）。 */
export function eventRegionToMacroRegion(key: EventRegionKey): "mainland" | "hk" | "tw_mo" | "jp_apac" | "eu_na" {
  if (key === "mainland") return "mainland";
  if (key === "hk") return "hk";
  if (key === "tw_mo") return "tw_mo";
  if (key === "jp_apac") return "jp_apac";
  return "eu_na";
}

const CITY_LABEL_DEFS: ReadonlyArray<readonly [string, readonly string[], readonly string[]]> = [
  ["香港", ["香港", "港岛", "九龙", "新界"], ["Hong Kong"]],
  ["台北", ["台北", "臺北"], ["Taipei"]],
  ["新北", ["新北"], ["New Taipei"]],
  ["桃园", ["桃园", "桃園"], ["Taoyuan"]],
  ["台中", ["台中", "臺中"], ["Taichung"]],
  ["高雄", ["高雄"], ["Kaohsiung"]],
  ["台南", ["台南", "臺南"], ["Tainan"]],
  ["澳门", ["澳门", "澳門", "氹仔"], ["Macau", "Macao"]],
  ["北京", ["北京"], ["Beijing"]], ["上海", ["上海"], ["Shanghai"]], ["天津", ["天津"], ["Tianjin"]],
  ["重庆", ["重庆", "重慶"], ["Chongqing"]], ["广州", ["广州", "廣州"], ["Guangzhou"]], ["深圳", ["深圳"], ["Shenzhen"]],
  ["武汉", ["武汉", "武漢"], ["Wuhan"]], ["成都", ["成都"], ["Chengdu"]], ["杭州", ["杭州"], ["Hangzhou"]],
  ["南京", ["南京"], ["Nanjing"]], ["苏州", ["苏州", "蘇州"], ["Suzhou"]], ["西安", ["西安"], ["Xi'an", "Xian"]],
  ["郑州", ["郑州", "鄭州"], ["Zhengzhou"]], ["长沙", ["长沙", "長沙"], ["Changsha"]], ["青岛", ["青岛", "青島"], ["Qingdao"]],
  ["沈阳", ["沈阳", "瀋陽"], ["Shenyang"]], ["大连", ["大连", "大連"], ["Dalian"]], ["宁波", ["宁波", "寧波"], ["Ningbo"]],
  ["无锡", ["无锡", "無錫"], ["Wuxi"]], ["合肥", ["合肥"], ["Hefei"]], ["福州", ["福州"], ["Fuzhou"]],
  ["厦门", ["厦门", "廈門"], ["Xiamen"]], ["南昌", ["南昌"], ["Nanchang"]], ["济南", ["济南", "濟南"], ["Jinan"]],
  ["昆明", ["昆明"], ["Kunming"]], ["南宁", ["南宁", "南寧"], ["Nanning"]], ["贵阳", ["贵阳", "貴陽"], ["Guiyang"]],
  ["兰州", ["兰州", "蘭州"], ["Lanzhou"]], ["乌鲁木齐", ["乌鲁木齐", "烏魯木齊"], ["Urumqi"]],
  ["哈尔滨", ["哈尔滨", "哈爾濱"], ["Harbin"]], ["长春", ["长春", "長春"], ["Changchun"]],
  ["石家庄", ["石家庄", "石家莊"], ["Shijiazhuang"]], ["太原", ["太原"], ["Taiyuan"]], ["呼和浩特", ["呼和浩特"], ["Hohhot"]],
  ["徐州", ["徐州"], ["Xuzhou"]], ["南通", ["南通"], ["Nantong"]], ["洛阳", ["洛阳", "洛陽"], ["Luoyang"]],
  ["温州", ["温州", "溫州"], ["Wenzhou"]], ["常州", ["常州"], ["Changzhou"]], ["佛山", ["佛山"], ["Foshan"]], ["东莞", ["东莞", "東莞"], ["Dongguan"]],
  ["东京", ["东京", "東京"], ["Tokyo"]], ["大阪", ["大阪"], ["Osaka"]], ["名古屋", ["名古屋"], ["Nagoya"]],
  ["横滨", ["横滨", "橫濱"], ["Yokohama"]], ["福冈", ["福冈", "福岡"], ["Fukuoka"]], ["札幌", ["札幌"], ["Sapporo"]],
  ["首尔", ["首尔", "首爾"], ["Seoul"]], ["釜山", ["釜山"], ["Busan"]], ["新加坡", ["新加坡"], ["Singapore"]],
  ["吉隆坡", ["吉隆坡"], ["Kuala Lumpur"]], ["曼谷", ["曼谷"], ["Bangkok"]], ["雅加达", ["雅加达", "雅加達"], ["Jakarta"]],
  ["新德里", ["新德里", "德里"], ["New Delhi", "Delhi"]], ["孟买", ["孟买", "孟買"], ["Mumbai"]],
  ["班加罗尔", ["班加罗尔", "班加羅爾"], ["Bengaluru", "Bangalore"]], ["浦那", ["浦那"], ["Pune"]], ["金奈", ["金奈"], ["Chennai"]],
  ["悉尼", ["悉尼"], ["Sydney"]], ["墨尔本", ["墨尔本", "墨爾本"], ["Melbourne"]], ["布里斯班", ["布里斯班"], ["Brisbane"]], ["珀斯", ["珀斯"], ["Perth"]],
  ["伦敦", ["伦敦", "倫敦"], ["London"]], ["巴黎", ["巴黎"], ["Paris"]], ["柏林", ["柏林"], ["Berlin"]], ["慕尼黑", ["慕尼黑"], ["Munich"]],
  ["汉堡", ["汉堡", "漢堡"], ["Hamburg"]], ["法兰克福", ["法兰克福", "法蘭克福"], ["Frankfurt"]], ["杜塞尔多夫", ["杜塞尔多夫", "杜塞道夫"], ["Dusseldorf"]],
  ["阿姆斯特丹", ["阿姆斯特丹"], ["Amsterdam"]], ["布鲁塞尔", ["布鲁塞尔", "布魯塞爾"], ["Brussels"]],
  ["马德里", ["马德里", "馬德里"], ["Madrid"]], ["巴塞罗那", ["巴塞罗那", "巴塞隆納"], ["Barcelona"]],
  ["罗马", ["罗马", "羅馬"], ["Rome"]], ["米兰", ["米兰", "米蘭"], ["Milan"]], ["维也纳", ["维也纳", "維也納"], ["Vienna"]],
  ["苏黎世", ["苏黎世", "蘇黎世"], ["Zurich"]], ["卢森堡", ["卢森堡", "盧森堡"], ["Luxembourg"]],
  ["斯德哥尔摩", ["斯德哥尔摩", "斯德哥爾摩"], ["Stockholm"]], ["奥斯陆", ["奥斯陆", "奧斯陸"], ["Oslo"]],
  ["哥本哈根", ["哥本哈根"], ["Copenhagen"]], ["赫尔辛基", ["赫尔辛基", "赫爾辛基"], ["Helsinki"]],
  ["华沙", ["华沙", "華沙"], ["Warsaw"]], ["布拉格", ["布拉格"], ["Prague"]], ["布达佩斯", ["布达佩斯", "布達佩斯"], ["Budapest"]],
  ["贝尔格莱德", ["贝尔格莱德", "貝爾格萊德"], ["Belgrade"]], ["雅典", ["雅典"], ["Athens"]], ["里斯本", ["里斯本"], ["Lisbon"]],
  ["都柏林", ["都柏林"], ["Dublin"]], ["纽卡斯尔", ["纽卡斯尔", "紐卡斯爾"], ["Newcastle"]], ["曼彻斯特", ["曼彻斯特", "曼徹斯特"], ["Manchester"]],
  ["纽约", ["纽约", "紐約"], ["New York"]], ["洛杉矶", ["洛杉矶", "洛杉磯"], ["Los Angeles"]], ["芝加哥", ["芝加哥"], ["Chicago"]],
  ["旧金山", ["旧金山", "舊金山"], ["San Francisco"]], ["华盛顿", ["华盛顿", "華盛頓"], ["Washington"]], ["波士顿", ["波士顿", "波士頓"], ["Boston"]],
  ["多伦多", ["多伦多", "多倫多"], ["Toronto"]], ["温哥华", ["温哥华", "溫哥華"], ["Vancouver"]], ["墨西哥城", ["墨西哥城"], ["Mexico City"]],
  ["圣保罗", ["圣保罗", "聖保羅"], ["Sao Paulo"]], ["圣地亚哥", ["圣地亚哥", "圣迭戈", "聖地亞哥"], ["Santiago", "San Diego"]],
  ["布宜诺斯艾利斯", ["布宜诺斯艾利斯"], ["Buenos Aires"]], ["波哥大", ["波哥大"], ["Bogota"]],
  ["迪拜", ["迪拜", "杜拜"], ["Dubai"]], ["阿布扎比", ["阿布扎比"], ["Abu Dhabi"]], ["多哈", ["多哈"], ["Doha"]],
  ["利雅得", ["利雅得"], ["Riyadh"]], ["伊斯坦布尔", ["伊斯坦布尔", "伊斯坦堡"], ["Istanbul"]],
  ["开罗", ["开罗", "開羅"], ["Cairo"]], ["约翰内斯堡", ["约翰内斯堡", "約翰內斯堡"], ["Johannesburg"]],
  ["阿拉木图", ["阿拉木图", "阿拉木圖"], ["Almaty"]], ["塔什干", ["塔什干", "塔什幹"], ["Tashkent"]],
];

/** [城市名, 正则源串]：供研究事件提取城市标签，与事件发生地分类保持同一词库。 */
export const EVENT_CITY_LABEL_PATTERNS: ReadonlyArray<readonly [string, string]> = CITY_LABEL_DEFS.map(
  ([label, cn, en]) => [label, placeRegexSource(cn, en)] as const,
);

import type { AnnualRegionFilter } from "./annual.ts";

/** 每个 AnnualRegionFilter 允许的事件区域集合（null 表示全部区域）。 */
export function eventRegionKeysForFilter(filter: AnnualRegionFilter): EventRegionKey[] | null {
  if (filter === "all") return null;
  if (filter === "mainland") return ["mainland"];
  if (filter === "hk_tw_mo") return ["hk", "tw_mo"];
  if (filter === "hk") return ["hk"];
  if (filter === "tw_mo") return ["tw_mo"];
  if (filter === "jp_apac") return ["jp_apac"];
  if (filter === "europe") return ["europe"];
  if (filter === "americas") return ["americas"];
  if (filter === "other") return ["other"];
  if (filter === "cn") return ["mainland", "hk", "tw_mo"];
  if (filter === "overseas") return ["jp_apac", "europe", "americas", "other"];
  if (filter === "eu_na") return ["europe", "americas", "other"];
  return ["mainland"];
}

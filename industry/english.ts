// 英文版用的行业词：类别、标签、主题和公司的英文名。键是 taxonomy.ts、topics.json 里的中文写法或 key；
// 换行业时和它们一起改。网页英文页和英文的公开接口都读这里，没写到的词照原样显示；tests/industry-english.standalone.test.ts 检查都写到了。
import type { CATEGORIES } from "./taxonomy.ts";

type CategoryKey = (typeof CATEGORIES)[number]["key"];

/** 类别：筛选标签、分类 RSS 标题、日报栏目。 */
export const CATEGORY_EN: Record<CategoryKey, { label: string; feedLabel: string; section: string }> = {
  "planning-construction": { label: "Planning & Build", feedLabel: "Planning & Construction", section: "Line planning & construction" },
  "operations-safety": { label: "Operations & Safety", feedLabel: "Operations & Safety", section: "Operations & safety" },
  "passenger-flow": { label: "Ridership", feedLabel: "Ridership & Capacity", section: "Ridership & capacity" },
  "tod-development": { label: "TOD", feedLabel: "TOD & Property", section: "TOD & property development" },
  "station-retail": { label: "Station Retail", feedLabel: "Station Retail", section: "Station retail & commerce" },
  "metro-advertising": { label: "Metro Ads", feedLabel: "Metro Advertising", section: "Metro advertising & media" },
  industry: { label: "Industry", feedLabel: "Industry & Supply Chain", section: "Industry & supply chain" },
  "policy-standard": { label: "Policy", feedLabel: "Policy & Standards", section: "Policy & standards" },
};

/** 标签（含 TAG_DISPLAY 里给读者看的短词）。 */
export const TAG_EN: Record<string, string> = {
  // Category tags
  新线开通: "Line openings",
  规划批复: "Planning approvals",
  工程建设: "Construction",
  运营调度: "Operations & dispatch",
  安全应急: "Safety & emergency",
  客流运能: "Ridership & capacity",
  TOD开发: "TOD development",
  车站商业: "Station retail",
  地铁广告: "Metro advertising",
  集团财报: "Financial reports",
  经营动态: "Business operations",
  行业政策: "Industry policy",
  技术规范: "Technical standards",
  其他: "Other",
  // Topic tags
  全自动运行: "Automated operation",
  智慧城轨: "Smart rail transit",
  客运强度: "Ridership intensity",
  早晚高峰: "Peak hours",
  防汛应急: "Flood response",
  站城一体: "Station-city integration",
  物业上盖: "Over-track property",
  市域铁路: "Suburban rail",
  有轨电车: "Tram",
  低碳节能: "Low-carbon & energy",
  票制票价: "Fares & ticketing",
  设备维保: "Maintenance",
  资产盘活: "Asset revitalization",
  既有线改造: "Line upgrades",
  客流纪录: "Ridership records",
  站内商铺: "Station shops",
  便民餐饮: "Station dining",
  车辆段上盖: "Depot overbuild",
  车厢广告: "Train wrap ads",
  站台灯箱: "Platform lightboxes",
  特许经营: "Concessions",
  招标采购: "Tenders & procurement",
  中标公示: "Award notices",
  地下商业街: "Underground malls",
  便利店: "Convenience stores",
  自动售卖: "Vending",
  数字媒体: "Digital media",
  商铺招商: "Retail leasing",
};

/** 主题（topics.json 的 slug）：名字和一句话介绍。 */
export const TOPIC_EN: Record<string, { name: string; definition: string }> = {
  mtr: { name: "MTR Corporation", definition: "MTR's Hong Kong network and mainland operations (Beijing MTR, MTR Shenzhen, Hangzhou MTR): rail, property, station retail and advertising." },
  "tokyo-transit": { name: "Tokyo Transit", definition: "Tokyo Metro, Toei Subway, JR East commuter rail and Tokyu Corporation: station commerce and rail-property development." },
  szmc: { name: "Shenzhen Metro", definition: "Shenzhen Metro Group's network buildout, TOD development, commercial operations and corporate results." },
  shmetro: { name: "Shanghai Metro", definition: "Shanghai Shentong Metro's network operations, station retail, transit advertising and hub commerce." },
  gzmtr: { name: "Guangzhou Metro", definition: "Guangzhou Metro Group's line construction, Greater Bay Area intercity operations and commercial property." },
  bjsubway: { name: "Beijing Subway", definition: "Beijing Subway and BII-managed lines: dispatch operations, in-station retail and passenger services." },
  cdmetro: { name: "Chengdu Rail Transit", definition: "Chengdu Rail Transit Group's network operations, citywide TOD projects and station commercial spaces." },
  cqmetro: { name: "Chongqing Rail Transit", definition: "Chongqing Rail Transit operations, monorail station retail and transit-tourism initiatives." },
  hzmetro: { name: "Hangzhou Metro", definition: "Hangzhou Metro Group and Hangzhou MTR: network operations, station retail and TOD communities." },
  whrt: { name: "Wuhan Metro", definition: "Wuhan Metro Group's operations, underground commercial streets and hub property management." },
  njmetro: { name: "Nanjing Metro", definition: "Nanjing Metro Group's operations, Xinjiekou-style underground malls and metropolitan lines." },
  camet: { name: "CAMET", definition: "China Association of Metros statistical bulletins, group technical standards, forums and industry guidance." },
  mot: { name: "Ministry of Transport", definition: "China's Ministry of Transport monthly urban rail ridership reports, safety oversight and policy." },
  "station-commercial": { name: "Station Commerce", definition: "Commercial streets inside stations, underground concourse malls and station-area retail spaces." },
  "station-retail": { name: "Station Shops & Retail", definition: "Convenience stores, dining, coffee, vending machines and passenger service leasing inside metro stations." },
  "metro-advertising": { name: "Metro Advertising", definition: "Train wraps, platform lightboxes, digital LED screens and media concession tenders." },
  "tod-development": { name: "TOD & Property", definition: "Over-depot and station-area property development, integrated TOD projects and affiliated real estate." },
  "commercial-leasing": { name: "Leasing & Concessions", definition: "Station retail leasing promotions, advertising rights tenders and equipment concession bidding." },
  "corporate-finance": { name: "Operations & Finance", definition: "Annual audits, farebox vs. non-fare commercial revenue mix, subsidies and financial analysis." },
  "passenger-flow": { name: "Ridership & Capacity", definition: "National and city-level daily ridership, ridership intensity rankings and passenger distribution." },
  "commercial-bidding": { name: "Commercial Tenders", definition: "Public tenders for station commercial leasing, shop rentals, media agency rights and procurement." },
  "traffic-bulletins": { name: "Ridership Bulletins", definition: "Monthly ridership reports and traffic records from MOT, CAMET and metro operators." },
  "line-milestones": { name: "Line Openings", definition: "New metro lines, extensions and initial passenger operation launches across China." },
  "standards-policies": { name: "Standards & Policy", definition: "Underground commercial use guidelines, TOD planning opinions and metro advertising safety rules." },
};

/** 主题分组（topics.json 的 groups）。 */
export const TOPIC_GROUP_EN: Record<string, { name: string; blurb: string }> = {
  company: { name: "Major Operators & Cities", blurb: "MTR, Tokyo private railways and key Chinese metro operators" },
  field: { name: "Business Lines", blurb: "Station retail, shops, transit ads, TOD and ridership" },
  genre: { name: "Content Types", blurb: "Commercial tenders, line openings, ridership bulletins and standards" },
};

/** 日报报头“N 条新开通线路”。 */
export const RELEASE_UNIT_EN = { one: "new line", many: "new lines" };

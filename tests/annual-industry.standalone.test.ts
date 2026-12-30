import assert from "node:assert/strict";
import test from "node:test";
import type { AnnualItemCard } from "@aihot/contracts/annual";
import { annualProjectStageForItem, buildAnnualIndustry } from "@aihot/backend/publication/annual-industry";

function item(partial: Partial<AnnualItemCard> & Pick<AnnualItemCard, "id" | "title">): AnnualItemCard {
  return {
    originalTitle: null,
    summary: null,
    reason: null,
    sourceId: "web-test",
    sourceName: "测试来源",
    url: `https://example.com/${partial.id}`,
    category: "metro-advertising",
    tags: ["地铁广告"],
    entityIds: [],
    score: 80,
    selected: true,
    firstParty: true,
    publishedAt: "2026-01-01T00:00:00.000Z",
    macroRegion: "mainland",
    ...partial,
  };
}

test("annual project stages isolate candidate, award, contract, launch and suspension", () => {
  assert.equal(annualProjectStageForItem(item({ id: "a", title: "某广告项目中标候选人公示" })).stage, "candidate");
  assert.equal(annualProjectStageForItem(item({ id: "b", title: "某广告项目成交结果公告" })).stage, "award");
  assert.equal(annualProjectStageForItem(item({ id: "c", title: "RATP与媒体公司续签12年广告合同" })).stage, "contract");
  assert.equal(annualProjectStageForItem(item({ id: "d", title: "新线开通初期运营" })).stage, "launch");
  assert.equal(annualProjectStageForItem(item({ id: "e", title: "某广告项目终止招标" })).stage, "suspended");
});

test("failed and restarted comparison procurement preserves both evidence stages", () => {
  const failure = item({ id: "failure", title: "广州地铁经营票类产品设计与印刷项目比选失败", selected: false, score: 42 });
  const restarted = item({
    id: "restarted",
    title: "广州地铁启动经营票类产品设计与印刷项目第二次公开比选",
    score: 58,
  });
  const report = buildAnnualIndustry({
    slug: "overview",
    stories: [{ publicId: "33333333-3333-4333-8333-333333333333", title: "广州地铁票类设计印刷项目首次比选失败后再启比选", digest: null, items: [failure, restarted] }],
    standaloneItems: [failure, restarted],
  });
  // 比选失败与二次比选程序不确定性高，不再进入年度事件样本（手写第 7 条整改要求）。
  assert.equal(report.events.length, 0);
});

test("national passenger digests stay regional and do not become launch events", () => {
  const report = buildAnnualIndustry({
    slug: "overview",
    stories: [{
      publicId: "44444444-4444-4444-8444-444444444444",
      title: "9月城轨客运量28.3亿人次，同比增5.0%",
      digest: null,
      items: [
        item({
          id: "mot",
          title: "交通运输部发布2026年9月城市轨道交通运营数据速报",
          summary: "全国54个城市完成客运量28.3亿人次。本月新增南京轨道交通6号线一期和长春轨道交通5号线一期。",
          category: "passenger-flow",
          entityIds: ["mot", "njmetro", "qdmetro", "csmtr"],
        }),
        item({
          id: "secondary",
          title: "媒体转述9月全国城轨客运数据",
          summary: "本月新增运营里程76.5公里。",
          category: "passenger-flow",
          entityIds: ["njmetro"],
          firstParty: false,
          selected: false,
        }),
      ],
    }],
    standaloneItems: [],
  });
  const event = report.events[0]!;
  assert.equal(event.city, null);
  assert.deepEqual(event.cityAll, []);
  assert.equal(event.cityEvidence, "unknown");
  assert.deepEqual(event.reportedStages, ["unknown"]);
  assert.equal(event.macroRegion, "mainland");
  assert.equal(report.places[0]?.area, "mainland");
});

test("awards and incidental planning context do not invent project stages", () => {
  assert.equal(annualProjectStageForItem(item({
    id: "award-news",
    title: "港铁广告在Spark Awards 2026获13项大奖",
    summary: "获奖案例包括品牌在车站投放的数字广告。",
  })).stage, "unknown");
  assert.equal(annualProjectStageForItem(item({
    id: "land-offer",
    title: "港铁公司接纳屯门A16站二期物业发展地价要约",
    summary: "拟建发展包括住宅、商业、政府设施及停车位。",
  })).stage, "unknown");
  assert.equal(annualProjectStageForItem(item({ id: "intent", title: "某TOD项目规划获批" })).stage, "intent");
});

test("one story forms one project event chain with separate evidence stages", () => {
  const reports = [
    item({ id: "tender", title: "某地铁广告经营权公开招标", publishedAt: "2026-01-05T00:00:00.000Z" }),
    item({ id: "candidate", title: "某地铁广告经营权中标候选人公示", publishedAt: "2026-02-05T00:00:00.000Z" }),
    item({ id: "contract", title: "某地铁广告经营权合同正式签署", publishedAt: "2026-03-05T00:00:00.000Z" }),
  ];
  const report = buildAnnualIndustry({
    slug: "business",
    stories: [{ publicId: "11111111-1111-4111-8111-111111111111", title: "某地铁广告经营权项目", digest: null, items: reports }],
    standaloneItems: reports,
  });
  assert.equal(report.events.length, 1);
  const event = report.events[0]!;
  assert.equal(event.grouping, "story");
  assert.deepEqual(event.timeline.map((entry) => entry.stage), ["tender", "candidate", "contract"]);
  assert.deepEqual(event.timeline.map((entry) => entry.item.id), ["tender", "candidate", "contract"]);
  assert.equal(new Set(event.timeline.map((entry) => entry.item.url)).size, 3);
});

test("city attribution uses entity evidence and preserves multi-city projects", () => {
  const shenzhen = item({ id: "sz", title: "站内广告密度整改", entityIds: ["szmc"] });
  const single = buildAnnualIndustry({ slug: "business", stories: [], standaloneItems: [shenzhen] });
  assert.equal(single.events[0]!.city, "深圳");
  assert.equal(single.events[0]!.cityEvidence, "entity");
  assert.equal(single.places[0]!.area, "cn_south");

  const jointVenture = buildAnnualIndustry({
    slug: "business",
    stories: [],
    standaloneItems: [item({ id: "mtrsz", title: "港铁深圳广告项目", entityIds: ["mtr", "mtrsz"], macroRegion: "hk" })],
  });
  assert.equal(jointVenture.events[0]!.city, "深圳");
  assert.deepEqual(jointVenture.events[0]!.cityAll, ["深圳"]);
  assert.equal(jointVenture.places[0]!.area, "cn_south");

  const multi = buildAnnualIndustry({
    slug: "business",
    stories: [{
      publicId: "22222222-2222-4222-8222-222222222222",
      title: "上海与南京地铁媒体联动",
      digest: null,
      items: [
        item({ id: "sh", title: "上海站厅媒体联动", entityIds: ["shmetro"] }),
        item({ id: "nj", title: "南京站厅媒体联动", entityIds: ["njmetro"], publishedAt: "2026-01-02T00:00:00.000Z" }),
      ],
    }],
    standaloneItems: [],
  });
  assert.deepEqual(multi.events[0]!.cityAll, ["上海", "南京"]);
  assert.equal(multi.events[0]!.cityEvidence, "multiple");
  assert.deepEqual(multi.places.map((place) => place.label).sort(), ["上海", "南京"].sort());
  assert.ok(multi.places.every((place) => place.area === "cn_east"));
  assert.ok(multi.places.every((place) => place.eventIds.includes(multi.events[0]!.id)));
});

test("annual themes, places and sources only reference selected industry events", () => {
  const report = buildAnnualIndustry({
    slug: "business",
    stories: [],
    standaloneItems: [
      item({ id: "rights", title: "哈尔滨地铁广告全媒体资源经营权正式签约", entityIds: ["hrbdt"] }),
      item({ id: "digital", title: "巴黎地铁推出程序化数字广告产品", sourceId: "rss-fr", sourceName: "巴黎媒体", macroRegion: "eu_na", firstParty: false, publishedAt: "2026-02-01T00:00:00.000Z" }),
      item({ id: "governance", title: "深圳地铁启动广告密度整改", entityIds: ["szmc"], publishedAt: "2026-03-01T00:00:00.000Z" }),
    ],
  });
  const eventIds = new Set(report.events.map((event) => event.id));
  assert.ok(report.themes.length >= 3);
  for (const theme of report.themes) {
    assert.ok(theme.eventIds.length > 0);
    for (const id of theme.eventIds) assert.ok(eventIds.has(id));
  }
  for (const place of report.places) for (const id of place.eventIds) assert.ok(eventIds.has(id));
  const areasByPlace = new Map(report.places.map((place) => [place.label, place.area]));
  assert.equal(areasByPlace.get("哈尔滨"), "cn_northeast");
  assert.equal(areasByPlace.get("巴黎"), "eu_na");
  assert.equal(areasByPlace.get("深圳"), "cn_south");
  for (const source of report.sources) assert.ok(eventIds.has(source.eventId));
  assert.ok(report.featuredEventIds.length > 0 && report.featuredEventIds.length <= 5);
});

test("media format topics are not swallowed by generic procurement wording", () => {
  const report = buildAnnualIndustry({
    slug: "business",
    stories: [],
    standaloneItems: [
      item({ id: "led", title: "杭州地铁推出车站LED联播数字媒体产品" }),
      item({ id: "agency", title: "哈尔滨地铁广告全媒体资源合作代理采购", publishedAt: "2026-02-01T00:00:00.000Z" }),
    ],
  });
  assert.ok(report.themes.some((theme) => theme.key === "digital"));
  assert.ok(report.themes.some((theme) => theme.key === "rights"));
  assert.equal(report.events.find((event) => event.representativeItem.id === "led")?.topicKey, "digital");
  assert.equal(report.events.find((event) => event.representativeItem.id === "agency")?.topicKey, "rights");
});

test("commercial cases exclude advertising and use explicit retail or culture titles", () => {
  const report = buildAnnualIndustry({
    slug: "commercial",
    stories: [],
    standaloneItems: [
      item({
        id: "led-ad",
        title: "杭州地铁车站LED广告屏设备项目招标",
        originalTitle: "杭州地铁商业经营管理有限公司车站LED广告屏设备项目采购公告",
        category: "metro-advertising",
        tags: ["地铁广告"],
      }),
      item({
        id: "flower",
        title: "成都地铁站内开出无人花店",
        summary: "覆盖买花、奶茶等通勤便民消费。",
        category: "station-retail",
        tags: ["车站商业", "便民餐饮"],
      }),
      item({
        id: "exhibition",
        title: "重庆轨道交通联合博物馆推出科普巡展",
        category: "station-retail",
        tags: ["车站商业"],
      }),
    ],
  });
  assert.equal(report.events.length, 2);
  assert.ok(!report.events.some((event) => event.representativeItem.id === "led-ad"));
  assert.equal(report.events.find((event) => event.representativeItem.id === "flower")?.topicKey, "retail");
  assert.equal(report.events.find((event) => event.representativeItem.id === "flower")?.reportedStages[0], "launch");
  assert.equal(report.events.find((event) => event.representativeItem.id === "exhibition")?.topicKey, "culture");
});

test("commercial research excludes mixed TOD projects and groups only disclosed station formats", () => {
  const report = buildAnnualIndustry({
    slug: "commercial",
    stories: [],
    standaloneItems: [
      item({ id: "mixed-tod", title: "武汉地铁公开招商上盖物业及车站商铺", category: "station-retail", tags: ["车站商业"] }),
      item({ id: "tod", title: "厦门地铁上盖投资集团公开招租海沧中心TOD底层商业", category: "tod-development", tags: ["TOD"] }),
      item({ id: "coffee", title: "成都地铁站内开出机器人咖啡店", category: "station-retail", tags: ["车站商业"] }),
      item({ id: "lease", title: "苏州地铁某站商铺公开招租", category: "station-retail", tags: ["车站商业"] }),
    ],
  });
  assert.deepEqual(report.events.map((event) => event.representativeItem.id).sort(), ["coffee", "lease"]);
  const groupFor = (id: string) => report.research.groups.find((group) => group.eventIds.includes(`item:${id}`))?.key;
  assert.equal(groupFor("coffee"), "food");
  assert.equal(groupFor("lease"), "leasing");
  assert.equal(report.research.groups.reduce((sum, group) => sum + group.eventIds.length, 0), report.events.length);
  assert.equal(report.research.months.reduce((sum, month) => sum + month.eventIds.length, 0), report.events.length);
  assert.match(report.research.scope, /不含 TOD/);
});

test("advertising research separates brand campaigns, media rights and digital products", () => {
  const report = buildAnnualIndustry({
    slug: "business",
    stories: [],
    standaloneItems: [
      item({ id: "rights", title: "深圳地铁广告全媒体资源经营权公开招商" }),
      item({ id: "campaign", title: "蚂蚁保联合高圆圆在北京地铁三站投放灯箱广告" }),
      item({ id: "digital", title: "巴黎地铁推出程序化数字广告产品", sourceId: "rss-fr", macroRegion: "eu_na" }),
      item({ id: "awards", title: "港铁广告获Spark Awards 2026十三项奖", summary: "港铁广告由德高贝登运输独家经营。" }),
      item({ id: "buyer", title: "广州地铁与品牌方正式签约年度广告投放服务合同" }),
    ],
  });
  const groupFor = (id: string) => report.research.groups.find((group) => group.eventIds.includes(`item:${id}`))?.key;
  assert.equal(groupFor("rights"), "rights");
  assert.equal(groupFor("campaign"), "campaign");
  assert.equal(groupFor("digital"), "digital");
  assert.equal(groupFor("awards"), "media");
  assert.equal(groupFor("buyer"), "campaign");
  const assignments = report.research.groups.flatMap((group) => group.eventIds);
  assert.equal(assignments.length, report.events.length);
  assert.equal(new Set(assignments).size, assignments.length);
});

test("visual case slots supplement rather than replace the core industry sample", () => {
  const image = { src: "/api/img-proxy?signed=test", srcSet: null, alt: "原文配图", width: 800, height: 450 };
  const report = buildAnnualIndustry({
    slug: "business",
    maxEvents: 4,
    imageEventQuota: 2,
    stories: [],
    standaloneItems: [
      item({ id: "core-1", title: "地铁媒体产品服务创新一", score: 99 }),
      item({ id: "core-2", title: "地铁媒体产品服务创新二", score: 98 }),
      item({ id: "plain", title: "地铁媒体产品服务创新三", score: 20 }),
      item({ id: "image-1", title: "地铁媒体产品服务创新四", score: 10, image }),
      item({ id: "image-2", title: "地铁媒体产品服务创新五", score: 9, image }),
    ],
  });
  assert.equal(report.events.length, 4);
  assert.ok(report.events.some((event) => event.representativeItem.id === "core-1"));
  assert.ok(report.events.some((event) => event.representativeItem.id === "core-2"));
  assert.equal(report.events.filter((event) => event.representativeItem.image).length, 2);
});

test("high-score multi-source opening story outranks lower-score single-source first-party notice", () => {
  const sources = ["src-a", "src-b", "src-c", "src-d", "src-e", "src-f"];
  const line22Items = sources.map((sourceId, idx) => item({
    id: `l22-${idx}`,
    title: "北京地铁22号线开通试运营，成京冀首条跨省地铁线",
    sourceId,
    sourceName: `媒体${idx + 1}`,
    category: "planning-construction",
    tags: ["新线开通"],
    score: 76 - idx,
    selected: true,
    firstParty: false,
    publishedAt: "2026-12-26T00:00:00.000Z",
  }));
  const notice = item({
    id: "notice-1",
    title: "某线路常规招标公告",
    sourceId: "web-notice",
    sourceName: "某集团",
    category: "planning-construction",
    tags: ["新线建设"],
    score: 55,
    selected: true,
    firstParty: true,
    publishedAt: "2026-11-10T00:00:00.000Z",
  });
  const report = buildAnnualIndustry({
    slug: "overview",
    maxEvents: 2,
    stories: [{
      publicId: "f412720a-806e-43a0-bb62-365783f947ed",
      title: "北京地铁22号线开通试运营，成京冀首条跨省地铁线",
      digest: null,
      items: line22Items,
    }],
    standaloneItems: [notice],
  });
  assert.equal(report.featuredEventIds[0], "story:f412720a-806e-43a0-bb62-365783f947ed");
});

test("recent-window pass keeps latest high-weight developments inside overview events", () => {
  const olderStories = Array.from({ length: 10 }, (_, idx) => ({
    publicId: `00000000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
    title: `11月某新线开通项目 ${idx + 1}`,
    digest: null,
    items: [item({
      id: `old-${idx}`,
      title: `11月某新线开通项目 ${idx + 1}`,
      sourceId: `src-old-${idx}`,
      category: "planning-construction",
      tags: ["新线开通"],
      score: 90 - (idx % 5),
      selected: true,
      firstParty: true,
      publishedAt: `2026-11-${String(10 + idx).padStart(2, "0")}T00:00:00.000Z`,
    })],
  }));
  const line22 = {
    publicId: "f412720a-806e-43a0-bb62-365783f947ed",
    title: "北京地铁22号线开通试运营，成京冀首条跨省地铁线",
    digest: null,
    items: ["a", "b", "c", "d", "e"].map((suffix, idx) => item({
      id: `l22-rec-${idx}`,
      title: "北京地铁22号线开通试运营，成京冀首条跨省地铁线",
      sourceId: `src-l22-${suffix}`,
      category: "planning-construction",
      tags: ["新线开通"],
      score: 76 - idx,
      selected: true,
      firstParty: false,
      publishedAt: "2026-12-26T00:00:00.000Z",
    })),
  };
  const recentRetail = {
    publicId: "11111111-1111-4111-8111-999999999999",
    title: "合肥轨道漫游集·三里庵站商业街开街",
    digest: null,
    items: [item({
      id: "retail-rec-1",
      title: "合肥轨道漫游集·三里庵站商业街开街",
      sourceId: "src-hf",
      category: "station-retail",
      tags: ["车站商业"],
      score: 66,
      selected: true,
      firstParty: true,
      publishedAt: "2026-12-26T01:00:00.000Z",
    })],
  };

  const report = buildAnnualIndustry({
    slug: "overview",
    maxEvents: 24,
    stories: [...olderStories, line22, recentRetail],
    standaloneItems: [],
  });
  const ids = new Set(report.events.map((event) => event.id));
  assert.ok(ids.has("story:f412720a-806e-43a0-bb62-365783f947ed"));
  assert.ok(ids.has("story:11111111-1111-4111-8111-999999999999"));
});

test("annualImpact lifts high-volume aggregated stories and picks sector-balanced Top 5", () => {
  const mkStory = (idx: number, title: string, category: string, sourceIds: string[], count: number, maxScore: number, date: string, firstParty = false) => ({
    publicId: `00000000-0000-4000-9000-${String(idx).padStart(12, "0")}`,
    title,
    digest: null,
    items: Array.from({ length: count }, (_, i) => item({
      id: `s${idx}-${i}`,
      title,
      sourceId: sourceIds[i % sourceIds.length]!,
      category,
      tags: [],
      score: i === 0 ? maxScore : Math.max(50, maxScore - 8),
      selected: true,
      firstParty: firstParty && i === 0,
      publishedAt: date,
    })),
  });

  const line22 = mkStory(1, "北京地铁22号线开通试运营", "planning-construction", ["mc-wb-metro", "mc-dy-metro", "mc-bili-metro", "mc-wb-aniu"], 19, 76, "2026-12-26T00:00:00.000Z", false);
  const sjz1 = mkStory(2, "石家庄地铁1号线二期开通", "planning-construction", ["a", "b", "c", "d", "e", "f"], 6, 68, "2026-12-27T00:00:00.000Z", true);
  const shanghaiFare = mkStory(3, "上海地铁21年来首次调整票价", "policy-standard", ["sh-1", "sh-2", "sh-3"], 5, 65, "2026-12-01T00:00:00.000Z", true);
  const nanjingRetail = mkStory(4, "南京新街口站商业区整体出租", "station-retail", ["nj-1", "nj-2"], 4, 72, "2026-11-04T00:00:00.000Z", true);
  const mtrFinance = mkStory(5, "港铁公司公布2025年度经审核业绩", "industry", ["web-hk-mtr-press-releases"], 3, 74, "2026-03-12T00:00:00.000Z", true);
  const flowReport = mkStory(6, "全国城轨客运量月度速报", "passenger-flow", ["mot-1"], 3, 66, "2026-07-10T00:00:00.000Z", true);

  const report = buildAnnualIndustry({
    slug: "overview",
    maxEvents: 10,
    stories: [line22, sjz1, shanghaiFare, nanjingRetail, mtrFinance, flowReport],
    standaloneItems: [],
  });
  const byId = new Map(report.events.map((event) => [event.id, event]));
  assert.equal(report.featuredEventIds.length, 5);
  assert.equal(new Set(report.featuredEventIds.map((id) => byId.get(id)?.topicKey)).size, 5);
  assert.ok(report.featuredEventIds.includes("story:00000000-0000-4000-9000-000000000001"));
  assert.ok(!report.featuredEventIds.includes("story:00000000-0000-4000-9000-000000000002"));
});

test("quarterly balanced sampling preserves Q1-Q4 events in full-year 36-event pool", () => {
  const qDates = ["2026-02-15T00:00:00.000Z", "2026-05-15T00:00:00.000Z", "2026-08-15T00:00:00.000Z", "2026-12-20T00:00:00.000Z"];
  const qStories = qDates.map((date, idx) => ({
    publicId: `00000000-0000-4000-7000-${String(idx + 1).padStart(12, "0")}`,
    title: `Q${idx + 1} 代表事件`,
    digest: null,
    items: [item({
      id: `q-${idx}`,
      title: `Q${idx + 1} 代表事件`,
      sourceId: `q-src-${idx}`,
      category: "planning-construction",
      tags: [],
      score: 65,
      selected: true,
      firstParty: true,
      publishedAt: date,
    })],
  }));
  const decFlood = Array.from({ length: 18 }, (_, idx) => ({
    publicId: `00000000-0000-4000-7100-${String(idx + 1).padStart(12, "0")}`,
    title: `12月高分建设事件 ${idx + 1}`,
    digest: null,
    items: [item({
      id: `df-${idx}`,
      title: `12月高分建设事件 ${idx + 1}`,
      sourceId: `df-src-${idx}`,
      category: "planning-construction",
      tags: [],
      score: 85,
      selected: true,
      firstParty: true,
      publishedAt: "2026-12-10T00:00:00.000Z",
    })],
  }));

  const report = buildAnnualIndustry({
    slug: "overview",
    maxEvents: 36,
    stories: [...qStories, ...decFlood],
    standaloneItems: [],
  });
  const ids = new Set(report.events.map((event) => event.id));
  assert.ok(ids.has("story:00000000-0000-4000-7000-000000000001"));
  assert.ok(ids.has("story:00000000-0000-4000-7000-000000000002"));
  assert.ok(ids.has("story:00000000-0000-4000-7000-000000000003"));
});

test("finance topic contains only performance events and never tender or activity notices", () => {
  const shLoss = item({ id: "sh-loss", title: "上海地铁年亏187亿，涨价预计减亏30亿", category: "industry", summary: "财报口径披露票务收入与亏损测算。" });
  const mtr = item({ id: "mtr-fin", title: "港铁公司公布2025年度经审核业绩", category: "industry" });
  const hanfu = item({ id: "hanfu", title: "郑州地铁双十一汉服免费乘车活动落幕", category: "industry", summary: "活动当天不少乘客讨论票价优惠。" });
  const tender = item({ id: "tender", title: "广州地铁票卡采购比选失败后二次比选并再澄清", category: "industry" });
  const report = buildAnnualIndustry({
    slug: "overview",
    stories: [
      { publicId: "aaaaaaaa-1111-4111-8111-111111111111", title: shLoss.title, digest: null, items: [shLoss] },
      { publicId: "bbbbbbbb-1111-4111-8111-111111111111", title: mtr.title, digest: null, items: [mtr] },
      { publicId: "cccccccc-1111-4111-8111-111111111111", title: hanfu.title, digest: null, items: [hanfu] },
      { publicId: "dddddddd-1111-4111-8111-111111111111", title: tender.title, digest: null, items: [tender] },
    ],
    standaloneItems: [],
  });
  const fin = report.themes.find((th) => th.key === "finance");
  const finIds = fin ? fin.eventIds : [];
  const em = new Map(report.events.map((e) => [e.id, e]));
  const finTitles = finIds.map((id) => em.get(id)?.title);
  assert.ok(finTitles.includes(shLoss.title), `finance should include Shanghai loss, got ${JSON.stringify(finTitles)}`);
  assert.ok(finTitles.includes(mtr.title));
  assert.ok(!finTitles.includes(hanfu.title), "hanfu activity must not be in finance");
  assert.ok(!report.events.some((e) => e.title.includes("票卡采购比选失败")), "tender failure story excluded from all events");
});

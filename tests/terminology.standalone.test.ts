import assert from "node:assert/strict";
import test from "node:test";
import { applyTerminologyFixes, findAnnualNarrativeProblems } from "@aihot/backend/editorial/terminology";
import { wordingProblems } from "@aihot/backend/editorial/wording";
import { promptText, promptVersion } from "@aihot/backend/editorial/prompts";

test("applyTerminologyFixes normalizes fixed phrases and protects company registered names", () => {
  assert.equal(applyTerminologyFixes("基于公开案例的有限判断：非票务经营进入调整"), "基于公开案例的谨慎判断：非票务业务进入调整");
  assert.equal(applyTerminologyFixes("非票务经营与资源开发"), "非票务 / 资源经营");
  assert.equal(applyTerminologyFixes("广告媒体与 TOD 商业与变现"), "广告媒体与 TOD 经营与拓展");
  assert.equal(applyTerminologyFixes("项目事件链与项目事件"), "事件链与事件");
  assert.equal(applyTerminologyFixes("资源开发业务与非票务经营", { resourceTerm: false }), "资源开发业务与非票务业务");
  assert.equal(applyTerminologyFixes("中国(港澳台)与中国（含港澳台）"), "中国内地及港澳台地区与中国内地及港澳台地区");

  const company = "徐州地铁集团资源开发有限公司与南通轨道资源开发有限公司达成合作";
  assert.equal(applyTerminologyFixes(company), company, "company legal names containing 资源开发 must never change");

  const mixed = "徐州地铁集团资源开发有限公司参与资源开发业务与非票务经营";
  const out = applyTerminologyFixes(mixed);
  assert.ok(out.includes("徐州地铁集团资源开发有限公司"), out);
  assert.ok(!out.includes("非票务经营"), out);
  assert.ok(out.includes("非票务业务"), out);

  assert.deepEqual(wordingProblems({ titleZh: applyTerminologyFixes("基于公开案例的有限判断"), summaryZh: applyTerminologyFixes("非票务经营"), reasonZh: null }), []);
});

test("annual narrative gate catches banned wording and requires cautious prefix", () => {
  const bad = findAnnualNarrativeProblems({
    thesis: "线网扩张与存量经营并行，票务与资源经营机制进入调整期。",
    expertAssessment: "线网规模扩大，基于公开案例的有限判断认为市场回暖。",
    trends: [{ title: "采购与比选机制出现执行摩擦", summary: "项目事件推进", evidence: "某项目中标" }],
    recommendations: [{ title: "加大 LED 屏采购", advice: "购置设备", rationale: "商业与变现需要" }],
  });
  assert.ok(bad.some((s) => s.includes("调整期")));
  assert.ok(bad.some((s) => s.includes("谨慎判断")));
  assert.ok(bad.length >= 5);

  const good = findAnnualNarrativeProblems({
    thesis: "上海地铁调整票价，多条新线投入初期运营，地铁媒体签约持续推进。",
    expertAssessment: "基于公开案例的谨慎判断：不同城市媒体经营路径存在差异。",
    trends: [{ title: "港铁非票务分部持续披露收益", summary: "港铁年报披露分部收益情况", evidence: "港铁2025年度业绩公告", boundary: "单一主体口径不代表全行业。" }],
    recommendations: [{ title: "完善媒体效果披露口径", advice: "建议统一曝光与到店统计说明", rationale: "依据关联案例披露口径差异" }],
  });
  assert.deepEqual(good, []);
});

test("annual-observation prompt renders cleanly with shared partials and expert identity", () => {
  const text = promptText("annual-observation", {});
  assert.ok(!text.includes("{{"), "no unresolved template tokens");
  assert.ok(text.includes("城市轨道交通行业资深研究专家"));
  assert.ok(text.includes("基于公开案例的谨慎判断"));
  assert.ok(text.includes("非票务业务"));
  assert.ok(text.includes("中国港澳台地区"));
  assert.ok(promptVersion("annual-observation").startsWith("annual-observation@"));
});

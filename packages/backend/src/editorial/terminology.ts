// Deterministic terminology and region wording rules applied before any model mend, plus the
// pre-persist guardrail for AI annual narratives. Fixed noun swaps never change digits and must not
// touch company registered names (e.g. 徐州地铁集团资源开发有限公司).

/** Fixed string replacements that never alter facts or numbers (ordered longest first). */
export const FIXED_PHRASE_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
  ["非票务经营与资源开发", "非票务 / 资源经营"],
  ["基于本年度公开案例的有限判断", "基于公开案例的谨慎判断"],
  ["基于公开案例的有限判断", "基于公开案例的谨慎判断"],
  ["基于案例的有限判断", "基于公开案例的谨慎判断"],
  ["中国（含港澳台）", "中国内地及港澳台地区"],
  ["中国(含港澳台)", "中国内地及港澳台地区"],
  ["中国（港澳台）", "中国内地及港澳台地区"],
  ["中国(港澳台)", "中国内地及港澳台地区"],
  ["国内含港澳台", "中国内地及港澳台地区"],
  ["商业与广告变现", "广告与商业经营"],
  ["商业与变现", "经营与拓展"],
  ["资源变现", "经营收益"],
  ["非票务经营", "非票务业务"],
  ["有限判断", "谨慎判断"],
  ["项目事件链", "事件链"],
  ["项目事件", "事件"],
];

/** Matches company registered names containing 资源开发 so only business terms get rewritten. */
const COMPANY_RESOURCE_NAME_RE = /[一-龥]{0,16}资源开发(?:有限)?(?:责任)?(?:公司|集团)/g;
const PLACEHOLDER = "\uE000";

export function applyTerminologyFixes(text: string, opts: { resourceTerm?: boolean } = {}): string {
  if (!text) return text;
  const protectedNames: string[] = [];
  let out = text.replace(COMPANY_RESOURCE_NAME_RE, (name) => {
    protectedNames.push(name);
    return `${PLACEHOLDER}${protectedNames.length - 1}${PLACEHOLDER}`;
  });
  for (const [from, to] of FIXED_PHRASE_REPLACEMENTS) {
    if (out.includes(from)) out = out.split(from).join(to);
  }
  if (opts.resourceTerm !== false && out.includes("资源开发")) out = out.split("资源开发").join("资源经营");
  out = out.replace(new RegExp(`${PLACEHOLDER}(\\d+)${PLACEHOLDER}`, "g"), (_, idx) => protectedNames[Number(idx)] ?? "");
  return out;
}

export interface TerminologyCopy {
  titleZh: string;
  summaryZh: string;
  reasonZh: string | null;
}

export function applyTerminologyToCopy(copy: TerminologyCopy): TerminologyCopy {
  return {
    titleZh: applyTerminologyFixes(copy.titleZh, { resourceTerm: false }),
    summaryZh: applyTerminologyFixes(copy.summaryZh),
    reasonZh: copy.reasonZh === null ? null : applyTerminologyFixes(copy.reasonZh),
  };
}

/** Subjective / over-qualified phrases banned from AI annual narrative text (checked before saving). */
export const ANNUAL_BANNED_TEXT_RES: ReadonlyArray<{ re: RegExp; label: string }> = [
  { re: /有限判断/u, label: "有限判断" },
  { re: /非票务经营/u, label: "非票务经营" },
  { re: /进入[^，。；\n]{0,10}调整期|调整期/u, label: "调整期" },
  { re: /项目事件/u, label: "项目事件" },
  { re: /最具震撼度|行业标杆意义|年度标杆|进入新里程|执行摩擦/u, label: "拔高宣传词" },
  { re: /商业与变现|资源变现/u, label: "变现话术" },
  { re: /中国[（(]含?港澳台[）)]|国内含港澳台/u, label: "不规范港澳台括号表述" },
  { re: /台湾与澳门|台澳/u, label: "不规范台澳简称" },
];

export interface AnnualNarrativeCheckInput {
  thesis: string;
  expertAssessment?: string | null;
  trends: ReadonlyArray<{ title: string; summary: string; evidence?: string; boundary?: string }>;
  recommendations?: ReadonlyArray<{ title: string; advice: string; rationale: string }>;
  executiveSummary?: string;
}

/** Returns human-readable problems; empty list means the narrative passes the pre-write gate. */
export function findAnnualNarrativeProblems(n: AnnualNarrativeCheckInput): string[] {
  const problems: string[] = [];
  const check = (label: string, text: string | undefined | null) => {
    if (!text) return;
    for (const { re, label: name } of ANNUAL_BANNED_TEXT_RES) {
      const m = text.match(re);
      if (m) problems.push(`${label}含禁用表述“${m[0]}”（${name}）`);
    }
  };
  check("thesis", n.thesis);
  check("executiveSummary", n.executiveSummary);
  check("expertAssessment", n.expertAssessment);
  if (n.expertAssessment && !n.expertAssessment.includes("谨慎判断")) {
    problems.push("expertAssessment 未包含“谨慎判断”审慎提示语");
  }
  n.trends.forEach((t, i) => {
    check(`trends[${i}].title`, t.title);
    check(`trends[${i}].summary`, t.summary);
    check(`trends[${i}].evidence`, t.evidence);
    check(`trends[${i}].boundary`, t.boundary);
  });
  (n.recommendations ?? []).forEach((r, i) => {
    check(`recommendations[${i}].title`, r.title);
    check(`recommendations[${i}].advice`, r.advice);
    check(`recommendations[${i}].rationale`, r.rationale);
  });
  return [...new Set(problems)];
}

// Automated AI narrative composer for「年度观察」(mirrors daily/weekly/monthly reports).
// Safe to run on preview servers: exits early when MODEL_CALLS_ENABLED=false.
import { z } from "zod";
import {
  ANNUAL_AI_MIN_ARTICLES,
  ANNUAL_REPORT_REGION_FILTERS,
  ANNUAL_SLUGS,
  annualRegionFilterLabel,
  annualWindow,
  isAnnualFinalized,
  isAnnualOpened,
  MACRO_REGIONS,
  type AnnualRegionFilter,
  type AnnualSlug,
} from "@aihot/contracts/annual";
import { beijingParts } from "@aihot/contracts/time";
import { modelCallsEnabled } from "../config.ts";
import { sql } from "../db.ts";
import { modelFor } from "../editorial/models.ts";
import { promptText } from "../editorial/prompts.ts";
import { logError } from "../lib/log-error.ts";
import { shutdownSignal } from "../lib/shutdown.ts";
import { emit } from "../modules.ts";
import { chatJson } from "../providers/llm.ts";
import { completeReceipt } from "../providers/receipts.ts";
import { ANNUAL_NARRATIVE_PROMPT_VERSION, computeAnnualDetail } from "../publication/annual.ts";
import { applyTerminologyFixes, findAnnualNarrativeProblems } from "../editorial/terminology.ts";

export const ANNUAL_PROMPT_VERSION = ANNUAL_NARRATIVE_PROMPT_VERSION;

const RegionEnum = z.enum(MACRO_REGIONS);

export const AnnualAiNarrativeSchema = z.object({
  executiveSummary: z.string().min(10).max(600),
  thesis: z.string().min(4).max(120),
  expertAssessment: z.string().min(20).max(500),
  trends: z
    .array(
      z.object({
        title: z.string().min(2).max(60),
        badge: z.string().min(1).max(20),
        question: z.string().min(4).max(80),
        summary: z.string().min(5).max(300),
        evidence: z.string().min(2).max(240),
        boundary: z.string().min(2).max(180),
        caseIds: z.array(z.string().min(3).max(180)).min(1).max(12),
      }),
    )
    .min(2)
    .max(6),
  regionalComparisons: z
    .array(
      z.object({
        title: z.string().min(2).max(60),
        summary: z.string().min(5).max(360),
        focusRegions: z.array(RegionEnum).min(1).max(5),
      }),
    )
    .min(1)
    .max(4),
  observedSignals: z.array(z.string().min(2).max(200)).min(1).max(6),
  featuredEvents: z
    .array(
      z.object({
        eventId: z.string().min(3).max(180),
        reason: z.string().min(6).max(120),
      }),
    )
    .min(1)
    .max(8)
    .optional(),
  recommendations: z
    .array(
      z.object({
        title: z.string().min(2).max(60),
        advice: z.string().min(10).max(300),
        rationale: z.string().min(10).max(300),
        caseIds: z.array(z.string().min(3).max(180)).min(1).max(12),
      }),
    )
    .min(2)
    .max(4),
  boundaries: z.array(z.string().min(2).max(200)).min(1).max(6),
});

const MIN_ARTICLES_FOR_AI = ANNUAL_AI_MIN_ARTICLES;
const REFRESH_INTERVAL_MS = 20 * 3600 * 1000;
const ANNUAL_AI_REGIONS: readonly AnnualRegionFilter[] = ANNUAL_REPORT_REGION_FILTERS;

export async function composeAnnualObservation(
  year: number,
  slug: AnnualSlug,
  reason = "scheduled",
  now = new Date(),
  region: AnnualRegionFilter = "all",
): Promise<{ year: number; slug: AnnualSlug; region: AnnualRegionFilter; written: boolean; skipped?: string }> {
  if (!modelCallsEnabled()) {
    return { year, slug, region, written: false, skipped: "model_calls_disabled" };
  }
  const detail = await computeAnnualDetail(year, slug, now, region);
  if (!detail || detail.kpis.totalArticles < MIN_ARTICLES_FOR_AI) {
    return { year, slug, region, written: false, skipped: "insufficient_articles" };
  }

  const win = annualWindow(year);
  const status = isAnnualFinalized(year, now) ? "finalized" : "live";

  const statsPayload = {
    year,
    slug,
    region,
    regionLabel: annualRegionFilterLabel(region),
    title: detail.title,
    status,
    asOfDate: detail.asOfDate,
    sampleMeta: {
      note: "样本已剔除常规招标、比选与工程硬件采购，仅描述检索样本而非行业规模；平台自 11 月起规模化采集，1–10 月样本偏少是覆盖差异而非行业清淡。",
      totalArticles: detail.kpis.totalArticles,
      sourcesCount: detail.kpis.sourcesCount,
    },
    industry: {
      themes: detail.industry.themes,
      places: detail.industry.places,
      events: detail.industry.events.map((event) => ({
        id: event.id,
        storyId: event.storyId,
        grouping: event.grouping,
        quarter: `Q${Math.floor((beijingParts(new Date(event.lastReportedAt)).month - 1) / 3) + 1}`,
        title: event.title,
        subject: event.subject,
        fact: event.fact,
        topicKey: event.topicKey,
        topicLabel: event.topicLabel,
        city: event.city,
        cityAll: event.cityAll,
        cityEvidence: event.cityEvidence,
        macroRegion: event.macroRegion,
        firstReportedAt: event.firstReportedAt,
        lastReportedAt: event.lastReportedAt,
        reportedStages: event.timeline.map((entry) => entry.stageLabel),
        sourceNature: event.sourceNature,
        timeline: event.timeline.map((entry) => ({
          stage: entry.stageLabel,
          stageEvidence: entry.stageEvidence,
          itemId: entry.item.id,
          title: entry.item.title,
          summary: entry.item.summary,
          sourceName: entry.item.sourceName,
          firstParty: entry.item.firstParty,
          publishedAt: entry.item.publishedAt,
        })),
      })),
    },
  };

  const model = await modelFor("report");
  const system = promptText("annual-observation", {});
  const baseUser = JSON.stringify(statsPayload, null, 2);
  const validEventIds = new Set(detail.industry.events.map((event) => event.id));

  const normalizeNarrative = (raw: z.infer<typeof AnnualAiNarrativeSchema>) => {
    const fix = applyTerminologyFixes;
    const d = {
      ...raw,
      thesis: fix(raw.thesis),
      executiveSummary: fix(raw.executiveSummary),
      expertAssessment: (() => {
        const cleaned = fix(raw.expertAssessment).replace(/^基于[^：:]{0,24}[：:]\s*/u, "");
        return `基于公开案例的谨慎判断：${cleaned}`;
      })(),
      trends: raw.trends.map((t) => ({
        ...t, title: fix(t.title), badge: fix(t.badge), question: fix(t.question),
        summary: fix(t.summary), evidence: fix(t.evidence), boundary: fix(t.boundary),
      })),
      regionalComparisons: raw.regionalComparisons.map((rc) => ({ ...rc, title: fix(rc.title), summary: fix(rc.summary) })),
      observedSignals: raw.observedSignals.map((text) => fix(text)),
      featuredEvents: raw.featuredEvents?.map((f) => ({ ...f, reason: fix(f.reason) })),
      recommendations: raw.recommendations.map((r) => ({
        ...r, title: fix(r.title), advice: fix(r.advice), rationale: fix(r.rationale),
      })),
      boundaries: raw.boundaries.map((text) => fix(text)),
    };

    const requireValidCases = (item: { title: string; caseIds: string[] }) => {
      const seen = new Set<string>();
      item.caseIds = item.caseIds.filter((id) => validEventIds.has(id) && !seen.has(id) && Boolean(seen.add(id))).slice(0, 4);
      if (item.caseIds.length === 0) throw new Error(`Annual narrative item has no valid industry case: ${item.title}`);
    };
    for (const trend of d.trends) requireValidCases(trend);
    for (const recommendation of d.recommendations) requireValidCases(recommendation);
    if (d.featuredEvents) {
      const seenFeatured = new Set<string>();
      const cleaned = d.featuredEvents
        .filter((entry) => validEventIds.has(entry.eventId) && !seenFeatured.has(entry.eventId) && Boolean(seenFeatured.add(entry.eventId)))
        .slice(0, 5);
      d.featuredEvents = cleaned.length > 0 ? cleaned : undefined;
    }
    return d;
  };

  let lastReceiptId: number | null = null;
  let data: z.infer<typeof AnnualAiNarrativeSchema> | null = null;
  let extraFeedback = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await chatJson({
      model,
      purpose: "annual_observation",
      subject: `annual:${year}:${slug}:${region}`,
      promptVersion: ANNUAL_PROMPT_VERSION,
      system,
      user: extraFeedback ? `${baseUser}\n\n【上次输出被退回，请全部修正后重出完整 JSON】\n${extraFeedback}` : baseUser,
      schema: AnnualAiNarrativeSchema,
      temperature: attempt === 0 ? 0.25 : 0.15,
      maxTokens: 7500,
    });
    lastReceiptId = res.receiptId;
    const candidate = normalizeNarrative(res.data);
    const problems = findAnnualNarrativeProblems(candidate);
    if (problems.length === 0) {
      data = candidate;
      break;
    }
    extraFeedback = problems.map((p) => `- ${p}`).join("\n");
    console.warn(JSON.stringify({ level: "warn", msg: "annual narrative gate rejected output", target: `annual:${year}:${slug}:${region}`, attempt, problems }));
  }
  if (!data) {
    // Never overwrite an existing good narrative with banned qualitative copy.
    throw new Error(`Annual narrative failed wording gate after 2 attempts (${year}:${slug}:${region}): ${extraFeedback.replace(/\n/g, "; ")}`);
  }

  await sql.begin(async (tx) => {
    await tx`
      INSERT INTO annual_observations
        (year, slug, region, status, window_start, window_end, source_count, content, model, prompt_version, revision, generated_at, updated_at)
      VALUES
        (${year}, ${slug}, ${region}, ${status}, ${win.start}, ${win.end}, ${detail.kpis.totalArticles},
         ${tx.json(data as never)}, ${model}, ${ANNUAL_PROMPT_VERSION}, 1, now(), now())
      ON CONFLICT (year, slug, region) DO UPDATE SET
        status = EXCLUDED.status,
        source_count = EXCLUDED.source_count,
        content = EXCLUDED.content,
        model = EXCLUDED.model,
        prompt_version = EXCLUDED.prompt_version,
        revision = annual_observations.revision + 1,
        generated_at = now(),
        updated_at = now()`;
    await emit("reportsChanged", { reason: `annual:${year}:${slug}:${region} (${reason})` }, tx);
    if (lastReceiptId !== null) await completeReceipt(tx, lastReceiptId);
  });

  return { year, slug, region, written: true };
}

/**
 * Years eligible for automated AI refresh/finalization: opens on Dec 1 (YYYY-12-01 00:00+08:00),
 * refreshes daily during December, and finalizes once after Dec 31.
 */
export function dueAnnualTargetYears(now = new Date()): number[] {
  const currentYear = beijingParts(now).year;
  const targetYears: number[] = [];
  if (isAnnualOpened(currentYear, now)) targetYears.push(currentYear);
  if (isAnnualOpened(currentYear - 1, now)) targetYears.push(currentYear - 1);
  return targetYears;
}

/**
 * Scheduled job: opens each year (>= 2026) on Dec 1 Beijing time (YYYY-12-01 00:00+08:00),
 * refreshes daily during December when new articles arrive, and finalizes once after Dec 31.
 */
export async function composeDueAnnualObservations(now = new Date()): Promise<{
  written: string[];
  skipped: string[];
  failed: string[];
}> {
  if (!modelCallsEnabled()) {
    return { written: [], skipped: ["model_calls_disabled"], failed: [] };
  }
  const targetYears = dueAnnualTargetYears(now);

  const written: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];

  for (const year of targetYears) {
    const finalizedTarget = isAnnualFinalized(year, now);
    const existingRows = await sql<{ slug: string; region: string; status: string; updated_at: Date }[]>`
      SELECT slug, region, status, updated_at FROM annual_observations WHERE year = ${year}`;
    const existingMap = new Map(existingRows.map((r) => [`${r.slug}:${r.region}`, r]));

    for (const region of ANNUAL_AI_REGIONS) {
      for (const slug of ANNUAL_SLUGS) {
        if (shutdownSignal.signal.aborted) break;
        const key = `${year}:${slug}:${region}`;
        const existing = existingMap.get(`${slug}:${region}`);
        if (finalizedTarget && existing?.status === "finalized") {
          skipped.push(`${key}:already_finalized`);
          continue;
        }
        if (!finalizedTarget && existing && now.getTime() - existing.updated_at.getTime() < REFRESH_INTERVAL_MS) {
          skipped.push(`${key}:fresh`);
          continue;
        }
        try {
          const res = await composeAnnualObservation(year, slug, finalizedTarget ? "finalize" : "scheduled", now, region);
          if (res.written) written.push(key);
          else skipped.push(`${key}:${res.skipped ?? "skipped"}`);
        } catch (err) {
          if (shutdownSignal.signal.aborted) break;
          failed.push(key);
          console.error(JSON.stringify({ level: "error", msg: "annual observation failed", target: key, error: logError(err) }));
        }
      }
    }
  }

  return { written, skipped, failed };
}

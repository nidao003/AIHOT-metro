// Web search as a source (Parallel Search API): overseas metro news that no RSS feed covers.
// The stored body is the provider's excerpt; the article page is not fetched again.
import { textToHtml } from "../content/sanitize.ts";
import { collapseWhitespace, stripTags } from "../lib/text.ts";
import { parallelSearch, type ParallelSearchResult, type ParallelSourcePolicy } from "../providers/parallel.ts";
import { readPublicationDate } from "./dates.ts";
import { FetchError, type Candidate, type SourceRow } from "./types.ts";

/** Three hours: retries within a bucket reuse the paid answer, a new bucket searches again. */
const WINDOW_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Rolling YYYY-MM-DD lower bound for Parallel source_policy.after_date. */
export function afterDateForRecentDays(recentDays: unknown, now = new Date()): string | undefined {
  if (typeof recentDays !== "number" || !Number.isInteger(recentDays) || recentDays < 1 || recentDays > 3650) {
    return undefined;
  }
  return new Date(now.getTime() - recentDays * DAY_MS).toISOString().slice(0, 10);
}

function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.map((v) => (typeof v === "string" ? v.trim() : "")).filter(Boolean);
  return out.length ? out : undefined;
}

/** Build Parallel advanced_settings.source_policy from web_search source config. */
export function buildSourcePolicy(config: Record<string, unknown>, now = new Date()): ParallelSourcePolicy | undefined {
  const include_domains = stringList(config.includeDomains);
  const exclude_domains = stringList(config.excludeDomains);
  const after_date = afterDateForRecentDays(config.recentDays, now);
  if (!include_domains && !exclude_domains && !after_date) return undefined;
  return {
    ...(include_domains ? { include_domains } : {}),
    ...(exclude_domains ? { exclude_domains } : {}),
    ...(after_date ? { after_date } : {}),
  };
}

/** Drop X/Twitter account homepages while keeping real posts, trending topics, and articles. */
function isSkippedXShell(url: string): boolean {
  try {
    const u = new URL(url);
    if (!/^(?:www\.)?(?:x|twitter)\.com$/i.test(u.hostname)) return false;
    return !/\/(?:status|article)\/\d+|\/i\/trending\/\d+/i.test(u.pathname);
  } catch {
    return false;
  }
}

/** Turn a raw/Markdown search excerpt into a clean plain-text fallback title. */
export function excerptToTitle(text: string): string {
  let clean = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi, "$1")
    .replace(/\\#/g, "#");
  clean = collapseWhitespace(clean);
  // Strip duplicated X profile header: "@handle Display Name @handle [Show translation] body"
  clean = clean.replace(/^@([A-Za-z0-9_]+)\s+(.+?)\s+@\1(?:\s+Show translation)?\s+/i, "$2: ");
  // Normalize X author header: "Display Name @handle [Show translation] body"
  clean = clean.replace(/^([^@]{1,80}?)\s+@[A-Za-z0-9_]+(?:\s+Show translation)?\s+/i, "$1: ");
  return collapseWhitespace(clean).slice(0, 120);
}

export function candidatesFromSearch(results: ParallelSearchResult[], opts: { requireDate?: boolean } = {}): Candidate[] {
  const unique = new Map<string, Candidate>();
  for (const r of results) {
    const url = typeof r.url === "string" ? r.url.trim() : "";
    if (!/^https?:\/\//.test(url) || unique.has(url) || isSkippedXShell(url)) continue;
    const excerpts = (Array.isArray(r.excerpts) ? r.excerpts : []).filter((e): e is string => typeof e === "string" && e.trim() !== "");
    const text = collapseWhitespace(excerpts.join("\n\n"));
    const candidateTitle = typeof r.title === "string" ? r.title.trim() : "";
    // Parallel sometimes echoes the bare tweet URL as title; fall back to the excerpt lead instead.
    const rawTitle = /^https?:\/\/\S+$/i.test(candidateTitle) ? "" : candidateTitle;
    // A result with neither a title nor an excerpt has nothing to show: its URL alone is not an article.
    if (!rawTitle && !text) continue;
    const title = collapseWhitespace(stripTags(rawTitle || excerptToTitle(text)));
    const date = readPublicationDate(r.publish_date ?? null);
    if (opts.requireDate && !date.publishedAt) continue;
    unique.set(url, {
      url,
      title,
      excerpt: text ? text.slice(0, 2000) : null,
      publishedAt: date.publishedAt,
      publicationTime: date.publicationTime,
      bodyText: text ? text.slice(0, 20_000) : null,
      bodyHtml: text ? textToHtml(text) : null,
      bodyStatus: text ? "ok" : "none",
      raw: { search: { title: r.title ?? null, publishDate: r.publish_date ?? null } },
    });
  }
  return [...unique.values()];
}

/** Config: queries (array) or query (one), optional objective/mode/maxCharsTotal/includeDomains/excludeDomains/recentDays/requireDate. */
export async function fetchWebSearch(source: SourceRow): Promise<{ candidates: Candidate[]; receiptIds: number[] }> {
  const c = source.config;
  const queries = (Array.isArray(c.queries) ? c.queries : c.query !== undefined ? [c.query] : [])
    .map((q) => String(q).trim()).filter((q) => q !== "");
  if (queries.length === 0) throw new FetchError("web_search needs queries");
  if (queries.length > 8) throw new FetchError("web_search accepts at most 8 queries");
  const mode = typeof c.mode === "string" ? c.mode as "turbo" | "fast" | "basic" | "advanced" : undefined;
  const sourcePolicy = buildSourcePolicy(c);
  const res = await parallelSearch({
    queries,
    objective: typeof c.objective === "string" && c.objective.trim() ? c.objective.trim() : undefined,
    mode,
    maxCharsTotal: Number.isFinite(Number(c.maxCharsTotal)) && Number(c.maxCharsTotal) > 0 ? Number(c.maxCharsTotal) : undefined,
    sourcePolicy,
  }, { purpose: "source_listing", subject: `source:${source.id}`, window: String(Math.floor(Date.now() / WINDOW_MS)) });
  return { candidates: candidatesFromSearch(res.results, { requireDate: c.requireDate === true }), receiptIds: [res.receiptId] };
}

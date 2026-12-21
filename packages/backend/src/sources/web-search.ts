// Web search as a source (Parallel Search API): overseas metro news that no RSS feed covers.
// The stored body is the provider's excerpt; the article page is not fetched again.
import { textToHtml } from "../content/sanitize.ts";
import { collapseWhitespace, stripTags } from "../lib/text.ts";
import { parallelSearch, type ParallelSearchResult } from "../providers/parallel.ts";
import { readPublicationDate } from "./dates.ts";
import { FetchError, type Candidate, type SourceRow } from "./types.ts";

/** Three hours: retries within a bucket reuse the paid answer, a new bucket searches again. */
const WINDOW_MS = 3 * 60 * 60 * 1000;

export function candidatesFromSearch(results: ParallelSearchResult[]): Candidate[] {
  const unique = new Map<string, Candidate>();
  for (const r of results) {
    const url = typeof r.url === "string" ? r.url.trim() : "";
    if (!/^https?:\/\//.test(url) || unique.has(url)) continue;
    const excerpts = (Array.isArray(r.excerpts) ? r.excerpts : []).filter((e): e is string => typeof e === "string" && e.trim() !== "");
    const text = collapseWhitespace(excerpts.join("\n\n"));
    const rawTitle = typeof r.title === "string" ? r.title.trim() : "";
    // A result with neither a title nor an excerpt has nothing to show: its URL alone is not an article.
    if (!rawTitle && !text) continue;
    const title = collapseWhitespace(stripTags(rawTitle || text.slice(0, 120)));
    const date = readPublicationDate(r.publish_date ?? null);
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

/** Config: queries (array) or query (one), optional objective/mode/maxCharsTotal. */
export async function fetchWebSearch(source: SourceRow): Promise<{ candidates: Candidate[]; receiptIds: number[] }> {
  const c = source.config;
  const queries = (Array.isArray(c.queries) ? c.queries : c.query !== undefined ? [c.query] : [])
    .map((q) => String(q).trim()).filter((q) => q !== "");
  if (queries.length === 0) throw new FetchError("web_search needs queries");
  if (queries.length > 8) throw new FetchError("web_search accepts at most 8 queries");
  const mode = typeof c.mode === "string" ? c.mode as "turbo" | "fast" | "basic" | "advanced" : undefined;
  const res = await parallelSearch({
    queries,
    objective: typeof c.objective === "string" && c.objective.trim() ? c.objective.trim() : undefined,
    mode,
    maxCharsTotal: Number.isFinite(Number(c.maxCharsTotal)) && Number(c.maxCharsTotal) > 0 ? Number(c.maxCharsTotal) : undefined,
  }, { purpose: "source_listing", subject: `source:${source.id}`, window: String(Math.floor(Date.now() / WINDOW_MS)) });
  return { candidates: candidatesFromSearch(res.results), receiptIds: [res.receiptId] };
}

// Parallel web search. Paid per request: every call goes through receipts and the budget.
import { credential } from "../config.ts";
import { guardedFetch } from "../lib/http-fetch.ts";
import { assertAccepted, paidRequest, type CallOutcome } from "./receipts.ts";

export interface ParallelSearchResult {
  url: string;
  title?: string | null;
  publish_date?: string | null;
  excerpts?: string[] | null;
}

export interface ParallelSearchInput {
  queries: string[];
  objective?: string;
  mode?: "turbo" | "fast" | "basic" | "advanced";
  maxCharsTotal?: number;
}

const API = "https://api.parallel.ai/v1/search";

/**
 * One Search API call behind a receipt. `window` makes the receipt identity time-bucketed, so the same
 * queries inside one bucket reuse the stored answer instead of paying again.
 */
export async function parallelSearch(input: ParallelSearchInput,
  opts: { purpose: string; subject: string; window: string }): Promise<{ results: ParallelSearchResult[]; receiptId: number; reused: boolean }> {
  const key = credential("collectors", "PARALLEL_API_KEY");
  if (!key) throw new Error("PARALLEL_API_KEY is not configured");
  const body = {
    search_queries: input.queries,
    ...(input.objective ? { objective: input.objective } : {}),
    ...(input.mode ? { mode: input.mode } : {}),
    ...(input.maxCharsTotal ? { max_chars_total: input.maxCharsTotal } : {}),
  };
  const receipt = await paidRequest({
    service: "parallel",
    purpose: opts.purpose,
    subject: opts.subject,
    identity: { queries: input.queries, objective: input.objective ?? null, mode: input.mode ?? null, window: opts.window },
    requestSummary: { queries: input.queries, mode: input.mode ?? null, window: opts.window },
  }, async () => {
    const res = await guardedFetch(API, {
      method: "POST",
      headers: { "x-api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
      timeoutMs: 60_000,
      maxBytes: 8 * 1024 * 1024,
      route: "direct",
    });
    const text = res.text();
    assertAccepted("parallel", res.status, text);
    const json = JSON.parse(text) as { results?: ParallelSearchResult[] };
    return { response: json, usage: { results: json.results?.length ?? 0 }, cost: null } satisfies CallOutcome;
  });
  const json = receipt.response as { results?: ParallelSearchResult[] };
  return { results: json.results ?? [], receiptId: receipt.receiptId, reused: receipt.reused };
}

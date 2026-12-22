// One-shot / reusable history backfill for enabled overseas & HK/TW sources.
// Reuses the engine's listing parsers, detail enricher, upsertMaterial (with backfill="history-backfill"),
// and queueProcessing (historical articles wait behind live news and stay out of today's daily issue).
//
// Example (inside prod worker container):
//   docker exec -i -e SINCE=2025-01-01 -e MAX_PAGES=30 -e MAX_NEW_PER_SOURCE=250 -e CONCURRENCY=4 \
//     metrohot-worker-1 node --input-type=module < scripts/backfill-overseas-history.ts
import { upsertMaterial } from "@aihot/backend/content/materials";
import { closeDb, sql } from "@aihot/backend/db";
import { queueProcessing } from "@aihot/backend/jobs/content";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { installModules } from "@aihot/backend/modules";
import { enrichDetails, listingEntries, storedDetails } from "@aihot/backend/sources/collect";
import { readJsonList } from "@aihot/backend/sources/json-list";
import { fetchRss } from "@aihot/backend/sources/rss";
import type { Candidate, SourceRow } from "@aihot/backend/sources/types";
import { readWebList } from "@aihot/backend/sources/web-list";
import { SERVER_MODULES } from "@aihot/site/modules/server";

installModules(SERVER_MODULES);

function argValue(flag: string): string | undefined {
  const prefix = `--${flag}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

const SINCE = argValue("since") ?? process.env.SINCE ?? "2025-01-01";
const sinceMs = Date.parse(`${SINCE}T00:00:00Z`);
if (!Number.isFinite(sinceMs)) throw new Error(`Invalid SINCE date: ${SINCE}`);

const MAX_PAGES = Math.max(1, Number(argValue("max-pages") ?? process.env.MAX_PAGES ?? 30));
const MAX_NEW_PER_SOURCE = Math.max(1, Number(argValue("max-new") ?? process.env.MAX_NEW_PER_SOURCE ?? 250));
const CONCURRENCY = Math.max(1, Number(argValue("concurrency") ?? process.env.CONCURRENCY ?? 4));
const DRY_RUN = process.argv.includes("--dry-run") || process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
const ONLY_SOURCES = (argValue("sources") ?? process.env.SOURCES ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const SLEEP_MS = 250;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface PageSpec {
  label: string;
  config: Record<string, unknown>;
}

function withQueryParam(rawUrl: string, key: string, value: string | number): string {
  const u = new URL(rawUrl);
  u.searchParams.set(key, String(value));
  return u.toString();
}

function withWpPagePath(rawUrl: string, page: number): string {
  const base = rawUrl.replace(/\/+$/, "");
  return `${base}/page/${page}/`;
}

const DRUPAL_ZERO_INDEXED = new Set([
  "web-us-sfmta-news",
  "web-us-soundtransit-news",
  "web-us-cleveland-rta",
  "web-ooh-jcdecaux-press",
  "web-eu-paris-sgp",
  "web-au-tfnsw-news",
  "web-au-sydney-metro-news",
]);

const WP_PATH_PAGED = new Set([
  "web-uk-nexus-metro",
  "web-intl-uitp-news",
]);

function buildPageSpecs(source: SourceRow, maxPages: number): PageSpec[] {
  const c = source.config;

  if (source.id === "json-hk-mtr-hkex" && typeof c.url === "string") {
    const fromDate = SINCE.replaceAll("-", "");
    const patched = c.url
      .replace(/rowRange=\d+/i, "rowRange=300")
      .replace(/fromDate=\d+/i, `fromDate=${fromDate}`);
    return [{ label: "hkex-range", config: { ...c, url: patched } }];
  }

  if (source.kind === "rss" && typeof c.feedUrl === "string") {
    const specs: PageSpec[] = [{ label: "p1", config: { ...c } }];
    for (let p = 2; p <= maxPages; p++) {
      specs.push({ label: `paged=${p}`, config: { ...c, feedUrl: withQueryParam(c.feedUrl, "paged", p) } });
    }
    return specs;
  }

  if (source.kind === "web_list" && typeof c.url === "string") {
    if (source.id === "web-hk-mtr-press-releases") {
      return [
        { label: "current", config: { ...c } },
        { label: "year=2025", config: { ...c, url: "https://www.mtr.com.hk/en/corporate/news/corporate.php?year=2025" } },
      ];
    }
    if (source.id === "web-jp-keikyu-news") {
      return [
        { label: "2026", config: { ...c } },
        { label: "2025", config: { ...c, url: "https://www.keikyu.co.jp/company/news/2025/index.html" } },
      ];
    }
    if (source.id === "web-tw-tra-news") {
      const specs: PageSpec[] = [{ label: "page=1", config: { ...c } }];
      for (let p = 2; p <= maxPages; p++) {
        specs.push({ label: `page=${p}`, config: { ...c, url: withQueryParam(c.url, "page", p) } });
      }
      return specs;
    }
    if (source.id === "web-tw-taipei-metro-news") {
      const specs: PageSpec[] = [{ label: "p1", config: { ...c } }];
      for (let p = 2; p <= maxPages; p++) {
        const u = withQueryParam(withQueryParam(c.url, "page", p), "PageSize", 20);
        specs.push({ label: `page=${p}`, config: { ...c, url: u } });
      }
      return specs;
    }
    if (source.id === "web-tw-krtc-news") {
      // News listing lives at /Information/news with h3 title, .bot date, and ?txtStartDate=...&p=N pagination.
      const specs: PageSpec[] = [];
      for (let p = 1; p <= maxPages; p++) {
        const u = `https://www.krtc.com.tw/Information/news?txtStartDate=${SINCE}&p=${p}`;
        specs.push({
          label: `p=${p}`,
          config: { ...c, url: u, titleSelector: "h3", publishedAtSelector: ".bot" },
        });
      }
      return specs;
    }
    if (DRUPAL_ZERO_INDEXED.has(source.id)) {
      const specs: PageSpec[] = [{ label: "page=0", config: { ...c } }];
      for (let p = 1; p < maxPages; p++) {
        specs.push({ label: `page=${p}`, config: { ...c, url: withQueryParam(c.url, "page", p) } });
      }
      return specs;
    }
    if (WP_PATH_PAGED.has(source.id)) {
      const specs: PageSpec[] = [{ label: "p1", config: { ...c } }];
      for (let p = 2; p <= maxPages; p++) {
        specs.push({ label: `page/${p}`, config: { ...c, url: withWpPagePath(c.url, p) } });
      }
      return specs;
    }
    return [{ label: "p1-uncapped", config: { ...c } }];
  }

  return [{ label: "p1-uncapped", config: { ...c } }];
}

async function fetchListingPage(pageSource: SourceRow): Promise<Candidate[]> {
  if (pageSource.kind === "rss") {
    return (await fetchRss(pageSource, { force: true })).candidates;
  }
  if (pageSource.kind === "web_list") {
    return (await readWebList(pageSource, { force: true })).candidates;
  }
  if (pageSource.kind === "json_list") {
    return (await readJsonList(pageSource, { force: true })).candidates;
  }
  return [];
}

interface SourceSummary {
  id: string;
  kind: string;
  pages: number;
  seen: number;
  created: number;
  skippedOld: number;
  skippedUndated: number;
  skippedExisting: number;
  earliest: string | null;
  stopReason: string;
  error?: string;
}

async function backfillOneSource(source: SourceRow): Promise<SourceSummary> {
  const specs = buildPageSpecs(source, MAX_PAGES);
  const seenUrls = new Set<string>();
  const summary: SourceSummary = {
    id: source.id,
    kind: source.kind,
    pages: 0,
    seen: 0,
    created: 0,
    skippedOld: 0,
    skippedUndated: 0,
    skippedExisting: 0,
    earliest: null,
    stopReason: "max-pages",
  };

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i]!;
    const pageSource: SourceRow = { ...source, cursor: null, config: spec.config };
    let rawFound: Candidate[];
    try {
      rawFound = await fetchListingPage(pageSource);
    } catch (e) {
      if (i === 0) {
        summary.stopReason = "p1-error";
        summary.error = String(e instanceof Error ? e.message : e).slice(0, 140);
      } else {
        summary.stopReason = `stopped-at-${spec.label}-err`;
      }
      break;
    }

    summary.pages += 1;
    if (!rawFound.length) {
      summary.stopReason = `empty-${spec.label}`;
      break;
    }

    const freshRaw = rawFound.filter((c) => {
      if (seenUrls.has(c.url)) return false;
      seenUrls.add(c.url);
      return true;
    });

    if (!freshRaw.length) {
      summary.stopReason = `dup-page-${spec.label}`;
      break;
    }
    summary.seen += freshRaw.length;

    const entries = await listingEntries(pageSource, freshRaw);
    if (!entries.length) {
      if (i > 0) {
        summary.stopReason = `filtered-empty-${spec.label}`;
        break;
      }
      await sleep(SLEEP_MS);
      continue;
    }

    const known = await storedDetails(entries.map((c) => c.identityKey!));
    const unseen = entries.filter((c) => !known.has(c.identityKey!));
    summary.skippedExisting += entries.length - unseen.length;

    if (unseen.length && source.config.detail) {
      await enrichDetails(unseen, pageSource, known, {
        budget: 25,
        datedOut: {},
        retries: {},
        admits: (c) => !!c.publishedAt && c.publishedAt.getTime() >= sinceMs,
      });
    }

    let newestOnPage = -Infinity;
    let datedCount = 0;

    for (const c of unseen) {
      if (summary.created >= MAX_NEW_PER_SOURCE) {
        summary.stopReason = "max-new-reached";
        break;
      }
      if (!c.publishedAt) {
        summary.skippedUndated += 1;
        continue;
      }
      const ts = c.publishedAt.getTime();
      datedCount += 1;
      if (ts > newestOnPage) newestOnPage = ts;
      if (ts < sinceMs) {
        summary.skippedOld += 1;
        continue;
      }

      const day = c.publishedAt.toISOString().slice(0, 10);
      if (!summary.earliest || day < summary.earliest) summary.earliest = day;

      if (DRY_RUN) {
        summary.created += 1;
        continue;
      }

      try {
        const res = await upsertMaterial({
          ...c,
          sourceId: source.id,
          via: "import",
          backfill: "history-backfill",
        });
        if (res.created) {
          summary.created += 1;
          if (res.processingNeeded) await queueProcessing(res.articleId);
        } else {
          summary.skippedExisting += 1;
        }
      } catch (e) {
        console.error(`[${source.id}] upsert error on ${c.url}:`, String(e instanceof Error ? e.message : e).slice(0, 140));
      }
    }

    // Track earliest known date from already-existing items on the page too for accurate early-stop.
    for (const c of entries) {
      const ts = c.publishedAt?.getTime();
      if (ts !== undefined && Number.isFinite(ts)) {
        datedCount += 1;
        if (ts > newestOnPage) newestOnPage = ts;
      }
    }

    if (summary.created >= MAX_NEW_PER_SOURCE) {
      summary.stopReason = "max-new-reached";
      break;
    }
    if (datedCount > 0 && newestOnPage < sinceMs) {
      summary.stopReason = `before-since-${spec.label}`;
      break;
    }

    if (i < specs.length - 1) await sleep(SLEEP_MS);
  }

  return summary;
}

async function runPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++]!;
      results.push(await fn(current));
    }
  });
  await Promise.all(workers);
  return results;
}

try {
  const sources = ONLY_SOURCES.length
    ? await sql<SourceRow[]>`
        SELECT * FROM sources
        WHERE enabled AND kind IN ('rss', 'web_list', 'json_list')
          AND id = ANY(${ONLY_SOURCES})
        ORDER BY id`
    : await sql<SourceRow[]>`
        SELECT * FROM sources
        WHERE enabled AND kind IN ('rss', 'web_list', 'json_list')
          AND (
            id ~ '^(rss|web|json)-(hk|tw|mo|jp|kr|sg|au|in|us|ca|uk|gb|eu|fr|de|es|it|be|ooh|intl)-'
            OR id = 'web-tetsudo-news'
          )
        ORDER BY id`;

  console.log(JSON.stringify({
    event: "start",
    since: SINCE,
    maxPages: MAX_PAGES,
    maxNewPerSource: MAX_NEW_PER_SOURCE,
    concurrency: CONCURRENCY,
    dryRun: DRY_RUN,
    sourceCount: sources.length,
  }));

  const results = await runPool(sources, CONCURRENCY, async (s) => {
    const r = await backfillOneSource(s);
    console.log(JSON.stringify(r));
    return r;
  });

  const totals = results.reduce((acc, r) => {
    acc.sources += 1;
    acc.pages += r.pages;
    acc.seen += r.seen;
    acc.created += r.created;
    acc.skippedOld += r.skippedOld;
    acc.skippedUndated += r.skippedUndated;
    acc.skippedExisting += r.skippedExisting;
    if (r.error) acc.errors += 1;
    return acc;
  }, { sources: 0, pages: 0, seen: 0, created: 0, skippedOld: 0, skippedUndated: 0, skippedExisting: 0, errors: 0 });

  console.log(JSON.stringify({ event: "done", totals }));
} finally {
  await stopBoss();
  await closeDb();
}

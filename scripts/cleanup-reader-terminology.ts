// One-shot stock terminology cleanup for already-generated reader text (publications/analyses/stories).
// - Applies applyTerminologyFixes (fixed phrase swaps only; company registered names are protected).
// - Dry-run by default; pass --apply to write. Writes a JSON backup of original values before applying.
// Usage (inside api/worker container or on host with env):
//   node scripts/cleanup-reader-terminology.ts            # dry-run
//   node scripts/cleanup-reader-terminology.ts --apply --out=/data/terminology-backup.json
import { writeFile } from "node:fs/promises";
import { sql, closeDb } from "../packages/backend/src/db.ts";
import { applyTerminologyFixes, applyTerminologyToCopy } from "../packages/backend/src/editorial/terminology.ts";
import { publishArticleTx } from "../packages/backend/src/publication/publish.ts";
import { syncArticleEventCopyTx } from "../packages/backend/src/events/copy.ts";

const apply = process.argv.includes("--apply");
const outArg = process.argv.find((a) => a.startsWith("--out="));
const outPath = outArg ? outArg.slice("--out=".length) : `/tmp/terminology-backup-${Date.now()}.json`;

interface AnalysisRow { id: number; article_id: string; title_zh: string | null; summary_zh: string | null; reason_zh: string | null }
interface StoryRow { id: number; title: string; digest: string | null }

const analyses = await sql<AnalysisRow[]>`
  SELECT DISTINCT ON (an.article_id) an.id, an.article_id, an.title_zh, an.summary_zh, an.reason_zh
  FROM analyses an
  JOIN articles a ON a.id = an.article_id
  WHERE (an.title_zh LIKE '%非票务经营%' OR an.summary_zh LIKE '%非票务经营%' OR an.reason_zh LIKE '%非票务经营%'
      OR an.title_zh LIKE '%资源开发%' OR an.summary_zh LIKE '%资源开发%'
      OR an.title_zh LIKE '%有限判断%' OR an.summary_zh LIKE '%有限判断%'
      OR an.title_zh LIKE '%项目事件%' OR an.summary_zh LIKE '%项目事件%'
      OR an.title_zh LIKE '%商业与变现%' OR an.summary_zh LIKE '%商业与变现%'
      OR an.summary_zh LIKE '%含港澳台%' OR an.summary_zh LIKE '%（港澳台）%')
    AND an.id = (SELECT id FROM analyses x WHERE x.article_id = an.article_id ORDER BY input_revision DESC, id DESC LIMIT 1)
`;

const stories = await sql<StoryRow[]>`
  SELECT id, title, digest FROM stories
  WHERE title LIKE '%非票务经营%' OR title LIKE '%资源开发%' OR title LIKE '%有限判断%' OR title LIKE '%项目事件%'
     OR coalesce(digest, '') LIKE '%非票务经营%' OR coalesce(digest, '') LIKE '%资源开发%'
     OR coalesce(digest, '') LIKE '%有限判断%' OR coalesce(digest, '') LIKE '%项目事件%'
`;

const planAnalyses = analyses.flatMap((r) => {
  const next = applyTerminologyToCopy({
    titleZh: r.title_zh ?? "",
    summaryZh: r.summary_zh ?? "",
    reasonZh: r.reason_zh,
  });
  const changed = next.titleZh !== (r.title_zh ?? "") || next.summaryZh !== (r.summary_zh ?? "") || next.reasonZh !== r.reason_zh;
  return changed ? [{ ...r, next }] : [];
});

const planStories = stories.flatMap((r) => {
  const nextTitle = r.title.replace(/非票务经营/g, "非票务业务");
  const nextDigest = r.digest === null ? null : applyTerminologyFixes(r.digest);
  return nextTitle !== r.title || nextDigest !== r.digest ? [{ ...r, nextTitle, nextDigest }] : [];
});

console.log(JSON.stringify({
  mode: apply ? "apply" : "dry-run",
  analysesChanged: planAnalyses.length,
  storiesChanged: planStories.length,
  analysisSample: planAnalyses.slice(0, 12).map((r) => ({ articleId: r.article_id, before: r.title_zh, after: r.next.titleZh })),
  storySample: planStories.slice(0, 8).map((r) => ({ id: r.id, before: r.title, after: r.nextTitle })),
}, null, 2));

if (apply) {
  await writeFile(outPath, JSON.stringify({ analyses: planAnalyses.map(({ next: _next, ...old }) => old), stories: planStories.map(({ nextTitle: _t, nextDigest: _d, ...old }) => old) }, null, 2), "utf8");
  console.log(`backup written to ${outPath}`);
  await sql.begin(async (tx) => {
    for (const r of planAnalyses) {
      await tx`
        UPDATE analyses SET title_zh = ${r.next.titleZh}, summary_zh = ${r.next.summaryZh}, reason_zh = ${r.next.reasonZh}
        WHERE id = ${r.id}`;
      await publishArticleTx(tx, r.article_id);
      await syncArticleEventCopyTx(tx, r.article_id);
    }
    for (const s of planStories) {
      await tx`UPDATE stories SET title = ${s.nextTitle}, digest = ${s.nextDigest}, updated_at = now() WHERE id = ${s.id}`;
    }
  });
  console.log(`applied updates for ${planAnalyses.length} analyses and ${planStories.length} stories`);
}

await closeDb();

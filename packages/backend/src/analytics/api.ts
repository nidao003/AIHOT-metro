// API and MCP access, recorded by the API process that answered the request. Rows are buffered and
// written in batches: the counter is telemetry about our own traffic, so a slow or failed insert
// must never slow down or fail the reader's request. Loss on shutdown is acceptable and capped.
import { sql } from "../db.ts";
import { locate, normalizeIp } from "./locate.ts";
import type { Range } from "./query.ts";

export type ApiKind = "api" | "mcp";

export interface ApiHit {
  kind: ApiKind;
  surface: string;
  route: string;
  tool?: string | null;
  method?: string | null;
  status?: number | null;
  durationMs?: number | null;
  client?: string | null;
  userAgent?: string | null;
  isBot?: boolean;
  ip?: string | null;
}

interface Row {
  kind: string; surface: string; route: string; tool: string | null; method: string | null;
  status: number | null; duration_ms: number | null; client: string | null; user_agent: string | null;
  is_bot: boolean; ip: string | null; country: string | null; region: string | null; city: string | null;
}

const MAX_QUEUE = 500;
const FLUSH_MS = 2000;

const queue: Row[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

export function recordApiHit(hit: ApiHit): void {
  const ip = normalizeIp(hit.ip);
  const geo = locate(ip);
  queue.push({
    kind: hit.kind,
    surface: hit.surface.slice(0, 32),
    route: hit.route.slice(0, 200),
    tool: hit.tool ? hit.tool.slice(0, 64) : null,
    method: hit.method ? hit.method.slice(0, 10) : null,
    status: typeof hit.status === "number" ? Math.round(hit.status) : null,
    duration_ms: typeof hit.durationMs === "number" && hit.durationMs >= 0 ? Math.round(hit.durationMs) : null,
    client: hit.client ? hit.client.slice(0, 64) : null,
    user_agent: hit.userAgent ? hit.userAgent.slice(0, 300) : null,
    is_bot: hit.isBot === true,
    ip,
    country: geo.country,
    region: geo.region,
    city: geo.city,
  });
  if (queue.length >= MAX_QUEUE) void flushApiHits();
  else if (!timer) timer = setTimeout(() => { timer = null; void flushApiHits(); }, FLUSH_MS);
}

export async function flushApiHits(): Promise<void> {
  if (flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.splice(0, queue.length);
  try {
    await sql`INSERT INTO api_events ${sql(batch)}`;
  } catch {
    // Dropped on purpose: access counters are not worth a retry loop or an error the request can see.
  } finally {
    flushing = false;
  }
}

export interface ApiDayRow { day: string; requests: number; clients: number; errors: number; avgMs: number }

/** Requests and distinct clients per calendar day, the two series the trend chart draws. */
export async function apiTimeline(range: Range, kind: ApiKind = "api"): Promise<ApiDayRow[]> {
  const rows = await sql<{ day: string; requests: string; clients: string; errors: string; avg_ms: string }[]>`
    SELECT (created_at AT TIME ZONE 'Asia/Shanghai')::date::text AS day,
      count(*)::text AS requests,
      count(DISTINCT coalesce(client, ip, '(unknown)'))::text AS clients,
      count(*) FILTER (WHERE status >= 400)::text AS errors,
      coalesce(round(avg(duration_ms)), 0)::text AS avg_ms
    FROM api_events
    WHERE kind = ${kind}
      AND (created_at AT TIME ZONE 'Asia/Shanghai')::date BETWEEN ${range.from}::date AND ${range.to}::date
    GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({
    day: r.day, requests: Number(r.requests), clients: Number(r.clients),
    errors: Number(r.errors), avgMs: Number(r.avg_ms),
  }));
}

export type ApiDimensionName = "route" | "tool" | "client" | "status" | "surface" | "country" | "city" | "method";

export async function apiDimension(name: ApiDimensionName, range: Range, kind: ApiKind = "api", limit = 30) {
  const expr = {
    route: sql`route`,
    tool: sql`coalesce(tool, '(未记录)')`,
    client: sql`coalesce(client, '(未识别)')`,
    status: sql`coalesce(status, 0)::text`,
    surface: sql`coalesce(surface, '(unknown)')`,
    country: sql`coalesce(country, '??')`,
    city: sql`coalesce(city, '(unknown)')`,
    method: sql`coalesce(method, '-')`,
  }[name];
  const rows = await sql<{ value: string; requests: string; clients: string; errors: string }[]>`
    SELECT ${expr} AS value,
      count(*)::text AS requests,
      count(DISTINCT coalesce(client, ip, '(unknown)'))::text AS clients,
      count(*) FILTER (WHERE status >= 400)::text AS errors
    FROM api_events
    WHERE kind = ${kind}
      AND (created_at AT TIME ZONE 'Asia/Shanghai')::date BETWEEN ${range.from}::date AND ${range.to}::date
      ${name === "tool" ? sql`AND tool IS NOT NULL` : sql`AND true`}
    GROUP BY 1 ORDER BY count(*) DESC LIMIT ${limit}`;
  return rows.map((r) => ({ value: r.value, requests: Number(r.requests), clients: Number(r.clients), errors: Number(r.errors) }));
}

export interface ApiOverview {
  range: Range;
  requests: number; clients: number; errors: number; errorRate: number;
  p95Ms: number; avgMs: number;
  mcpCalls: number; mcpTools: number;
  realtime: { requests: number; minutes: number };
}

export async function apiOverview(range: Range): Promise<ApiOverview> {
  const [row] = await sql<{ requests: string; clients: string; errors: string; p95: string; avg_ms: string }[]>`
    SELECT count(*)::text AS requests,
      count(DISTINCT coalesce(client, ip, '(unknown)'))::text AS clients,
      count(*) FILTER (WHERE status >= 400)::text AS errors,
      coalesce(percentile_disc(0.95) WITHIN GROUP (ORDER BY duration_ms), 0)::text AS p95,
      coalesce(round(avg(duration_ms)), 0)::text AS avg_ms
    FROM api_events
    WHERE kind = 'api'
      AND (created_at AT TIME ZONE 'Asia/Shanghai')::date BETWEEN ${range.from}::date AND ${range.to}::date`;
  const [mcp] = await sql<{ calls: string; tools: string }[]>`
    SELECT count(*)::text AS calls, count(DISTINCT tool)::text AS tools
    FROM api_events
    WHERE kind = 'mcp'
      AND (created_at AT TIME ZONE 'Asia/Shanghai')::date BETWEEN ${range.from}::date AND ${range.to}::date`;
  const [now] = await sql<{ n: string }[]>`
    SELECT count(*)::text AS n FROM api_events WHERE created_at > now() - interval '5 minutes'`;
  const requests = Number(row?.requests ?? 0);
  const errors = Number(row?.errors ?? 0);
  return {
    range,
    requests,
    clients: Number(row?.clients ?? 0),
    errors,
    errorRate: requests ? errors / requests : 0,
    p95Ms: Number(row?.p95 ?? 0),
    avgMs: Number(row?.avg_ms ?? 0),
    mcpCalls: Number(mcp?.calls ?? 0),
    mcpTools: Number(mcp?.tools ?? 0),
    realtime: { requests: Number(now?.n ?? 0), minutes: 5 },
  };
}

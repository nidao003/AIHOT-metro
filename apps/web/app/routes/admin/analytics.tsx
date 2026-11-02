import { SITE } from "@aihot/site";
import { Link } from "react-router";
import type { Route } from "./+types/analytics";
import { adminGet } from "../../lib/admin.server";
import { AdminPage, Card, DataTable, Stat } from "../../features/admin/ui";
import { TrendChart } from "../../features/admin/TrendChart";
import { num } from "../../features/admin/format";

interface DayRow {
  day: string; pv: number; uv: number; sessions: number; bounces: number;
  shares: number; outbound: number; searches: number; avgDurationMs: number;
}
interface DimRow { value: string; label: string; pv: number; uv: number }
interface Overview {
  range: { from: string; to: string };
  timeline: DayRow[];
  totals: Omit<DayRow, "day" | "avgDurationMs">;
  today: DayRow | null;
  realtime: { visitors: number; views: number };
  deepLanding: { deep: number; sessions: number };
}
interface ApiOverview {
  range: { from: string; to: string };
  requests: number; clients: number; errors: number; errorRate: number;
  p95Ms: number; avgMs: number;
  mcpCalls: number; mcpTools: number;
  realtime: { requests: number; minutes: number };
}
interface ApiDayRow { day: string; requests: number; clients: number; errors: number; avgMs: number }
interface ApiDimRow { value: string; label: string; requests: number; clients: number; errors: number }

const RANGES = [7, 30, 90];
const TABS = [
  { key: "web", label: "网页访问" },
  { key: "api", label: "API / MCP" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function seconds(ms: number): string {
  if (!ms) return "—";
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}分${s % 60}秒` : `${s}秒`;
}

function millis(ms: number): string {
  if (!ms) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}秒` : `${ms}毫秒`;
}

function rangeQuery(url: URL): string {
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const days = Math.min(Math.max(Number(url.searchParams.get("days")) || 7, 1), 365);
  return from && to ? `from=${from}&to=${to}` : `days=${days}`;
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const tab: TabKey = url.searchParams.get("tab") === "api" ? "api" : "web";
  const query = rangeQuery(url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days")) || 7, 1), 365);
  const custom = !!(url.searchParams.get("from") && url.searchParams.get("to"));

  if (tab === "api") {
    const [overview, timeline, route, tool, client, status, surface, country, city] = await Promise.all([
      adminGet<ApiOverview>(request, `/api/admin/analytics/api/overview?${query}`),
      adminGet<{ rows: ApiDayRow[] }>(request, `/api/admin/analytics/api/timeline?kind=api&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=route&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=tool&kind=mcp&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=client&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=status&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=surface&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=country&${query}`),
      adminGet<ApiDimRow[]>(request, `/api/admin/analytics/api/dimension?name=city&${query}`),
    ]);
    return { tab, days, custom, overview, timeline: timeline.rows, route, tool, client, status, surface, country, city };
  }

  const [overview, channel, referrer, device, city, article, path] = await Promise.all([
    adminGet<Overview>(request, `/api/admin/analytics/overview?${query}`),
    adminGet<DimRow[]>(request, `/api/admin/analytics/dimension?name=channel&${query}`),
    adminGet<DimRow[]>(request, `/api/admin/analytics/dimension?name=referrer&${query}`),
    adminGet<DimRow[]>(request, `/api/admin/analytics/dimension?name=device&${query}`),
    adminGet<DimRow[]>(request, `/api/admin/analytics/dimension?name=city&${query}`),
    adminGet<DimRow[]>(request, `/api/admin/analytics/dimension?name=article&${query}`),
    adminGet<DimRow[]>(request, `/api/admin/analytics/dimension?name=path&${query}`),
  ]);
  return { tab, days, custom, overview, channel, referrer, device, city, article, path };
}

export const meta: Route.MetaFunction = () => [{ title: `访问 · ${SITE.name} 后台` }];

const dayColumns = [
  { key: "day", label: "日期", render: (r: DayRow) => r.day },
  { key: "pv", label: "PV", align: "right" as const, render: (r: DayRow) => num(r.pv) },
  { key: "uv", label: "UV", align: "right" as const, render: (r: DayRow) => num(r.uv) },
  { key: "sessions", label: "会话", align: "right" as const, render: (r: DayRow) => num(r.sessions) },
  { key: "bounce", label: "跳出率", align: "right" as const, render: (r: DayRow) => (r.sessions ? `${Math.round((r.bounces / r.sessions) * 100)}%` : "—") },
  { key: "duration", label: "平均停留", align: "right" as const, render: (r: DayRow) => seconds(r.avgDurationMs) },
  { key: "shares", label: "分享", align: "right" as const, render: (r: DayRow) => num(r.shares) },
];

const apiDayColumns = [
  { key: "day", label: "日期", render: (r: ApiDayRow) => r.day },
  { key: "requests", label: "请求", align: "right" as const, render: (r: ApiDayRow) => num(r.requests) },
  { key: "clients", label: "客户端", align: "right" as const, render: (r: ApiDayRow) => num(r.clients) },
  { key: "errors", label: "错误", align: "right" as const, render: (r: ApiDayRow) => (r.errors ? <span className="text-warn">{num(r.errors)}</span> : "0") },
  { key: "avgMs", label: "平均耗时", align: "right" as const, render: (r: ApiDayRow) => millis(r.avgMs) },
];

function dimColumns(unit: string) {
  return [
    { key: "label", label: unit, render: (r: DimRow) => r.label || "—" },
    { key: "pv", label: "PV", align: "right" as const, render: (r: DimRow) => num(r.pv) },
    { key: "uv", label: "UV", align: "right" as const, render: (r: DimRow) => num(r.uv) },
  ];
}

function apiDimColumns(unit: string) {
  return [
    { key: "label", label: unit, render: (r: ApiDimRow) => r.label || "—" },
    { key: "requests", label: "请求", align: "right" as const, render: (r: ApiDimRow) => num(r.requests) },
    { key: "clients", label: "客户端", align: "right" as const, render: (r: ApiDimRow) => num(r.clients) },
    { key: "errors", label: "错误", align: "right" as const, render: (r: ApiDimRow) => (r.errors ? <span className="text-warn">{num(r.errors)}</span> : "0") },
  ];
}

/** Range pills and the custom date form, shared by both tabs so the chosen window survives a switch. */
function RangeControls({ days, custom, from, to, tab }: { days: number; custom: boolean; from: string; to: string; tab: TabKey }) {
  const tabParam = tab === "api" ? "&tab=api" : "";
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
      {RANGES.map((d) => (
        <Link key={d} to={`/admin/analytics?days=${d}${tabParam}`} className={`rounded-full px-3 py-1 ring-1 ${!custom && d === days ? "bg-ink text-bg ring-ink" : "ring-line text-ink-3 hover:text-ink"}`}>
          {d} 天
        </Link>
      ))}
      <form method="get" className="flex items-center gap-1.5">
        {tab === "api" && <input type="hidden" name="tab" value="api" />}
        <input type="date" name="from" defaultValue={custom ? from : ""} className="h-7 rounded-full border border-line bg-surface px-2.5 text-[12.5px] text-ink" />
        <span className="text-ink-4">至</span>
        <input type="date" name="to" defaultValue={custom ? to : ""} className="h-7 rounded-full border border-line bg-surface px-2.5 text-[12.5px] text-ink" />
        <button type="submit" className="h-7 rounded-full bg-ink px-3 text-[12.5px] font-medium text-bg">应用</button>
      </form>
    </div>
  );
}

function Tabs({ tab }: { tab: TabKey }) {
  return (
    <div className="mb-4 flex items-center gap-1 border-b border-line">
      {TABS.map((t) => (
        <Link
          key={t.key}
          to={t.key === "api" ? "/admin/analytics?tab=api" : "/admin/analytics"}
          className={`-mb-px border-b-2 px-3 py-2 text-[13.5px] ${tab === t.key ? "border-ink font-medium text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export default function AnalyticsAdmin({ loaderData }: Route.ComponentProps) {
  return loaderData.tab === "api"
    ? <ApiStatistics data={loaderData as never} />
    : <WebStatistics data={loaderData as never} />;
}

function WebStatistics({ data }: { data: { days: number; custom: boolean; overview: Overview; channel: DimRow[]; referrer: DimRow[]; device: DimRow[]; city: DimRow[]; article: DimRow[]; path: DimRow[] } }) {
  const { days, custom, overview, channel, referrer, device, city, article, path } = data;
  const today = overview.today;
  const t = overview.totals;

  return (
    <AdminPage
      title="访问统计"
      subtitle={`公开页面访问数据 · 当前区间 ${overview.range.from} 至 ${overview.range.to}。IP 归属地由本地库解析，精到城市；经纬度是城市中心点。`}
      actions={<RangeControls days={days} custom={custom} from={overview.range.from} to={overview.range.to} tab="web" />}
    >
      <Tabs tab="web" />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="今日 PV" value={num(today?.pv ?? 0)} hint="页面浏览量" />
        <Stat label="今日 UV" value={num(today?.uv ?? 0)} hint="独立访客" />
        <Stat label="今日会话" value={num(today?.sessions ?? 0)} hint="30 分钟窗口" />
        <Stat label="跳出率" value={today?.sessions ? `${Math.round((today.bounces / today.sessions) * 100)}%` : "—"} hint="单页会话占比" />
        <Stat label="平均停留" value={seconds(today?.avgDurationMs ?? 0)} hint="每会话时长" />
        <Stat label="实时在线" value={num(overview.realtime.visitors)} tone="ok" hint="近 5 分钟独立访客" />
      </div>

      <Card className="mb-5" title={`访问趋势 · ${overview.range.from} 至 ${overview.range.to}`} right={<span>区间合计 PV {num(t.pv)} · UV {num(t.uv)} · 分享 {num(t.shares)}</span>}>
        <TrendChart rows={overview.timeline} />
      </Card>

      <Card className="mb-5" title="每日明细" pad={false}>
        <DataTable rows={[...overview.timeline].reverse()} columns={dayColumns} rowKey={(r) => r.day} dense />
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="访问渠道" right={<span>深链接落地 {num(overview.deepLanding.deep)} 次 · 无来源直接打开文章，多为 App 或 AI 助手</span>} pad={false}>
          <DataTable rows={channel} columns={dimColumns("渠道")} rowKey={(r) => r.value} dense />
        </Card>
        <Card title="来源明细" pad={false}><DataTable rows={referrer} columns={dimColumns("来源")} rowKey={(r) => r.value} dense /></Card>
        <Card title="设备与客户端" pad={false}><DataTable rows={device} columns={dimColumns("设备")} rowKey={(r) => r.value} dense /></Card>
        <Card title="访客地区" pad={false}><DataTable rows={city} columns={dimColumns("城市")} rowKey={(r) => r.value} dense /></Card>
        <Card title="热门页面" pad={false}><DataTable rows={path} columns={dimColumns("路径")} rowKey={(r) => r.value} dense /></Card>
        <Card title="文章阅读排行" pad={false}><DataTable rows={article} columns={dimColumns("文章")} rowKey={(r) => r.value} dense /></Card>
      </div>
    </AdminPage>
  );
}

function ApiStatistics({ data }: { data: { days: number; custom: boolean; overview: ApiOverview; timeline: ApiDayRow[]; route: ApiDimRow[]; tool: ApiDimRow[]; client: ApiDimRow[]; status: ApiDimRow[]; surface: ApiDimRow[]; country: ApiDimRow[]; city: ApiDimRow[] } }) {
  const { days, custom, overview, timeline, route, tool, client, status, surface, country, city } = data;
  const trend = timeline.map((r) => ({ day: r.day, pv: r.requests, uv: r.clients }));

  return (
    <AdminPage
      title="访问统计"
      subtitle={`接口访问数据 · 当前区间 ${overview.range.from} 至 ${overview.range.to}。统计 /api/v1、/api/v1/agent、/api/mcp 与 RSS 订阅；站内渲染与图片、视频代理不计入。MCP 按工具调用单独计数。`}
      actions={<RangeControls days={days} custom={custom} from={overview.range.from} to={overview.range.to} tab="api" />}
    >
      <Tabs tab="api" />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="接口请求" value={num(overview.requests)} hint="区间内总请求数" />
        <Stat label="独立客户端" value={num(overview.clients)} hint="按客户端与 IP 去重" />
        <Stat label="错误率" value={`${(overview.errorRate * 100).toFixed(1)}%`} hint={`${num(overview.errors)} 个 4xx/5xx`} tone={overview.errorRate >= 0.05 ? "warn" : undefined} />
        <Stat label="P95 耗时" value={millis(overview.p95Ms)} hint={`平均 ${millis(overview.avgMs)}`} />
        <Stat label="MCP 工具调用" value={num(overview.mcpCalls)} hint={`涉及 ${num(overview.mcpTools)} 个工具`} />
        <Stat label="近 5 分钟" value={num(overview.realtime.requests)} tone="ok" hint="实时请求数" />
      </div>

      <Card className="mb-5" title={`请求趋势 · ${overview.range.from} 至 ${overview.range.to}`} right={<span>区间合计 {num(overview.requests)} 次请求 · {num(overview.clients)} 个客户端</span>}>
        <TrendChart rows={trend} pvLabel="请求数" uvLabel="客户端数" ariaLabel="接口请求与客户端趋势" />
      </Card>

      <Card className="mb-5" title="每日明细" pad={false}>
        <DataTable rows={[...timeline].reverse()} columns={apiDayColumns} rowKey={(r) => r.day} dense />
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="接口排行" right={<span>按路由模板归并</span>} pad={false}>
          <DataTable rows={route} columns={apiDimColumns("接口")} rowKey={(r) => r.value} dense />
        </Card>
        <Card title="MCP 工具调用" right={<span>按工具名统计</span>} pad={false}>
          <DataTable rows={tool} columns={apiDimColumns("工具")} rowKey={(r) => r.value} dense />
        </Card>
        <Card title="调用方" pad={false}><DataTable rows={client} columns={apiDimColumns("客户端")} rowKey={(r) => r.value} dense /></Card>
        <Card title="入口类型" pad={false}><DataTable rows={surface} columns={apiDimColumns("入口")} rowKey={(r) => r.value} dense /></Card>
        <Card title="状态码" pad={false}><DataTable rows={status} columns={apiDimColumns("状态")} rowKey={(r) => r.value} dense /></Card>
        <Card title="来源地区" pad={false}><DataTable rows={city} columns={apiDimColumns("城市")} rowKey={(r) => r.value} dense /></Card>
        <Card title="来源国家" pad={false}><DataTable rows={country} columns={apiDimColumns("国家")} rowKey={(r) => r.value} dense /></Card>
      </div>
    </AdminPage>
  );
}

import { useEffect, useState, type ReactNode } from "react";
import {
  ANNUAL_REPORT_REGION_FILTERS,
  ANNUAL_PROJECT_STAGE_LABELS,
  ANNUAL_PROJECT_STAGES,
  MACRO_REGION_META,
  type AnnualBenchmark,
  type AnnualDimensionGroup,
  type AnnualFramework,
  type AnnualItemCard,
  type AnnualItemsResponse,
  type AnnualMonthPoint,
  type AnnualProjectEvent,
  type AnnualRegionFilter,
  type AnnualRegionSummary,
  type AnnualSlug,
  type MacroRegionKey,
} from "@aihot/contracts/annual";
import { ANNUAL_EVENT_REGION_LABEL, type AnnualEventRegionFilterKey } from "@aihot/contracts/event-region";
import { IntentLink } from "../../components/ui/IntentLink";
import { Badge, SelectedBadge } from "../../components/ui/Badge";
import { Kicker } from "../../components/ui/Kicker";
import { PillTabs } from "../../components/ui/Tabs";
import { FilterSearch } from "../../components/ui/FilterSearch";
import { EmptyState } from "../../components/ui/Page";
import { IconArrowRight, IconArrowUpRight, IconChevronDown, IconChevronLeft, IconChevronRight, IconClose } from "../../components/icons";
import { formatCount } from "../../lib/format";

const BAR_BG: Record<MacroRegionKey, string> = {
  mainland: "bg-accent",
  hk: "bg-hot",
  tw_mo: "bg-amber",
  jp_apac: "bg-ok",
  eu_na: "bg-note",
};

const BORDER_TOP_ACCENT: Record<MacroRegionKey, string> = {
  mainland: "border-t-accent",
  hk: "border-t-hot",
  tw_mo: "border-t-amber",
  jp_apac: "border-t-ok",
  eu_na: "border-t-note",
};

const STACK_COLORS = ["bg-accent", "bg-note", "bg-ok", "bg-amber", "bg-hot", "bg-ink-3/50", "bg-ink-4/45"];

const SOFT_TONE: Record<MacroRegionKey, string> = {
  mainland: "bg-accent-soft text-accent",
  hk: "bg-hot-soft text-hot",
  tw_mo: "bg-amber-soft text-amber-ink",
  jp_apac: "bg-ok-soft text-ok",
  eu_na: "bg-bg-sunk text-note border border-line-soft",
};

const REGION_FILTER_SHORT_LABEL: Record<AnnualRegionFilter, string> = {
  all: "全部区域",
  cn: "中国内地及港澳台地区",
  overseas: "海外国家和地区",
  mainland: "中国内地",
  hk: "中国香港",
  tw_mo: "台湾及澳门",
  jp_apac: "日本及其他亚太地区",
  eu_na: "欧美及其他国家和地区",
  hk_tw_mo: "中国港澳台地区",
  europe: "欧洲",
  americas: "美洲",
  other: "其他国家和地区",
};

export function RegionBadge({ region, eventRegion }: { region: MacroRegionKey; eventRegion?: AnnualEventRegionFilterKey }) {
  const meta = MACRO_REGION_META[region];
  return (
    <span className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-ui-caption-sm font-medium leading-none ${SOFT_TONE[region]}`}>
      {eventRegion ? ANNUAL_EVENT_REGION_LABEL[eventRegion] : meta.shortLabel}
    </span>
  );
}

/** Secondary report material stays available without competing with the main conclusion. */
export function AnnualDisclosure({
  label,
  note,
  children,
  className = "",
}: {
  label: string;
  note?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={`disclosure group/annual-disclosure ${className}`}>
      <summary className="flex min-h-12 items-center gap-3 py-2 text-ui-body-sm font-medium text-ink-2 transition-colors hover:text-accent">
        <span className="min-w-0 flex-1">{label}</span>
        {note && <span className="num shrink-0 text-ui-caption font-normal text-ink-4">{note}</span>}
        <IconChevronDown size={16} className="shrink-0 text-ink-4 transition-transform group-open/annual-disclosure:rotate-180" />
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

/** A single-series emphasis chart: the selected or peak month leads, the other months stay neutral. */
export function MonthlyChart({
  monthly,
  selectedMonth,
  onSelectMonth,
}: {
  monthly: AnnualMonthPoint[];
  selectedMonth: number | null;
  onSelectMonth: (month: number | null) => void;
}) {
  const maxVal = Math.max(1, ...monthly.map((m) => m.total));
  const peak = monthly.reduce<AnnualMonthPoint | null>((best, item) => (!best || item.total > best.total ? item : best), null);
  const selected = monthly.find((item) => item.month === selectedMonth) ?? null;

  return (
    <section aria-labelledby="annual-monthly-title" className="border-b border-line py-7">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
        <div>
          <Kicker>月度节奏</Kicker>
          <p id="annual-monthly-title" className="mt-2 text-ui-label leading-relaxed text-ink-3">
            每月公开动态与精选数量，点击月份即可检索全部年度动态
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {peak && peak.total > 0 && (
            <span className="num inline-flex h-8 items-center rounded-full bg-bg-sunk px-3 text-ui-caption text-ink-2">
              峰值：{peak.month} 月 · {formatCount(peak.total)} 条
            </span>
          )}
          {selected && (
            <button
              type="button"
              onClick={() => onSelectMonth(null)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-ui-caption font-medium text-accent transition-colors hover:bg-accent-softer touch:h-11"
            >
              {selected.month} 月 · {formatCount(selected.total)} 条 <IconClose size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-4 text-ui-caption-sm text-ink-4">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-ink-3/25" aria-hidden="true" />全部公开动态</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-accent" aria-hidden="true" />精选重点</span>
      </div>

      <p className="mb-2 text-ui-caption text-ink-4 sm:hidden">左右滑动查看全年</p>
      <div className="scrollbar-thin overflow-x-auto pb-2">
        <div className="relative min-w-[560px]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[28px] h-[112px]">
            <div className="border-t border-dashed border-line-soft" />
            <div className="mt-[55px] border-t border-dashed border-line-soft" />
          </div>
          <div className="relative grid grid-cols-12 items-end gap-2" role="group" aria-label="按月份筛选动态">
            {monthly.map((m) => {
              const isActive = selectedMonth === m.month;
              const isPeak = peak?.month === m.month && m.total > 0;
              const heightPct = m.total > 0 ? Math.max(5, Math.round((m.total / maxVal) * 100)) : 0;
              const selectedPct = m.selected > 0 ? Math.max(3, Math.round((m.selected / maxVal) * 100)) : 0;
              const showValue = isActive || isPeak;

              return (
                <button
                  key={m.month}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`${m.label}，${formatCount(m.total)} 条动态，其中精选 ${formatCount(m.selected)} 条${isActive ? "，已选" : ""}`}
                  title={`${m.label}：全部 ${formatCount(m.total)} 条 / 精选 ${formatCount(m.selected)} 条`}
                  onClick={() => onSelectMonth(isActive ? null : m.month)}
                  className={`group flex min-h-40 flex-col items-center rounded-tile px-1 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    isActive ? "bg-accent-softer" : "hover:bg-bg-sunk/60"
                  }`}
                >
                  <span className={`num flex h-5 items-center text-ui-caption-sm transition-colors ${showValue ? "font-semibold text-ink-2" : "text-transparent group-hover:text-ink-2 group-focus-visible:text-ink-2"}`}>
                    {formatCount(m.total)}
                  </span>
                  <span className="relative flex h-[112px] w-full max-w-7 flex-col justify-end overflow-hidden rounded-t-[4px] bg-bg-sunk/55">
                    {m.total > 0 && (
                      <span
                        className={`w-full rounded-t-[4px] transition-colors ${isActive || isPeak ? "bg-accent/35" : "bg-ink-3/25 group-hover:bg-ink-3/40"}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    )}
                    {m.selected > 0 && (
                      <span
                        className="absolute inset-x-0 bottom-0 rounded-t-[3px] bg-accent transition-opacity group-hover:opacity-90"
                        style={{ height: `${Math.min(heightPct, selectedPct)}%` }}
                      />
                    )}
                  </span>
                  <span className={`num mt-2 text-ui-caption ${isActive ? "font-semibold text-accent" : isPeak ? "font-medium text-ink" : "text-ink-3"}`}>
                    {m.month}月
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <AnnualDisclosure label="查看月度数据" note="12 个月" className="mt-2 border-t border-line-soft">
        <table className="w-full text-ui-label">
          <caption className="sr-only">每月动态数量与精选数量</caption>
          <thead>
            <tr className="border-b border-line text-left text-ui-caption text-ink-4">
              <th scope="col" className="py-2 font-normal">月份</th>
              <th scope="col" className="py-2 text-right font-normal">全部动态</th>
              <th scope="col" className="py-2 text-right font-normal">精选动态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {monthly.map((item) => (
              <tr key={item.month}>
                <th scope="row" className="py-2 text-left font-normal text-ink-2">{item.label}</th>
                <td className="num py-2 text-right text-ink">{formatCount(item.total)}</td>
                <td className="num py-2 text-right text-ink-3">{formatCount(item.selected)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AnnualDisclosure>
    </section>
  );
}

/** Percentage meter list. Every bar uses the same 0–100 scale as its printed value. */
export function DimensionBars({ groups }: { groups: AnnualDimensionGroup[] }) {
  return (
    <div className={`grid border-b border-line ${groups.length > 1 ? "@[760px]:grid-cols-2" : ""}`}>
      {groups.map((group, idx) => {
        const shareSum = group.items.reduce((sum, item) => sum + Math.max(0, item.share), 0);
        return (
          <section
            key={group.groupTitle}
            className={`py-7 ${
              idx === 0 && groups.length > 1
                ? "@[760px]:pr-10 @[1040px]:pr-12"
                : groups.length > 1
                  ? "border-t border-line @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-10 @[1040px]:pl-12"
                  : ""
            }`}
          >
            <Kicker>{group.groupTitle}</Kicker>
            <p className="mt-2 text-ui-label leading-relaxed text-ink-3">{group.groupDesc}</p>
            {shareSum > 0 && (
              <div className="mt-4 flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-bg-sunk p-[1px]" aria-hidden="true">
                {group.items.filter((item) => item.share > 0).map((item, itemIdx) => (
                  <div
                    key={item.key}
                    title={`${item.label}：${item.share}%`}
                    className={`h-full min-w-[4px] first:rounded-l-full last:rounded-r-full ${STACK_COLORS[itemIdx % STACK_COLORS.length]}`}
                    style={{ width: `${(item.share / shareSum) * 100}%` }}
                  />
                ))}
              </div>
            )}
            <div className="mt-5 space-y-3.5">
              {group.items.map((item, itemIdx) => {
                const widthPct = Math.max(0, Math.min(100, item.share));
                const barColor = itemIdx === 0 ? "bg-accent" : itemIdx === 1 ? "bg-note" : "bg-ink-3/45";
                return (
                  <div key={item.key}>
                    <div className="flex items-baseline justify-between gap-3 text-ui-label">
                      <span className="inline-flex min-w-0 items-center gap-2 font-medium text-ink-2">
                        <span className={`size-2 shrink-0 rounded-full ${STACK_COLORS[itemIdx % STACK_COLORS.length]}`} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="num shrink-0 text-ui-caption text-ink-4">
                        {formatCount(item.count)} 条 · <span className="font-semibold text-ink">{item.share}%</span>
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-bg-sunk"
                      role="meter"
                      aria-label={`${item.label}占比`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.share}
                    >
                      {item.share > 0 && (
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.max(2, widthPct)}%` }} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function RegionWatchSection({
  regions,
  onFilterArchive,
}: {
  regions: AnnualRegionSummary[];
  onFilterArchive: (region: AnnualRegionFilter) => void;
}) {
  const [selectedKey, setSelectedKey] = useState<MacroRegionKey>(regions[0]?.key ?? "mainland");
  const activeRegion = regions.find((region) => region.key === selectedKey) ?? regions[0];

  if (!activeRegion) {
    return <div className="border-b border-line py-8 text-ui-body-sm text-ink-4">当前统计周期暂无区域数据</div>;
  }

  return (
    <div className="border-b border-line pb-2 pt-6">
      <PillTabs
        size="sm"
        layoutId="annual-region-watch"
        label="切换观察区域"
        active={activeRegion.key}
        onSelect={(key) => setSelectedKey(key as MacroRegionKey)}
        items={regions.map((region) => ({ key: region.key, label: region.shortLabel }))}
      />

      <div className="mt-6 grid border-t border-line @[880px]:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="flex flex-col justify-between py-6 @[880px]:border-r @[880px]:border-line @[880px]:pr-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`size-2 rounded-full ${BAR_BG[activeRegion.key]}`} aria-hidden="true" />
              <h3 className="text-ui-heading-md font-semibold text-ink">{activeRegion.label}</h3>
              <Badge tone={activeRegion.group === "cn" ? "accent" : "ok"}>
                {activeRegion.key === "mainland" ? "中国内地" : activeRegion.group === "cn" ? "港澳台地区" : "海外国家和地区"}
              </Badge>
            </div>
            <p className="mt-2 text-ui-body-sm leading-[1.75] text-ink-3">{activeRegion.subtitle}</p>
            <p className="num mt-4 border-y border-line-soft py-3 text-ui-label text-ink-3">
              {formatCount(activeRegion.total)} 条 · 占全年 {activeRegion.share}% · 一手 {activeRegion.firstPartyRate}%
            </p>

            <div className="mt-6">
              <div className="mb-3 text-ui-caption font-semibold text-ink-3">内部关注重心</div>
              <div className="space-y-3">
                {activeRegion.topCategories.length > 0 ? (
                  activeRegion.topCategories.map((category) => (
                    <div key={category.label}>
                      <div className="flex items-baseline justify-between text-ui-label">
                        <span className="text-ink-2">{category.label}</span>
                        <span className="num font-semibold text-ink">{category.share}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-bg-sunk">
                        <div
                          className={`h-full rounded-full ${BAR_BG[activeRegion.key]}`}
                          style={{ width: `${Math.max(0, Math.min(100, category.share))}%` }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-ui-caption text-ink-4">暂无结构占比记录</p>
                )}
              </div>
            </div>

            {activeRegion.topTags.length > 0 && (
              <div className="mt-6">
                <div className="mb-2.5 text-ui-caption font-semibold text-ink-3">高频业务关键词</div>
                <div className="flex flex-wrap gap-1.5">
                  {activeRegion.topTags.map((tag) => (
                    <span key={tag.tag} className="rounded-full bg-bg-sunk px-2.5 py-1 text-ui-caption text-ink-2">
                      {tag.tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onFilterArchive(activeRegion.key)}
            className="mt-6 inline-flex min-h-11 w-fit items-center gap-1 text-ui-label font-medium text-accent transition-colors hover:text-accent-ink"
          >
            检索该区域全部案例 <IconArrowUpRight size={14} />
          </button>
        </div>

        <div className="border-t border-line py-6 @[880px]:border-t-0 @[880px]:pl-10">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Kicker>代表动态</Kicker>
            <span className="num text-ui-caption text-ink-4">{activeRegion.sampleItems.length} 条</span>
          </div>
          {activeRegion.sampleItems.length === 0 ? (
            <EmptyState title="当前区域暂无代表动态">可切换其他区域，或在下方检索全部年度样本</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {activeRegion.sampleItems.map((item) => (
                <li key={item.id}>
                  <IntentLink to={`/items/${item.id}`} className="group block py-4 first:pt-3 last:pb-1">
                    <div className="flex flex-wrap items-center gap-2 text-ui-caption text-ink-4">
                      {item.selected && <SelectedBadge />}
                      <span className="truncate text-ink-3">{item.sourceName}</span>
                      <span className="num ml-auto shrink-0">{item.publishedAt.slice(0, 10)}</span>
                    </div>
                    <h4 className="mt-2 text-ui-body-lg font-semibold leading-[1.5] text-ink transition-colors group-hover:text-accent">
                      {item.title}
                    </h4>
                    {item.summary && <p className="mt-1.5 line-clamp-2 text-ui-body-sm leading-[1.75] text-ink-2">{item.summary}</p>}
                  </IntentLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function annualEventPath(event: AnnualProjectEvent): string {
  return event.storyId ? `/story/${event.storyId}` : `/items/${event.representativeItem.id}`;
}

export function OperatingFrameworkView({ framework, events = [] }: { framework: AnnualFramework; events?: AnnualProjectEvent[] }) {
  const eventMap = new Map(events.map((event) => [event.id, event]));
  const capRows: Array<AnnualFramework["capabilities"]> = [];
  for (let i = 0; i < framework.capabilities.length; i += 2) capRows.push(framework.capabilities.slice(i, i + 2));

  return (
    <div>
      <div className="py-5">
        <h3 className="text-ui-body-lg font-semibold text-ink">{framework.sectionTitle}</h3>
        <p className="mt-2 max-w-[48em] text-ui-body-sm leading-[1.8] text-ink-3">{framework.sectionDesc}</p>
      </div>
      <div className="rounded-card border border-line-soft bg-surface-2/60 p-4 @[640px]:p-5">
        <Kicker>{framework.pillarsTitle}</Kicker>
        <div className="mt-4 grid gap-x-6 gap-y-5 @[640px]:grid-cols-2 @[1040px]:grid-cols-4">
          {framework.pillars.map((pillar) => (
            <article key={pillar.kicker} className="border-t border-line pt-3">
              <div className="flex items-baseline gap-2">
                <span className="num text-ui-label font-semibold text-accent">{pillar.kicker}</span>
                <h4 className="text-ui-body-sm font-semibold text-ink">{pillar.title}</h4>
              </div>
              <p className="mt-1.5 text-ui-caption leading-[1.7] text-ink-3">{pillar.desc}</p>
            </article>
          ))}
        </div>
      </div>
      <div className="pt-5">
        <Kicker>{framework.capabilitiesTitle}</Kicker>
      </div>
      <div className="mt-2">
        {capRows.map((row, rowIndex) => (
          <div key={rowIndex} className="grid border-b border-line @[760px]:grid-cols-2">
            {row.map((cap, index) => (
              <article
                key={cap.num}
                className={`py-5 ${
                  index === 0
                    ? "@[760px]:pr-10 @[1040px]:pr-12"
                    : "border-t border-line @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-10 @[1040px]:pl-12"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="num text-ui-heading font-semibold leading-none text-accent">{cap.num}</span>
                  <Badge tone="neutral">{cap.tag}</Badge>
                </div>
                <h3 className="mt-2.5 text-ui-body-lg font-semibold leading-snug text-ink">{cap.title}</h3>
                <p className="mt-1.5 text-ui-body-sm leading-[1.75] text-ink-2">{cap.desc}</p>
                {cap.eventId && eventMap.has(cap.eventId) && (
                  <IntentLink viewTransition to={annualEventPath(eventMap.get(cap.eventId)!)} className="group mt-3 inline-flex max-w-full items-start gap-1 text-ui-caption font-medium text-ink-3 transition-colors hover:text-accent">
                    <span className="line-clamp-2">关联事件：{eventMap.get(cap.eventId)!.title}</span>
                    <IconArrowUpRight size={12} className="mt-0.5 shrink-0" />
                  </IntentLink>
                )}
              </article>
            ))}
          </div>
        ))}
      </div>

      <AnnualDisclosure
        label="方法拆解与基本原则"
        note={`${framework.dualPanels.leftItems.length + framework.dualPanels.rightItems.length} 条要点`}
        className="border-b border-line"
      >
        <div className="grid @[760px]:grid-cols-2">
          <div className="py-4 @[760px]:pr-10">
            <Kicker>{framework.dualPanels.leftTitle}</Kicker>
            <ul className="mt-4 space-y-2.5 text-ui-body-sm leading-[1.75] text-ink-2">
              {framework.dualPanels.leftItems.map((line, index) => (
                <li key={index} className="flex gap-2.5"><span className="mt-[10px] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" /><span>{line}</span></li>
              ))}
            </ul>
          </div>
          <div className="border-t border-line py-4 @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-10">
            <Kicker>{framework.dualPanels.rightTitle}</Kicker>
            <ul className="mt-4 space-y-2.5 text-ui-body-sm leading-[1.75] text-ink-2">
              {framework.dualPanels.rightItems.map((line, index) => (
                <li key={index} className="flex gap-2.5"><span className="mt-[10px] size-1.5 shrink-0 rounded-full bg-ok" aria-hidden="true" /><span>{line}</span></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-4 well rounded-panel px-5 py-4">
          <div className="text-ui-body font-semibold text-ink">{framework.dualPanels.principleTitle}</div>
          <p className="mt-1.5 text-ui-body-sm leading-[1.8] text-ink-2">{framework.dualPanels.principleBody}</p>
        </div>
      </AnnualDisclosure>

      <div className="mt-6 rounded-card border border-line bg-surface p-5 shadow-[var(--shadow-card)] @[880px]:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Kicker>{framework.flowTitle}</Kicker>
          {framework.flowSteps.some((step) => step.core) && (
            <span className="inline-flex items-center gap-1.5 text-ui-caption-sm text-ink-4">
              <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
              蓝色节点为全年观察重心
            </span>
          )}
        </div>

        <ol className="relative mt-5 space-y-4 border-l-2 border-line pl-6 @[880px]:hidden">
          {framework.flowSteps.map((step, index) => (
            <li key={step.label} className="relative">
              <span
                className={`num absolute -left-[37px] top-0 flex size-7 items-center justify-center rounded-full text-ui-caption-sm font-semibold ${
                  step.core
                    ? "bg-accent text-accent-contrast ring-4 ring-accent-soft"
                    : "border-2 border-line-strong bg-surface text-ink-2"
                }`}
              >
                {index + 1}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-ui-body-sm font-semibold ${step.core ? "text-accent" : "text-ink"}`}>{step.label}</span>
                {step.core && <Badge tone="accent">核心环节</Badge>}
              </div>
              <p className="mt-0.5 text-ui-caption leading-relaxed text-ink-3">{step.sub}</p>
            </li>
          ))}
        </ol>

        <div className="relative mt-6 hidden @[880px]:block">
          <div aria-hidden="true" className="pointer-events-none absolute left-8 right-8 top-[18px] h-[2px] bg-line-strong" />
          <ol className={`relative grid gap-3 ${framework.flowSteps.length === 5 ? "@[880px]:grid-cols-5" : "@[880px]:grid-cols-6"}`}>
            {framework.flowSteps.map((step, index) => (
              <li key={step.label} className="relative flex min-w-0 flex-col items-center px-1 text-center">
                {index > 0 && (
                  <IconArrowRight
                    size={12}
                    aria-hidden="true"
                    className="absolute -left-2 top-[12px] bg-surface text-ink-4"
                  />
                )}
                <span
                  className={`num relative z-10 flex items-center justify-center rounded-full font-semibold ${
                    step.core
                      ? "size-9 bg-accent text-accent-contrast ring-4 ring-accent-soft"
                      : "size-9 border-2 border-line-strong bg-surface text-ink-2"
                  }`}
                >
                  {index + 1}
                </span>
                <div className={`mt-3 text-ui-label font-semibold leading-snug ${step.core ? "text-accent" : "text-ink"}`}>{step.label}</div>
                <div className="mt-1 text-ui-caption-sm leading-relaxed text-ink-3">{step.sub}</div>
                {step.core && <Badge tone="accent" className="mt-2">核心环节</Badge>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export function BenchmarkView({ benchmark, events = [] }: { benchmark: AnnualBenchmark; events?: AnnualProjectEvent[] }) {
  const eventMap = new Map(events.map((event) => [event.id, event]));
  return (
    <div>
      <div className="py-5">
        <h3 className="text-ui-body-lg font-semibold text-ink">{benchmark.sectionTitle}</h3>
        <p className="mt-2 max-w-[48em] text-ui-body-sm leading-[1.8] text-ink-3">{benchmark.sectionDesc}</p>
      </div>
      <div className="grid gap-4 @[880px]:grid-cols-3">
        {benchmark.cards.map((card) => {
          const primaryRegion = card.regionKeys[0] ?? "mainland";
          return (
            <article
              key={card.title}
              className={`flex flex-col rounded-card border border-line border-t-2 bg-surface p-5 shadow-[var(--shadow-card)] ${BORDER_TOP_ACCENT[primaryRegion]}`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {card.regionKeys.map((region) => <RegionBadge key={region} region={region} />)}
              </div>
              <h3 className="mt-3 text-ui-body-lg font-semibold text-ink">{card.title}</h3>
              <div className="mt-4 rounded-tile bg-bg-sunk/55 px-3 py-2.5">
                <div className="text-ui-caption-sm text-ink-4">{card.metricLabel}</div>
                <div className="mt-0.5 text-ui-heading font-semibold leading-snug text-ink">{card.metricValue}</div>
              </div>
              <p className="mt-3 text-ui-body-sm leading-[1.75] text-ink-2">{card.summary}</p>
              {card.eventId && eventMap.has(card.eventId) ? (
                <IntentLink viewTransition to={annualEventPath(eventMap.get(card.eventId)!)} className="group mt-auto inline-flex items-start gap-1.5 pt-4 text-ui-caption font-medium text-accent transition-colors hover:text-accent-ink">
                  <span className="line-clamp-2">关联事件：{eventMap.get(card.eventId)!.title}</span>
                  <IconArrowUpRight size={13} className="mt-0.5 shrink-0" />
                </IntentLink>
              ) : card.sampleItem && (
                <IntentLink viewTransition to={`/items/${card.sampleItem.id}`} className="group mt-auto inline-flex items-start gap-1.5 pt-4 text-ui-caption font-medium text-accent transition-colors hover:text-accent-ink">
                  <span className="line-clamp-2">代表案例：{card.sampleItem.title}</span>
                  <IconArrowUpRight size={13} className="mt-0.5 shrink-0" />
                </IntentLink>
              )}
            </article>
          );
        })}
      </div>

      <AnnualDisclosure label="事件事实与对照边界" note={`${benchmark.learnItems.length + benchmark.boundaryItems.length} 条`} className="border-b border-line">
        <div className="grid @[760px]:grid-cols-2">
          <div className="py-4 @[760px]:pr-10">
            <Kicker>{benchmark.learnTitle}</Kicker>
            <ul className="mt-4 space-y-2.5 text-ui-body-sm leading-[1.75] text-ink-2">
              {benchmark.learnItems.map((line, index) => (
                <li key={index} className="flex gap-2.5"><span className="mt-[10px] size-1.5 shrink-0 rounded-full bg-ok" aria-hidden="true" /><span>{line}</span></li>
              ))}
            </ul>
          </div>
          <div className="border-t border-line py-4 @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-10">
            <Kicker>{benchmark.boundaryTitle}</Kicker>
            <ul className="mt-4 space-y-2.5 text-ui-body-sm leading-[1.75] text-ink-2">
              {benchmark.boundaryItems.map((line, index) => (
                <li key={index} className="flex gap-2.5"><span className="mt-[10px] size-1.5 shrink-0 rounded-full bg-amber" aria-hidden="true" /><span>{line}</span></li>
              ))}
            </ul>
          </div>
        </div>
      </AnnualDisclosure>
    </div>
  );
}

export function EvidenceAndFooterView({
  thirdPartyStatement,
  boundaries,
}: {
  thirdPartyStatement: string;
  boundaries: string[];
}) {
  const levels = [
    { grade: "A", badge: "一手事实材料", tone: "ok" as const, title: "主体原发与公开文件", desc: "城轨主体公告、成交与签约文件、合同披露、上市主体财报及原始媒体资料。企业自述效果仍按自述口径阅读。" },
    { grade: "B", badge: "可信转述", tone: "accent" as const, title: "专业媒体与行业资料", desc: "轨道交通专业媒体、财经媒体与商业传媒报道，保留发布日期、原发链接和对应事件，不替代一手文件。" },
    { grade: "C", badge: "研究归纳", tone: "amber" as const, title: "年度信号与路径对照", desc: "由多个事件归纳的行业观察和框架分析，与事实材料分层呈现，不构成确定性因果或业绩结论。" },
  ];
  const stageDescriptions: Record<(typeof ANNUAL_PROJECT_STAGES)[number], string> = {
    intent: "意向、预招商、规划或批复",
    tender: "招标、招商、采购或资格预审",
    candidate: "候选人、拟成交或评标公示",
    award: "中标、成交或结果公告",
    contract: "合同签署或续签",
    launch: "上线、投放、开业或通车",
    acceptance: "验收、效果反馈或评估",
    suspended: "中止、流标、撤销或终止",
    unknown: "未归入上述阶段的公开动态",
  };

  const verificationSteps = [
    { num: "01", title: "公开信源收录", desc: "汇总海内外城轨官网、招采公告、上市财报与专业媒体公开报道" },
    { num: "02", title: "同事件去重归并", desc: "同一事件的多篇报道合并为一条事件链，不重复计热度" },
    { num: "03", title: "阶段标注与原文留痕", desc: "区分招标、签约、开业、开通等节点，每条事实均可回查原文" },
  ];

  return (
    <div>
      <section aria-label="这份年报如何整理与核验" className="mt-5 rounded-card border border-line-soft bg-surface-2/65 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Kicker>这份年报如何整理与核验</Kicker>
          <span className="text-ui-caption-sm text-ink-4">公开可查 · 客观中立</span>
        </div>
        <ol className="mt-4 grid gap-4 @[760px]:grid-cols-3 @[760px]:gap-5">
          {verificationSteps.map((step, index) => (
            <li key={step.num} className="relative flex items-start gap-3">
              {index < verificationSteps.length - 1 && (
                <IconArrowRight
                  size={14}
                  aria-hidden="true"
                  className="absolute -right-4 top-2 hidden text-ink-4 @[760px]:block"
                />
              )}
              <span className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-ui-caption-sm font-bold text-accent">
                {step.num}
              </span>
              <div className="min-w-0">
                <h3 className="text-ui-body-sm font-semibold text-ink">{step.title}</h3>
                <p className="mt-1 text-ui-caption leading-[1.65] text-ink-3">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-2 grid border-b border-line @[880px]:grid-cols-3">
        {levels.map((level, index) => (
          <div
            key={level.grade}
            className={`py-6 ${
              index === 0
                ? "@[880px]:pr-8"
                : index === 1
                  ? "border-t border-line @[880px]:border-l @[880px]:border-t-0 @[880px]:px-8"
                  : "border-t border-line @[880px]:border-l @[880px]:border-t-0 @[880px]:pl-8"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="num text-ui-title-3 font-semibold leading-none text-ink">{level.grade}</span>
              <Badge tone={level.tone}>{level.badge}</Badge>
            </div>
            <h3 className="mt-3 text-ui-body-lg font-semibold text-ink">{level.title}</h3>
            <p className="mt-1.5 text-ui-body-sm leading-[1.75] text-ink-2">{level.desc}</p>
          </div>
        ))}
      </div>

      <AnnualDisclosure label="查看 9 类事件阶段定义" note="招标 / 签约 / 开通等" className="border-b border-line">
        <p className="max-w-[52em] border-t border-line-soft pt-3 text-ui-caption leading-[1.75] text-ink-4">同一事件可以有多个报道阶段；每个阶段保留独立证据，不自动递推为事件当前状态。常规招标、比选与工程硬件采购不计入样本。</p>
        <div className="mt-4 grid gap-3 @[640px]:grid-cols-2 @[1040px]:grid-cols-3">
          {ANNUAL_PROJECT_STAGES.map((stage) => (
            <div key={stage} className="border-t border-line-soft pt-3">
              <h3 className="text-ui-label font-medium text-ink-2">{ANNUAL_PROJECT_STAGE_LABELS[stage]}</h3>
              <p className="mt-1 text-ui-caption leading-relaxed text-ink-4">{stageDescriptions[stage]}</p>
            </div>
          ))}
        </div>
      </AnnualDisclosure>

      <div className="grid border-b border-line @[760px]:grid-cols-2">
        <div className="py-6 @[760px]:pr-10 @[1040px]:pr-12">
          <Kicker>统计口径与阶段隔离</Kicker>
          <ul className="mt-4 space-y-2.5 text-ui-body-sm leading-[1.75] text-ink-2">
            {boundaries.map((boundary, index) => (
              <li key={index} className="flex gap-2.5"><span className="mt-[10px] size-1.5 shrink-0 rounded-full bg-amber" aria-hidden="true" /><span>{boundary}</span></li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col justify-between border-t border-line py-6 @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-10 @[1040px]:pl-12">
          <div>
            <Kicker>客观第三方声明</Kicker>
            <p className="mt-4 text-ui-body-sm leading-[1.8] text-ink-2">{thirdPartyStatement}</p>
          </div>
          <p className="mt-4 text-ui-caption leading-relaxed text-ink-4">所有动态均链接至站内详情页与原始出处，正式引用前请核对原始信源及最新事件进展</p>
        </div>
      </div>
    </div>
  );
}

/** Searchable evidence list. Page resets are derived from the filter key, so a filter change sends one request. */
export function AnnualArchiveScanner({
  year,
  slug,
  region,
  month,
  onRegionChange,
  onMonthChange,
}: {
  year: number;
  slug: AnnualSlug;
  region: AnnualRegionFilter;
  month: number | null;
  onRegionChange: (region: AnnualRegionFilter) => void;
  onMonthChange: (month: number | null) => void;
}) {
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [pageState, setPageState] = useState({ key: "", page: 1 });
  const [data, setData] = useState<AnnualItemsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(queryInput.trim()), 280);
    return () => clearTimeout(timer);
  }, [queryInput]);

  const filterKey = `${year}|${slug}|${region}|${month ?? "all"}|${selectedOnly ? "selected" : "all"}|${debouncedQuery}`;
  const page = pageState.key === filterKey ? pageState.page : 1;
  const goToPage = (next: number) => setPageState({ key: filterKey, page: next });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (region !== "all") params.set("region", region);
    if (month !== null) params.set("month", String(month));
    if (selectedOnly) params.set("selected", "1");
    if (debouncedQuery) params.set("q", debouncedQuery);
    params.set("page", String(page));

    fetch(`/api/site/annual/${year}/${slug}/items?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return (await response.json()) as AnnualItemsResponse;
      })
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "加载失败");
        setLoading(false);
      });
    return () => controller.abort();
  }, [year, slug, region, month, selectedOnly, debouncedQuery, page, reloadKey]);

  const hasFilters = region !== "all" || month !== null || selectedOnly || !!queryInput;
  const resetFilters = () => {
    onRegionChange("all");
    onMonthChange(null);
    setSelectedOnly(false);
    setQueryInput("");
    setDebouncedQuery("");
  };
  const selectClass = "h-11 min-w-0 rounded-control border border-line bg-surface px-3 text-ui-body-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <div>
      <div className="border-b border-line pb-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span aria-live="polite" className="num text-ui-label text-ink-3">{data ? `共 ${formatCount(data.total)} 条结果` : "正在读取年度明细"}</span>
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="inline-flex min-h-11 items-center gap-1 text-ui-caption font-medium text-accent transition-colors hover:text-accent-ink">
              <IconClose size={13} /> 清除筛选
            </button>
          )}
        </div>
        <div className="grid gap-3 @[640px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] @[1040px]:grid-cols-[minmax(220px,1fr)_180px_150px_auto]">
          <FilterSearch
            type="search"
            value={queryInput}
            onChange={setQueryInput}
            aria-label="搜索年度动态"
            placeholder="搜索标题、摘要或来源"
            className="min-w-0 @[640px]:col-span-3 @[1040px]:col-span-1"
            inputClassName="lg:h-11 lg:text-ui-body-sm"
          />
          <select value={region} onChange={(event) => onRegionChange(event.target.value as AnnualRegionFilter)} aria-label="筛选区域" className={selectClass}>
            {ANNUAL_REPORT_REGION_FILTERS.map((key) => <option key={key} value={key}>{REGION_FILTER_SHORT_LABEL[key]}</option>)}
          </select>
          <select value={month ?? "all"} onChange={(event) => onMonthChange(event.target.value === "all" ? null : Number(event.target.value))} aria-label="筛选月份" className={selectClass}>
            <option value="all">全年 12 个月</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{year} 年 {value} 月</option>)}
          </select>
          <button
            type="button"
            aria-pressed={selectedOnly}
            onClick={() => setSelectedOnly((value) => !value)}
            className={`h-11 rounded-control border px-4 text-ui-body-sm font-medium transition-colors ${selectedOnly ? "border-amber/40 bg-amber-soft text-amber-ink" : "border-line bg-surface text-ink-3 hover:border-line-strong hover:text-ink"}`}
          >
            仅看精选
          </button>
        </div>
      </div>

      <div aria-busy={loading}>
        {error ? (
          <EmptyState
            title="年度明细暂时无法读取"
            action={<button type="button" onClick={() => setReloadKey((value) => value + 1)} className="h-11 rounded-control border border-line px-4 text-ui-label font-medium text-ink-2 transition-colors hover:bg-bg-sunk">重新加载</button>}
          >
            {error}
          </EmptyState>
        ) : loading && !data ? (
          <div className="divide-y divide-line" aria-label="正在加载年度明细">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="py-4">
                <div className="skeleton h-3 w-40" />
                <div className="skeleton mt-3 h-4 w-3/4" />
              </div>
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <EmptyState title="当前条件下没有匹配的动态" action={<button type="button" onClick={resetFilters} className="h-11 rounded-control border border-line px-4 text-ui-label font-medium text-ink-2 transition-colors hover:bg-bg-sunk">清除筛选</button>}>
            可尝试更换区域、月份或关键词
          </EmptyState>
        ) : (
          <ul className={`divide-y divide-line transition-opacity ${loading ? "opacity-50" : ""}`}>
            {(data?.items ?? []).map((item: AnnualItemCard) => (
              <li key={item.id}>
                <IntentLink to={`/items/${item.id}`} className="group block py-3">
                  <div className="flex flex-wrap items-center gap-2 text-ui-caption text-ink-4">
                    <RegionBadge region={item.macroRegion} eventRegion={item.eventRegion} />
                    {item.selected && <SelectedBadge />}
                    <span className="truncate text-ink-3">{item.sourceName}</span>
                    <span className="num ml-auto shrink-0">{item.publishedAt.slice(0, 10)}</span>
                  </div>
                  <div className="mt-1.5 flex items-start justify-between gap-4">
                    <h4 className="text-ui-body-sm font-semibold leading-[1.55] text-ink transition-colors group-hover:text-accent @[640px]:text-ui-body">{item.title}</h4>
                    <IconArrowRight size={15} className="mt-1 hidden shrink-0 text-ink-4 transition-colors group-hover:text-accent sm:inline" />
                  </div>
                  {debouncedQuery && item.summary && <p className="mt-1 line-clamp-2 text-ui-body-sm leading-[1.7] text-ink-2">{item.summary}</p>}
                </IntentLink>
              </li>
            ))}
          </ul>
        )}
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-line py-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => goToPage(Math.max(1, page - 1))}
            className="inline-flex h-11 items-center gap-1 rounded-control border border-line bg-surface px-3 text-ui-label text-ink-2 transition-colors hover:bg-bg-sunk disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconChevronLeft size={15} /> 上一页
          </button>
          <span className="num text-ui-caption text-ink-3">第 <span className="font-semibold text-ink">{data.page}</span> / {data.totalPages} 页</span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => goToPage(Math.min(data.totalPages, page + 1))}
            className="inline-flex h-11 items-center gap-1 rounded-control border border-line bg-surface px-3 text-ui-label text-ink-2 transition-colors hover:bg-bg-sunk disabled:cursor-not-allowed disabled:opacity-40"
          >
            下一页 <IconChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

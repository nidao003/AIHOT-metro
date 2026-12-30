import { useMemo, useState } from "react";
import {
  ANNUAL_PROJECT_STAGE_LABELS,
  MACRO_REGION_META,
  type AnnualCaseImage,
  type AnnualItemCard,
  type AnnualProjectEvent,
  type AnnualResearchGroup,
  type AnnualResearchReport,
} from "@aihot/contracts/annual";
import { ANNUAL_EVENT_REGION_LABEL } from "@aihot/contracts/event-region";
import { Badge } from "../../components/ui/Badge";
import { Select } from "../../components/ui/Controls";
import { IntentLink } from "../../components/ui/IntentLink";
import { Kicker } from "../../components/ui/Kicker";
import { IconArrowUpRight, IconChevronDown } from "../../components/icons";
import { foldTo } from "../../lib/disclosure";
import { scrollToAnchor } from "../../lib/motion";
import { AnnualDisclosure } from "./AnnualVisuals";

const DIST_PALETTE = [
  "bg-accent",
  "bg-ok",
  "bg-amber",
  "bg-note",
  "bg-hot",
  "bg-ink-3/55",
  "bg-ink-4/45",
];

function openResearchTable() {
  const container = document.getElementById("annual-research-table");
  const panel = container?.querySelector("details");
  if (panel) foldTo(panel, true);
  requestAnimationFrame(() => scrollToAnchor("annual-research-table"));
}

function eventPath(event: AnnualProjectEvent) {
  return event.storyId ? `/story/${event.storyId}` : `/items/${event.representativeItem.id}`;
}

function imageItem(event: AnnualProjectEvent): AnnualItemCard | null {
  return [event.representativeItem, ...event.timeline.map((entry) => entry.item)].find((item) => item.image) ?? null;
}

function CaseFigure({ item }: { item: AnnualItemCard }) {
  const [failed, setFailed] = useState(false);
  const image: AnnualCaseImage | undefined = item.image;
  if (!image || failed) return null;
  return (
    <figure className="border-b border-line bg-bg-sunk">
      <IntentLink viewTransition to={`/items/${item.id}`} className="group block" aria-label={`查看供图文章：${item.title}`}>
        <span className="block aspect-[16/9] overflow-hidden">
          <img
            src={image.src}
            srcSet={image.srcSet ?? undefined}
            sizes="(max-width: 760px) 100vw, (max-width: 1200px) 33vw, 360px"
            width={image.width ?? undefined}
            height={image.height ?? undefined}
            alt={image.alt}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
          />
        </span>
      </IntentLink>
      <figcaption className="flex items-center justify-between gap-3 px-4 py-2 text-ui-caption-sm text-ink-3">
        <IntentLink viewTransition to={`/items/${item.id}`} className="truncate transition-colors hover:text-accent">原文配图 · {item.sourceName}</IntentLink>
        <span className="num shrink-0">{item.publishedAt.slice(0, 10)}</span>
      </figcaption>
    </figure>
  );
}

function ResearchCaseCard({ event, group }: { event: AnnualProjectEvent; group: AnnualResearchGroup }) {
  const picturedItem = imageItem(event);
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-tile border border-line bg-surface">
      {picturedItem && <CaseFigure item={picturedItem} />}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption-sm text-ink-3">
          <span className="text-ink-3">{group.label}</span>
          <span>{event.city ?? (event.eventRegion ? ANNUAL_EVENT_REGION_LABEL[event.eventRegion] : MACRO_REGION_META[event.macroRegion].shortLabel)}</span>
          <span className="num ml-auto shrink-0">{event.firstReportedAt.slice(0, 10)}</span>
        </div>
        <IntentLink viewTransition to={eventPath(event)} className="group mt-2 block">
          <h4 className="text-ui-body font-semibold leading-[1.55] text-ink transition-colors group-hover:text-accent [text-wrap:pretty]">{event.title}</h4>
        </IntentLink>
        <p className="mt-2 line-clamp-3 text-ui-caption leading-[1.75] text-ink-3">{event.fact}</p>
        <div className="mt-auto pt-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="已报道阶段">
            {event.reportedStages.slice(0, 3).map((stage) => (
              <span key={stage} className="rounded-full bg-bg-sunk px-2 py-1 text-ui-caption-sm text-ink-3">{ANNUAL_PROJECT_STAGE_LABELS[stage]}</span>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-soft pt-3 text-ui-caption-sm text-ink-3">
            <span>{event.evidenceGrade === "A" ? "含一手材料" : "可信转述"}</span>
            <a href={event.representativeItem.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-note transition-colors hover:text-accent">
              原始出处 <IconArrowUpRight size={11} />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

function ResearchDistribution({ research }: { research: AnnualResearchReport }) {
  const total = research.groups.reduce((sum, group) => sum + group.eventIds.length, 0);
  const ranked = [...research.groups]
    .sort((a, b) => b.eventIds.length - a.eventIds.length)
    .map((group, index) => {
      const count = group.eventIds.length;
      const share = total ? Math.round((count / total) * 1000) / 10 : 0;
      return { group, count, share, color: DIST_PALETTE[index % DIST_PALETTE.length]! };
    });

  return (
    <figure className="rounded-card border border-line bg-surface p-5 shadow-[var(--shadow-card)] @[640px]:p-6" aria-labelledby="annual-research-distribution">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Kicker>案例主分类分布</Kicker>
          <p id="annual-research-distribution" className="mt-2 max-w-[54em] text-ui-body-sm leading-[1.75] text-ink-3">{research.scope}</p>
        </div>
        <button
          type="button"
          onClick={openResearchTable}
          className="inline-flex min-h-9 shrink-0 items-center rounded-control bg-accent-soft px-3 text-ui-caption font-medium text-accent transition-colors hover:bg-accent-softer"
        >
          查看数据表
        </button>
      </div>

      {total > 0 && (
        <div
          className="mt-5 flex h-3.5 w-full gap-[2px] overflow-hidden rounded-full bg-bg-sunk p-[2px]"
          role="group"
          aria-label="主分类占比构成条"
        >
          {ranked.filter((entry) => entry.count > 0).map(({ group, count, share, color }) => (
            <button
              key={group.key}
              type="button"
              onClick={() => scrollToAnchor(`research-group-${group.key}`)}
              title={`${group.label}：${count} 个（${share}%）`}
              aria-label={`跳至${group.label}：${count} 个，占 ${share}%`}
              className={`h-full min-w-[6px] transition-opacity first:rounded-l-full last:rounded-r-full hover:opacity-80 ${color}`}
              style={{ width: `${share}%` }}
            />
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-3 @[760px]:grid-cols-2">
        {ranked.map(({ group, count, share, color }) => (
          <button
            key={group.key}
            type="button"
            onClick={() => scrollToAnchor(`research-group-${group.key}`)}
            title={`${group.label}：${count} 个精选事件，占研究样本 ${share}%`}
            className="group rounded-tile border border-line-soft bg-surface-2/60 p-3 text-left transition-colors hover:border-line-strong hover:bg-bg-sunk/45"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 shrink-0 rounded-full ${color}`} aria-hidden="true" />
                  <span className="truncate text-ui-label font-semibold text-ink transition-colors group-hover:text-accent">{group.label}</span>
                </div>
                <p className="mt-1 line-clamp-1 pl-4 text-ui-caption-sm text-ink-4">{group.definition}</p>
              </div>
              <div className="num shrink-0 text-right">
                <div className="text-ui-label font-semibold text-ink">{share}%</div>
                <div className="text-ui-caption-sm text-ink-4">{count} 个</div>
              </div>
            </div>
            <div
              className="mt-2.5 h-2 overflow-hidden rounded-full bg-bg-sunk"
              role="meter"
              aria-label={`${group.label}：${count} 个案例，占研究样本 ${share}%`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={share}
            >
              {count > 0 && (
                <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(3, share)}%` }} />
              )}
            </div>
          </button>
        ))}
      </div>
      <figcaption className="mt-4 border-t border-line-soft pt-3 text-ui-caption leading-[1.7] text-ink-4">{research.sampleLabel} 点击任意分类条可定位至下方对应案例。</figcaption>
    </figure>
  );
}

function ResearchGroups({ research, events }: { research: AnnualResearchReport; events: AnnualProjectEvent[] }) {
  const eventMap = useMemo(() => new Map(events.map((event) => [event.id, event])), [events]);
  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Kicker>分块案例与证据</Kicker>
          <h3 className="mt-2 text-ui-title-2 font-semibold text-ink">按业务事实读案例，不按报道声量排热度</h3>
        </div>
        <span className="text-ui-caption text-ink-3">每类优先展示有原文配图的近期案例</span>
      </div>
      <div className="mt-5 space-y-8">
        {research.groups.map((group) => {
          const cases = group.eventIds.flatMap((id) => eventMap.get(id) ?? []).sort((a, b) => {
            const imageOrder = Number(Boolean(imageItem(b))) - Number(Boolean(imageItem(a)));
            return imageOrder || b.lastReportedAt.localeCompare(a.lastReportedAt);
          });
          return (
            <section key={group.key} id={`research-group-${group.key}`} aria-labelledby={`research-group-${group.key}-title`} className="scroll-mt-[calc(var(--bar-h)+64px)] border-t border-line pt-5">
              <div className="grid gap-2 @[880px]:grid-cols-[minmax(220px,0.65fr)_minmax(0,1.35fr)] @[880px]:gap-8">
                <div className="flex items-start gap-3">
                  <Badge tone="neutral">{group.eventIds.length} 个案例</Badge>
                  <h4 id={`research-group-${group.key}-title`} className="text-ui-body-lg font-semibold leading-[1.45] text-ink">{group.label}</h4>
                </div>
                <p className="max-w-[52em] text-ui-body-sm leading-[1.75] text-ink-3">{group.definition}</p>
              </div>
              <div className="mt-4 grid gap-4 @[640px]:grid-cols-2 @[1040px]:grid-cols-3">
                {cases.slice(0, 3).map((event) => <ResearchCaseCard key={event.id} event={event} group={group} />)}
              </div>
              {cases.length > 3 && <p className="mt-3 text-ui-caption text-ink-3">本类共 {cases.length} 个精选事件，当前展示 3 个；其余可在下方数据表与案例索引中回查。</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function ResearchTimeline({ research, events }: { research: AnnualResearchReport; events: AnnualProjectEvent[] }) {
  const eventMap = useMemo(() => new Map(events.map((event) => [event.id, event])), [events]);
  const groupForEvent = useMemo(() => new Map(research.groups.flatMap((group) => group.eventIds.map((id) => [id, group.label] as const))), [research.groups]);
  const maxMonthCount = Math.max(1, ...research.months.map((entry) => entry.eventIds.length));
  return (
    <section aria-labelledby="annual-event-timeline" className="mt-10 border-t border-line pt-6">
      <Kicker>年度事件时间轴</Kicker>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h3 id="annual-event-timeline" className="text-ui-title-2 font-semibold text-ink">从首次公开报道回看事件出现顺序</h3>
        <span className="text-ui-caption text-ink-3">{research.months.length} 个有案例月份</span>
      </div>
      <p className="mt-2 max-w-[56em] text-ui-body-sm leading-[1.75] text-ink-3">按首次公开报道月份归档，后续阶段留在对应事件链内。</p>

      {research.months.length > 0 && (
        <div className="scrollbar-thin mt-5 overflow-x-auto pb-1">
          <div className="flex min-w-max items-end gap-2 rounded-card border border-line-soft bg-surface-2/65 p-3" role="group" aria-label="月份事件节奏快速跳转">
            {research.months.map(({ month, eventIds }) => {
              const count = eventIds.length;
              const isPeak = count === maxMonthCount && count > 0;
              const pctHeight = Math.max(16, Math.round((count / maxMonthCount) * 100));
              return (
                <button
                  key={month}
                  type="button"
                  onClick={() => scrollToAnchor(`timeline-month-${month}`)}
                  className="group flex w-14 flex-col items-center rounded-tile px-1.5 py-2 transition-colors hover:bg-surface"
                  title={`${month}：${count} 个首次报道事件`}
                >
                  <span className={`num text-ui-caption-sm font-semibold ${isPeak ? "text-accent" : "text-ink-3"}`}>{count}</span>
                  <span className="mt-1 flex h-10 w-4 flex-col justify-end overflow-hidden rounded-t-[3px] bg-bg-sunk">
                    <span className={`w-full rounded-t-[3px] ${isPeak ? "bg-accent" : "bg-ink-3/45 group-hover:bg-accent/70"}`} style={{ height: `${pctHeight}%` }} />
                  </span>
                  <span className="num mt-1.5 text-ui-caption-sm text-ink-3 group-hover:text-ink">{Number(month.slice(5, 7))}月</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <ol className="mt-5 border-y border-line">
        {research.months.map(({ month, eventIds }) => {
          const monthEvents = eventIds.flatMap((id) => eventMap.get(id) ?? []).sort((a, b) => a.firstReportedAt.localeCompare(b.firstReportedAt));
          return (
            <li key={month} id={`timeline-month-${month}`} className="scroll-mt-[calc(var(--bar-h)+64px)] grid gap-3 border-b border-line py-5 last:border-b-0 @[760px]:grid-cols-[128px_minmax(0,1fr)] @[760px]:gap-6">
              <div className="flex items-center justify-between gap-2 @[760px]:flex-col @[760px]:items-start @[760px]:justify-start">
                <time className="num inline-flex h-7 items-center rounded-full bg-bg-sunk px-2.5 text-ui-caption font-semibold text-ink-2" dateTime={month}>{month.replace("-", " 年 ")} 月</time>
                <span className="num text-ui-caption text-ink-4 @[760px]:mt-1.5 @[760px]:pl-1">{monthEvents.length} 个事件</span>
              </div>
              <ol className="relative space-y-4 border-l border-line-strong/60 pl-5">
                {monthEvents.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[24px] top-[7px] size-[7px] rounded-full bg-accent ring-2 ring-surface" aria-hidden="true" />
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption-sm text-ink-4">
                      <time className="num font-medium text-ink-3" dateTime={event.firstReportedAt}>{event.firstReportedAt.slice(0, 10)}</time>
                      <span className="rounded-full bg-bg-sunk px-2 py-0.5 text-ink-3">{groupForEvent.get(event.id)}</span>
                      <span>{event.city ?? (event.eventRegion ? ANNUAL_EVENT_REGION_LABEL[event.eventRegion] : MACRO_REGION_META[event.macroRegion].shortLabel)}</span>
                    </div>
                    <IntentLink viewTransition to={eventPath(event)} className="mt-1.5 block text-ui-body-sm font-semibold leading-[1.6] text-ink transition-colors hover:text-accent">{event.title}</IntentLink>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {event.timeline.map((entry) => (
                        <span key={`${entry.stage}-${entry.item.id}`} className="rounded-full bg-bg-sunk px-2 py-0.5 text-ui-caption-sm text-ink-3">
                          {entry.stageLabel}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ResearchDataTable({ research, events }: { research: AnnualResearchReport; events: AnnualProjectEvent[] }) {
  const [groupKey, setGroupKey] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const rows = useMemo(() => {
    const allowed = groupKey === "all" ? null : new Set(research.groups.find((group) => group.key === groupKey)?.eventIds ?? []);
    return events.filter((event) => !allowed || allowed.has(event.id)).sort((a, b) => b.firstReportedAt.localeCompare(a.firstReportedAt));
  }, [events, research.groups, groupKey]);
  const groupForEvent = useMemo(() => new Map(research.groups.flatMap((group) => group.eventIds.map((id) => [id, group.label] as const))), [research.groups]);
  const visible = showAll ? rows : rows.slice(0, 12);
  return (
    <section id="annual-research-table" aria-label="精选事件底表" className="mt-8 scroll-mt-[calc(var(--bar-h)+64px)] rounded-card border border-line-soft bg-surface-2/60 px-4">
      <AnnualDisclosure label="展开精选事件底表" note={`共 ${events.length} 个事件`}>
        <div className="border-t border-line pt-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <p className="max-w-[46em] text-ui-caption leading-[1.7] text-ink-3">表格与上方分布、时间轴共用同一事件集合；“已报道阶段”按公开材料记录。</p>
            <Select value={groupKey} onChange={(event) => { setGroupKey(event.target.value); setShowAll(false); }} aria-label="按研究主分类筛选数据表">
              <option value="all">全部主分类（{events.length}）</option>
              {research.groups.map((group) => <option key={group.key} value={group.key}>{group.label}（{group.eventIds.length}）</option>)}
            </Select>
          </div>
          <div className="mt-4 overflow-x-auto border-y border-line bg-surface" tabIndex={0} role="region" aria-label="精选事件数据表，可横向滚动">
            <table className="w-full min-w-[860px] border-collapse text-left text-ui-caption">
              <caption className="sr-only">精选事件：首次与最近报道日期、案例、城市、主分类、已报道阶段和证据等级</caption>
              <thead>
                <tr className="border-b border-line-strong bg-bg-sunk/45 text-ink-3">
                  <th scope="col" className="w-32 px-3 py-3 font-medium">首次 / 最近报道</th>
                  <th scope="col" className="min-w-72 px-3 py-3 font-medium">案例与主体</th>
                  <th scope="col" className="w-24 px-3 py-3 font-medium">城市 / 区域</th>
                  <th scope="col" className="w-40 px-3 py-3 font-medium">主分类</th>
                  <th scope="col" className="min-w-48 px-3 py-3 font-medium">已报道阶段</th>
                  <th scope="col" className="w-24 px-3 py-3 font-medium">证据</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.map((event) => (
                  <tr key={event.id} className="align-top transition-colors hover:bg-bg-sunk/35">
                    <td className="num px-3 py-3 leading-[1.7] text-ink-3">{event.firstReportedAt.slice(0, 10)}<br />{event.lastReportedAt.slice(0, 10)}</td>
                    <td className="px-3 py-3">
                      <IntentLink viewTransition to={eventPath(event)} className="font-semibold leading-[1.6] text-ink transition-colors hover:text-accent">{event.title}</IntentLink>
                      <p className="mt-1 text-ui-caption-sm text-ink-3">{event.subject}</p>
                    </td>
                    <td className="px-3 py-3 leading-[1.6] text-ink-3">{event.city ?? (event.eventRegion ? ANNUAL_EVENT_REGION_LABEL[event.eventRegion] : MACRO_REGION_META[event.macroRegion].shortLabel)}</td>
                    <td className="px-3 py-3 leading-[1.6] text-ink-3">{groupForEvent.get(event.id) ?? event.topicLabel}</td>
                    <td className="px-3 py-3 leading-[1.7] text-ink-3">{event.timeline.map((entry) => entry.stageLabel).join("、")}</td>
                    <td className="px-3 py-3"><Badge tone="neutral">{event.evidenceGrade} · {event.evidenceGrade === "A" ? "含一手" : "转述"}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-ui-caption text-ink-3">
            <span aria-live="polite">显示 {visible.length} / {rows.length} 个事件</span>
            {rows.length > 12 && (
              <button type="button" onClick={() => setShowAll((value) => !value)} className="inline-flex min-h-10 items-center gap-1 font-medium text-accent">
                {showAll ? "收起至前 12 条" : `显示全部 ${rows.length} 条`} <IconChevronDown size={13} className={showAll ? "rotate-180" : undefined} />
              </button>
            )}
          </div>
        </div>
      </AnnualDisclosure>
    </section>
  );
}

export function AnnualResearchView({ research, events }: { research: AnnualResearchReport; events: AnnualProjectEvent[] }) {
  if (!events.length || !research.groups.length) return null;
  return (
    <div className="py-6">
      <ResearchDistribution research={research} />
      <ResearchGroups research={research} events={events} />
      <ResearchTimeline research={research} events={events} />
      <ResearchDataTable research={research} events={events} />
    </div>
  );
}

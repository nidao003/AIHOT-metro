import { useMemo, useState } from "react";
import {
  ANNUAL_AREA_KEYS,
  ANNUAL_AREA_META,
  MACRO_REGION_META,
  type AnnualAreaFilter,
  type AnnualAreaKey,
  type AnnualExpertRecommendation,
  type AnnualIndustryPlace,
  type AnnualIndustryTheme,
  type AnnualProjectEvent,
  type AnnualRegionalComparison,
  type AnnualSourceEntry,
  type AnnualTrendItem,
} from "@aihot/contracts/annual";
import { ANNUAL_EVENT_REGION_LABEL } from "@aihot/contracts/event-region";
import { beijingDate } from "@aihot/contracts/time";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/Page";
import { FilterSearch } from "../../components/ui/FilterSearch";
import { IntentLink } from "../../components/ui/IntentLink";
import { Kicker } from "../../components/ui/Kicker";
import { PillTabs } from "../../components/ui/Tabs";
import { Select } from "../../components/ui/Controls";
import { IconArrowRight, IconArrowUpRight, IconChevronDown, IconClose } from "../../components/icons";
import { useSwapped } from "../../lib/motion";

function eventPath(event: AnnualProjectEvent) {
  return event.storyId ? `/story/${event.storyId}` : `/items/${event.representativeItem.id}`;
}

function EventMeta({ event }: { event: AnnualProjectEvent }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-ui-caption text-ink-4">
      <span>{event.eventRegion ? ANNUAL_EVENT_REGION_LABEL[event.eventRegion] : MACRO_REGION_META[event.macroRegion].shortLabel}</span>
      <span className="text-ink-3">{event.topicLabel}</span>
      {event.city && <span>{event.city}</span>}
      <span className="num ml-auto shrink-0">{event.lastReportedAt.slice(0, 10)}</span>
    </div>
  );
}

function StageChain({ event, limit }: { event: AnnualProjectEvent; limit?: number }) {
  const stages = limit === undefined ? event.reportedStages : event.reportedStages.slice(0, limit);
  const labels = stages.map((stage) => event.timeline.find((entry) => entry.stage === stage)?.stageLabel ?? stage);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption-sm text-ink-4" aria-label={`已报道阶段：${labels.join("、")}`}>
      {stages.map((stage, index) => (
        <span key={stage} className="inline-flex items-center gap-1.5">
          <span className={`size-1.5 shrink-0 rounded-full ${index === stages.length - 1 ? "bg-accent" : "bg-line-strong"}`} aria-hidden="true" />
          <span className={index === stages.length - 1 ? "font-medium text-ink-2" : undefined}>{labels[index]}</span>
          {index < stages.length - 1 && <span className="ml-1 h-px w-3 bg-line" aria-hidden="true" />}
        </span>
      ))}
    </div>
  );
}

function eventImage(event: AnnualProjectEvent) {
  return [event.representativeItem, ...event.timeline.map((entry) => entry.item)].find((item) => item.image)?.image ?? null;
}

function LeadEventThumb({ event }: { event: AnnualProjectEvent }) {
  const [failed, setFailed] = useState(false);
  const image = eventImage(event);
  if (!image || failed) return null;
  return (
    <div className="overflow-hidden rounded-tile border border-line-soft bg-bg-sunk">
      <div className="aspect-[16/10] w-full overflow-hidden">
        <img
          src={image.src}
          srcSet={image.srcSet ?? undefined}
          sizes="(max-width: 760px) 100vw, 220px"
          width={image.width ?? undefined}
          height={image.height ?? undefined}
          alt={image.alt}
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    </div>
  );
}

export function AnnualEventFeature({ event, lead = false, reason, className = "" }: { event: AnnualProjectEvent; lead?: boolean; reason?: string; className?: string }) {
  const hasImage = lead && Boolean(eventImage(event));
  if (lead) {
    return (
      <article className={`group min-w-0 rounded-card border border-line bg-surface p-5 shadow-[var(--shadow-card)] @[640px]:p-6 ${className}`}>
        <div className={`grid gap-5 ${hasImage ? "@[760px]:grid-cols-[minmax(0,1fr)_220px] @[760px]:items-center" : ""}`}>
          <div className="min-w-0">
            <div className="mb-2.5 flex flex-wrap items-center gap-2">
              <Badge tone="accent">年度焦点事件</Badge>
              <Badge tone="neutral">{event.topicLabel}</Badge>
              <span className="text-ui-caption text-ink-4">{event.eventRegion ? ANNUAL_EVENT_REGION_LABEL[event.eventRegion] : MACRO_REGION_META[event.macroRegion].shortLabel}</span>
              {event.city && <span className="text-ui-caption text-ink-4">{event.city}</span>}
              <span className="num ml-auto shrink-0 text-ui-caption text-ink-4">{event.lastReportedAt.slice(0, 10)}</span>
            </div>
            <IntentLink viewTransition to={eventPath(event)} className="block">
              <h3 className="text-ui-title-2 font-semibold leading-[1.4] text-ink transition-colors group-hover:text-accent [text-wrap:pretty] @[640px]:text-ui-title-3">
                {event.title}
              </h3>
            </IntentLink>
            {reason && (
              <p className="mt-2.5 border-l-2 border-accent/60 pl-2.5 text-ui-caption font-medium leading-[1.6] text-ink-2">
                入选依据：{reason}
              </p>
            )}
            <p className="mt-2.5 line-clamp-3 text-ui-body-sm leading-[1.8] text-ink-2">{event.fact}</p>
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line-soft pt-3">
              <StageChain event={event} limit={4} />
              <span className="text-ui-caption text-ink-4">{event.subject}</span>
            </div>
          </div>
          {hasImage && (
            <IntentLink viewTransition to={eventPath(event)} className="block" aria-label={`查看事件配图：${event.title}`}>
              <LeadEventThumb event={event} />
            </IntentLink>
          )}
        </div>
      </article>
    );
  }
  return (
    <article className={`flex min-w-0 flex-col rounded-card border border-line-soft bg-surface-2/75 p-4 @[640px]:p-5 ${className}`}>
      <EventMeta event={event} />
      <IntentLink viewTransition to={eventPath(event)} className="group mt-2 block">
        <h3 className="text-ui-body-lg font-semibold leading-[1.45] text-ink transition-colors group-hover:text-accent [text-wrap:pretty]">
          {event.title}
        </h3>
      </IntentLink>
      {reason && (
        <p className="mt-2 border-l-2 border-accent/55 pl-2 text-ui-caption-sm leading-[1.6] text-ink-3">
          入选依据：{reason}
        </p>
      )}
      <p className="mt-2 line-clamp-2 text-ui-body-sm leading-[1.75] text-ink-2">{event.fact}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-3">
        <StageChain event={event} limit={2} />
        <span className="text-ui-caption text-ink-4">{event.subject}</span>
      </div>
    </article>
  );
}

export function AnnualFeaturedEvents({ events, reasons }: { events: AnnualProjectEvent[]; reasons?: ReadonlyMap<string, string> }) {
  if (!events.length) return null;
  const [lead, ...runners] = events;
  return (
    <section aria-label="年度代表事件" className="mt-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <Kicker>年度代表事件</Kicker>
        <span className="text-ui-caption text-ink-4">全年 Top {events.length} · 分板块精选 · 可回查原文</span>
      </div>
      <div className="space-y-3">
        {lead && <AnnualEventFeature event={lead} lead reason={reasons?.get(lead.id)} />}
        {runners.length > 0 && (
          <div className="grid gap-3 @[760px]:grid-cols-2">
            {runners.slice(0, 4).map((event) => <AnnualEventFeature key={event.id} event={event} reason={reasons?.get(event.id)} />)}
          </div>
        )}
      </div>
    </section>
  );
}

function EventCases({ eventIds, events, limit = 2 }: { eventIds: string[]; events: AnnualProjectEvent[]; limit?: number }) {
  const eventMap = new Map(events.map((event) => [event.id, event]));
  const selected = eventIds.flatMap((id) => eventMap.get(id) ?? []).slice(0, limit);
  if (!selected.length) return null;
  return (
    <ul className="mt-4 space-y-2 border-t border-line-soft pt-3">
      {selected.map((event) => (
        <li key={event.id}>
          <IntentLink viewTransition to={eventPath(event)} className="group flex items-start gap-2 text-ui-caption leading-[1.65] text-ink-3 transition-colors hover:text-accent">
            <span className="mt-2 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            <span className="line-clamp-2 min-w-0">{event.title}</span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}

type SignalItem = {
  key: string;
  title: string;
  badge?: string;
  question?: string;
  summary: string;
  evidence?: string;
  boundary?: string;
  eventIds: string[];
  topicKey?: string;
};

function SignalDisclosure({
  signal,
  events,
  includeCases = true,
  disclosureLabel = "案例依据与边界",
  evidenceLabel = "事实依据：",
}: {
  signal: SignalItem;
  events: AnnualProjectEvent[];
  includeCases?: boolean;
  disclosureLabel?: string;
  evidenceLabel?: string;
}) {
  if (!signal.evidence && !signal.boundary) return null;
  return (
    <details className="group mt-3 border-t border-line-soft pt-2">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 text-ui-caption font-medium text-ink-3 transition-colors hover:text-accent">
        {disclosureLabel}
        <IconChevronDown size={14} className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-2">
        {includeCases && <EventCases eventIds={signal.eventIds} events={events} limit={3} />}
        {signal.evidence && <p className="mt-3 text-ui-caption leading-[1.75] text-ink-3"><span className="font-medium text-ink-2">{evidenceLabel}</span>{signal.evidence}</p>}
        {signal.boundary && <p className="mt-2 text-ui-caption leading-[1.75] text-ink-4"><span className="font-medium text-ink-3">观察边界：</span>{signal.boundary}</p>}
      </div>
    </details>
  );
}

export function AnnualSignalGrid({
  themes,
  events,
  trends = [],
  onSelectTopic,
  onSelectCases,
}: {
  themes: AnnualIndustryTheme[];
  events: AnnualProjectEvent[];
  trends?: AnnualTrendItem[];
  onSelectTopic: (topic: string) => void;
  onSelectCases?: (caseIds: string[], label: string) => void;
}) {
  const useAi = trends.length > 0;
  const signals: SignalItem[] = useAi
    ? trends.map((trend, index) => ({
      key: `ai-${index}`,
      title: trend.title,
      badge: trend.badge,
      question: trend.question,
      summary: trend.summary,
      evidence: trend.evidence,
      boundary: trend.boundary,
      eventIds: trend.caseIds,
    }))
    : themes.map((theme) => ({
      key: theme.key,
      title: theme.title,
      question: theme.question,
      summary: theme.summary,
      eventIds: theme.eventIds,
      topicKey: theme.key,
    }));
  if (!signals.length) return <EmptyState title="当前年度暂无可归纳的行业事件" />;
  const [lead, ...rest] = signals;
  const runners = rest.slice(0, 2);
  const rows = rest.slice(2);

  return (
    <div className="py-5">
      <div className="grid gap-4 @[880px]:grid-cols-[minmax(0,1.35fr)_minmax(300px,1fr)] @[880px]:items-stretch">
        {lead && (
          <article className="flex flex-col rounded-card border border-line border-t-2 border-t-accent bg-surface p-5 shadow-[var(--shadow-card)] @[880px]:p-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="num text-ui-title-2 font-black leading-none tracking-[-0.03em] text-accent">01</span>
              <Badge tone="accent">年度主信号</Badge>
              {lead.badge && <Badge tone="neutral">{lead.badge}</Badge>}
            </div>
            <h3 className="mt-3 text-ui-title-2 font-bold leading-[1.35] text-ink [text-wrap:balance]">{lead.title}</h3>
            {lead.question && <p className="mt-2 text-ui-label leading-relaxed text-ink-4">{lead.question}</p>}
            <p className="mt-3 text-ui-body leading-[1.85] text-ink-2">{lead.summary}</p>
            <EventCases eventIds={lead.eventIds} events={events} limit={3} />
            <SignalDisclosure signal={lead} events={events} includeCases={false} />
            {lead.topicKey ? (
              <button type="button" onClick={() => onSelectTopic(lead.topicKey!)} className="mt-2 inline-flex min-h-11 items-center gap-1 self-start text-ui-label font-medium text-accent transition-colors hover:text-accent-ink">
                查看同类事件 <IconArrowRight size={14} />
              </button>
            ) : onSelectCases && (
              <button type="button" onClick={() => onSelectCases(lead.eventIds, lead.title)} className="mt-2 inline-flex min-h-11 items-center gap-1 self-start text-ui-label font-medium text-accent transition-colors hover:text-accent-ink">
                查看关联事件（{lead.eventIds.length}） <IconArrowRight size={14} />
              </button>
            )}
          </article>
        )}
        <div className="flex flex-col gap-3">
          {runners.map((signal, index) => (
            <article key={signal.key} className="flex flex-1 flex-col rounded-card border border-line-soft bg-surface-2/85 p-4 @[880px]:p-5">
              <div className="flex flex-wrap items-center gap-2 text-ui-caption text-ink-4">
                <span className="num font-bold text-ink-2">{String(index + 2).padStart(2, "0")}</span>
                <span>年度信号</span>
                {signal.badge && <span className="rounded-full bg-bg-sunk px-2 py-0.5 text-ui-caption-sm text-ink-3">{signal.badge}</span>}
              </div>
              <h3 className="mt-2 text-ui-body-lg font-semibold leading-[1.45] text-ink">{signal.title}</h3>
              {useAi && signal.question && <p className="mt-1.5 text-ui-caption leading-relaxed text-ink-4">{signal.question}</p>}
              <p className="mt-2 line-clamp-3 text-ui-body-sm leading-[1.75] text-ink-2">{signal.summary}</p>
              {signal.topicKey ? (
                <button type="button" onClick={() => onSelectTopic(signal.topicKey!)} className="mt-auto inline-flex min-h-10 items-center gap-1 self-start pt-2 text-ui-caption font-medium text-ink-3 transition-colors hover:text-accent">
                  查看案例 <IconArrowRight size={13} />
                </button>
              ) : (
                <div className="mt-auto pt-1">
                  {onSelectCases && (
                    <button type="button" onClick={() => onSelectCases(signal.eventIds, signal.title)} className="inline-flex min-h-10 items-center gap-1 self-start text-ui-caption font-medium text-accent transition-colors hover:text-accent-ink">
                      查看关联事件（{signal.eventIds.length}） <IconArrowRight size={13} />
                    </button>
                  )}
                  <SignalDisclosure signal={signal} events={events} />
                </div>
              )}
            </article>
          ))}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="mt-5 divide-y divide-line border-y border-line">
          {rows.map((signal, index) => (
            <article key={signal.key} className="grid gap-2 py-4 @[760px]:grid-cols-[minmax(180px,0.7fr)_minmax(0,1.5fr)_auto] @[760px]:items-start @[760px]:gap-6">
              <div>
                <span className="num text-ui-caption text-ink-4">信号 {String(index + 4).padStart(2, "0")}{signal.badge ? ` · ${signal.badge}` : ""}</span>
                <h3 className="mt-1 text-ui-body font-semibold leading-[1.55] text-ink">{signal.title}</h3>
              </div>
              <div>
                <p className="text-ui-body-sm leading-[1.75] text-ink-2">{signal.summary}</p>
                {!signal.topicKey && <SignalDisclosure signal={signal} events={events} />}
              </div>
              {signal.topicKey ? (
                <button type="button" onClick={() => onSelectTopic(signal.topicKey!)} className="inline-flex min-h-11 items-center gap-1 self-start text-ui-caption font-medium text-ink-3 transition-colors hover:text-accent">
                  {signal.eventIds.length} 个案例 <IconArrowRight size={13} />
                </button>
              ) : onSelectCases ? (
                <button type="button" onClick={() => onSelectCases(signal.eventIds, signal.title)} className="inline-flex min-h-11 items-center gap-1 self-start text-ui-caption font-medium text-accent transition-colors hover:text-accent-ink">
                  查看关联事件（{signal.eventIds.length}） <IconArrowRight size={13} />
                </button>
              ) : <span className="self-start py-3 text-ui-caption text-ink-4">{signal.eventIds.length} 个案例</span>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnnualExpertPerspective({
  assessment,
  recommendations = [],
  observedSignals = [],
  events,
}: {
  assessment?: string;
  recommendations?: AnnualExpertRecommendation[];
  observedSignals?: string[];
  events: AnnualProjectEvent[];
}) {
  if (!assessment && !recommendations.length) return null;
  return (
    <section id="s-expert" aria-label="谨慎判断与观察建议" className="scroll-mt-[calc(var(--bar-h)+64px)] pt-3 pb-4">
      <div className="rounded-card border border-amber/25 border-l-[3px] border-l-amber bg-amber-soft/45 p-5 @[880px]:p-6">
        <div className="grid gap-5 @[880px]:grid-cols-[minmax(0,1.35fr)_minmax(240px,1fr)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Kicker>谨慎判断与观察建议</Kicker>
              <Badge tone="amber">AI 自动生成</Badge>
            </div>
            {assessment && (
              <p className="mt-3 max-w-[46em] text-ui-body-lg font-medium leading-[1.85] text-ink [text-wrap:pretty]">
                {assessment.startsWith("基于公开案例的谨慎判断") ? (
                  <><span className="font-semibold text-accent">基于公开案例的谨慎判断：</span>{assessment.replace(/^基于公开案例的谨慎判断[:：]?\s*/, "")}</>
                ) : assessment}
              </p>
            )}
          </div>
          {observedSignals.length > 0 && (
            <details className="group self-start border-t border-amber/20 pt-2 @[880px]:border-l @[880px]:border-t-0 @[880px]:pl-5 @[880px]:pt-0">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 text-ui-body-sm font-medium text-amber-ink">
                年度事实摘记（{observedSignals.length} 条）
                <IconChevronDown size={14} className="shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="space-y-2 pb-1 text-ui-caption leading-[1.7] text-ink-2">
                {observedSignals.map((signal, index) => <li key={index} className="border-t border-amber/15 pt-2">{signal}</li>)}
              </ul>
            </details>
          )}
        </div>
      </div>

      {recommendations.length > 0 && (
        <div className="mt-3 grid gap-3 @[760px]:grid-cols-2">
          {recommendations.map((recommendation, index) => {
            const signal: SignalItem = {
              key: `recommendation-${index}`,
              title: recommendation.title,
              summary: recommendation.advice,
              evidence: recommendation.rationale,
              eventIds: recommendation.caseIds,
            };
            return (
              <article key={signal.key} className="flex flex-col rounded-card border border-line bg-surface p-4 shadow-[var(--shadow-card)] @[640px]:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="amber">建议 {String(index + 1).padStart(2, "0")}</Badge>
                  <h3 className="text-ui-body-lg font-semibold leading-[1.45] text-ink">{recommendation.title}</h3>
                </div>
                <p className="mt-2.5 text-ui-body-sm leading-[1.8] text-ink-2">{recommendation.advice}</p>
                <div className="mt-auto">
                  <SignalDisclosure signal={signal} events={events} disclosureLabel="判断依据与关联案例" evidenceLabel="判断依据：" />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function AnnualRegionalComparisons({ comparisons }: { comparisons: AnnualRegionalComparison[] }) {
  if (!comparisons.length) return null;
  const colsClass = comparisons.length >= 3 ? "@[880px]:grid-cols-3" : comparisons.length === 2 ? "@[760px]:grid-cols-2" : "";
  return (
    <div className={`mt-5 grid gap-3 ${colsClass}`}>
      {comparisons.map((comparison, index) => (
        <article key={`${comparison.title}-${index}`} className="flex flex-col rounded-card border border-line bg-surface p-4 shadow-[var(--shadow-card)] @[640px]:p-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {comparison.focusRegions.map((region) => (
              <span key={region} className="rounded-full bg-bg-sunk px-2 py-0.5 text-ui-caption-sm font-medium text-ink-3">
                {MACRO_REGION_META[region].shortLabel}
              </span>
            ))}
          </div>
          <h3 className="mt-3 text-ui-body font-semibold leading-[1.5] text-ink">{comparison.title}</h3>
          <p className="mt-2 text-ui-body-sm leading-[1.75] text-ink-2">{comparison.summary}</p>
        </article>
      ))}
    </div>
  );
}

const CITY_EVIDENCE_LABEL: Record<AnnualProjectEvent["cityEvidence"], string> = {
  entity: "主体标签识别",
  title: "标题识别",
  source: "来源识别",
  multiple: "多城市并列",
  unknown: "区域层观察",
};

export function PlaceWatchSection({
  places,
  events,
  onFilterPlace,
  onFilterArea,
}: {
  places: AnnualIndustryPlace[];
  events: AnnualProjectEvent[];
  onFilterPlace: (place: string) => void;
  onFilterArea: (area: AnnualAreaKey) => void;
}) {
  const areaKeys = ANNUAL_AREA_KEYS.filter((area) => places.some((place) => place.area === area));
  const [selectedArea, setSelectedArea] = useState<AnnualAreaKey>(areaKeys[0] ?? "mainland");
  const [selectedKey, setSelectedKey] = useState(places[0]?.key ?? "");
  const activeArea = areaKeys.includes(selectedArea) ? selectedArea : areaKeys[0] ?? "mainland";
  const activeAreaMeta = ANNUAL_AREA_META[activeArea];
  const areaPlaces = places.filter((place) => place.area === activeArea);
  const active = areaPlaces.find((place) => place.key === selectedKey) ?? areaPlaces[0];
  const eventMap = new Map(events.map((event) => [event.id, event]));
  if (!active) return <EmptyState title="当前年度暂无城市或区域案例" />;
  const activeEvents = active.eventIds.flatMap((id) => eventMap.get(id) ?? []);
  const topics = [...new Set(activeEvents.map((event) => event.topicLabel))];
  const selectArea = (area: string) => {
    const next = area as AnnualAreaKey;
    setSelectedArea(next);
    setSelectedKey(places.find((place) => place.area === next)?.key ?? "");
  };

  return (
    <div className="py-6">
      <PillTabs
        size="sm"
        variant="soft"
        layoutId="annual-area-watch"
        label="按片区切换城市观察"
        active={activeArea}
        onSelect={selectArea}
        items={areaKeys.map((area) => ({
          key: area,
          label: ANNUAL_AREA_META[area].shortLabel,
          count: new Set(places.filter((place) => place.area === area).flatMap((place) => place.eventIds)).size,
        }))}
      />

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <Kicker>{activeAreaMeta.label}</Kicker>
          <p className="mt-2 max-w-[46em] text-ui-body-sm leading-[1.75] text-ink-3">{activeAreaMeta.subtitle}</p>
        </div>
        <button type="button" onClick={() => onFilterArea(activeArea)} className="inline-flex min-h-11 items-center gap-1 text-ui-label font-medium text-accent transition-colors hover:text-accent-ink">
          查看本片区全部案例 <IconArrowRight size={14} />
        </button>
      </div>

      <div className="pt-4">
        <PillTabs
          size="xs"
          variant="soft"
          layoutId={`annual-place-watch-${activeArea}`}
          label={`切换${activeAreaMeta.label}城市或区域`}
          active={active.key}
          onSelect={setSelectedKey}
          items={areaPlaces.map((place) => ({ key: place.key, label: place.label, count: place.eventIds.length }))}
        />
      </div>

      <div className="mt-5 grid border-y border-line @[880px]:grid-cols-[minmax(240px,0.72fr)_minmax(0,1.5fr)]">
        <div className="flex flex-col py-5 @[880px]:border-r @[880px]:border-line @[880px]:pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={active.kind === "city" ? "accent" : "neutral"}>{active.kind === "city" ? "城市切片" : "区域切片"}</Badge>
            <span className="text-ui-caption text-ink-4">{CITY_EVIDENCE_LABEL[active.evidence]}</span>
          </div>
          <h3 className="mt-4 text-ui-title-2 font-semibold text-ink">{active.label}</h3>
          <p className="mt-2 text-ui-body-sm leading-[1.75] text-ink-3">
            {active.kind === "city" ? "以可识别城市的事件为观察单位；跨城事件同时进入相关城市索引，并保留多城标识。" : "区域层事件保留原有地域范围，不归入单一城市。"}
          </p>
          <div className="mt-5 flex flex-wrap gap-1.5">
            {topics.map((topic) => <span key={topic} className="rounded-full bg-bg-sunk px-2.5 py-1 text-ui-caption text-ink-2">{topic}</span>)}
          </div>
          <button type="button" onClick={() => onFilterPlace(active.key)} className="mt-auto inline-flex min-h-11 items-center gap-1 self-start pt-5 text-ui-label font-medium text-accent transition-colors hover:text-accent-ink">
            在案例索引中查看 <IconArrowRight size={14} />
          </button>
        </div>
        <ul className="divide-y divide-line border-t border-line @[880px]:border-t-0 @[880px]:pl-8">
          {activeEvents.slice(0, 4).map((event) => (
            <li key={event.id}>
              <IntentLink viewTransition to={eventPath(event)} className="group block py-4">
                <div className="flex flex-wrap items-center gap-2 text-ui-caption text-ink-4">
                  <span>{event.subject}</span>
                  <span className="num ml-auto">{event.lastReportedAt.slice(0, 10)}</span>
                </div>
                <h4 className="mt-1.5 text-ui-body font-semibold leading-[1.55] text-ink transition-colors group-hover:text-accent">{event.title}</h4>
                <p className="mt-1 line-clamp-2 text-ui-body-sm leading-[1.75] text-ink-2">{event.fact}</p>
              </IntentLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

type EvidenceFilter = "all" | "A" | "story";

function ProjectEventDisclosure({ event }: { event: AnnualProjectEvent }) {
  return (
    <details className="disclosure group/case border-b border-line last:border-b-0">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_20px] gap-3 py-4 @[640px]:grid-cols-[76px_minmax(0,1fr)_20px] @[640px]:gap-4">
        <time dateTime={event.lastReportedAt} className="num hidden text-ui-caption leading-6 text-ink-4 @[640px]:block">
          {event.lastReportedAt.slice(5, 10)}
        </time>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-ui-caption text-ink-4">
            <time dateTime={event.lastReportedAt} className="num @[640px]:hidden">{event.lastReportedAt.slice(5, 10)}</time>
            <span className="text-ink-3">{event.topicLabel}</span>
            {event.city && <span>{event.city}</span>}
            <span>{event.grouping === "story" ? "事件链" : "单篇观察"}</span>
            <span className="inline-flex items-center gap-1">
              <span className={`size-1.5 rounded-full ${event.evidenceGrade === "A" ? "bg-ok" : "bg-line-strong"}`} aria-hidden="true" />
              {event.evidenceGrade === "A" ? "一手材料" : "可信转述"}
            </span>
          </div>
          <h5 className="mt-2 text-ui-body-lg font-semibold leading-[1.55] text-ink transition-colors group-hover/case:text-accent">{event.title}</h5>
          <p className="mt-1 line-clamp-2 text-ui-body-sm leading-[1.75] text-ink-2">{event.fact}</p>
          <div className="mt-2"><StageChain event={event} /></div>
        </div>
        <IconChevronDown size={17} className="shrink-0 self-center text-ink-4 transition-transform group-open/case:rotate-180" />
      </summary>

      <div className="pb-5 @[640px]:pl-[92px]">
        <div className="rounded-tile bg-bg-sunk/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-ui-caption text-ink-4">
            <span>{event.subject}{event.city ? ` · ${event.city}` : ""}</span>
            <span>{CITY_EVIDENCE_LABEL[event.cityEvidence]}</span>
          </div>
          <p className="mt-3 text-ui-body-sm leading-[1.85] text-ink-2">{event.fact}</p>
        </div>

        <ol className="relative mt-5 space-y-4 pl-5 before:absolute before:bottom-2 before:left-[3px] before:top-2 before:w-px before:bg-line">
          {event.timeline.map((entry) => (
            <li key={`${entry.stage}-${entry.item.id}`} className="relative">
              <span className="absolute -left-5 top-[7px] size-[7px] rounded-full bg-accent ring-2 ring-surface" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption text-ink-4">
                <span className="font-medium text-accent">{entry.stageLabel}</span>
                <span className="num">{entry.item.publishedAt.slice(0, 10)}</span>
                <span>阶段依据：{entry.stageEvidence === "title" ? "标题" : entry.stageEvidence === "summary" ? "摘要" : "未归类"}</span>
              </div>
              <IntentLink viewTransition to={`/items/${entry.item.id}`} className="mt-1 block text-ui-body-sm font-semibold leading-[1.6] text-ink transition-colors hover:text-accent">
                {entry.item.title}
              </IntentLink>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-caption text-ink-4">
                <span>{entry.item.sourceName}</span>
                <a href={entry.item.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-0.5 text-note transition-colors hover:text-accent">
                  原始出处 <IconArrowUpRight size={11} />
                </a>
              </div>
            </li>
          ))}
        </ol>
        <IntentLink viewTransition to={eventPath(event)} className="mt-5 inline-flex min-h-11 items-center gap-1 text-ui-label font-medium text-accent transition-colors hover:text-accent-ink">
          {event.storyId ? "查看完整事件与全部报道" : "查看单条动态详情"} <IconArrowRight size={14} />
        </IntentLink>
      </div>
    </details>
  );
}

export function AnnualCaseExplorer({
  events,
  themes,
  places,
  topic,
  place,
  area,
  onTopicChange,
  onPlaceChange,
  onAreaChange,
  caseIds = null,
  caseFilterLabel = null,
  onClearCaseFilter,
  regionLabelText,
}: {
  events: AnnualProjectEvent[];
  themes: AnnualIndustryTheme[];
  places: AnnualIndustryPlace[];
  topic: string;
  place: string;
  area: AnnualAreaFilter;
  onTopicChange: (topic: string) => void;
  onPlaceChange: (place: string) => void;
  onAreaChange: (area: AnnualAreaFilter) => void;
  caseIds?: string[] | null;
  caseFilterLabel?: string | null;
  onClearCaseFilter?: () => void;
  regionLabelText: string;
}) {
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [evidence, setEvidence] = useState<EvidenceFilter>("all");
  const [query, setQuery] = useState("");
  const caseIdSet = useMemo(() => (caseIds?.length ? new Set(caseIds) : null), [caseIds]);
  const caseIdsKey = caseIds?.join(",") ?? "";
  const filterKey = `${area}|${topic}|${place}|${evidence}|${order}|${query}|${caseIdsKey}`;
  const [display, setDisplay] = useState({ key: "", count: 12 });
  const visibleCount = display.key === filterKey ? display.count : 12;
  const areas = useMemo(() => ANNUAL_AREA_KEYS.map((key) => {
    const areaPlaces = places.filter((item) => item.area === key);
    return { key, places: areaPlaces, eventIds: new Set(areaPlaces.flatMap((item) => item.eventIds)) };
  }).filter((item) => item.eventIds.size > 0), [places]);
  const areaEventIds = useMemo(() => areas.find((item) => item.key === area)?.eventIds ?? new Set<string>(), [areas, area]);
  const placeEvents = useMemo(() => new Set(places.find((item) => item.key === place)?.eventIds ?? []), [places, place]);
  const eventAreas = useMemo(() => {
    const map = new Map<string, AnnualAreaKey[]>();
    for (const entry of areas) {
      for (const id of entry.eventIds) map.set(id, [...(map.get(id) ?? []), entry.key]);
    }
    return map;
  }, [areas]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("zh-CN");
    return events.filter((event) => {
      if (area !== "all" && !areaEventIds.has(event.id)) return false;
      if (topic !== "all" && event.topicKey !== topic) return false;
      if (place !== "all" && !placeEvents.has(event.id)) return false;
      if (caseIdSet && !caseIdSet.has(event.id)) return false;
      if (evidence === "A" && event.evidenceGrade !== "A") return false;
      if (evidence === "story" && event.grouping !== "story") return false;
      if (needle) {
        const text = [event.title, event.fact, event.subject, event.city ?? "", event.topicLabel, event.representativeItem.sourceName].join("\n").toLocaleLowerCase("zh-CN");
        if (!text.includes(needle)) return false;
      }
      return true;
    });
  }, [events, area, areaEventIds, topic, place, placeEvents, evidence, query, caseIdSet]);
  const groups = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => order === "desc" ? b.lastReportedAt.localeCompare(a.lastReportedAt) : a.lastReportedAt.localeCompare(b.lastReportedAt)).slice(0, visibleCount);
    const map = new Map<AnnualAreaKey | "cross", Map<string, AnnualProjectEvent[]>>();
    for (const event of sorted) {
      const memberships = eventAreas.get(event.id) ?? [];
      const groupKey = area !== "all" ? area : memberships.length === 1 ? memberships[0]! : "cross";
      const month = beijingDate(new Date(event.lastReportedAt)).slice(0, 7);
      const monthMap = map.get(groupKey) ?? new Map<string, AnnualProjectEvent[]>();
      monthMap.set(month, [...(monthMap.get(month) ?? []), event]);
      map.set(groupKey, monthMap);
    }
    return [...map.entries()].sort(([a], [b]) => {
      if (a === "cross") return 1;
      if (b === "cross") return -1;
      return ANNUAL_AREA_KEYS.indexOf(a) - ANNUAL_AREA_KEYS.indexOf(b);
    }).map(([key, monthMap]) => ({ key, months: [...monthMap.entries()] }));
  }, [filtered, order, visibleCount, area, eventAreas]);
  const swapped = useSwapped(`${area}:${topic}:${place}:${evidence}:${order}:${query}:${caseIdsKey}`);
  const hasFilters = area !== "all" || topic !== "all" || place !== "all" || evidence !== "all" || !!query || Boolean(caseIdSet);
  const reset = () => {
    onAreaChange("all");
    onTopicChange("all");
    onPlaceChange("all");
    setEvidence("all");
    setQuery("");
    onClearCaseFilter?.();
  };
  const changeArea = (next: string) => {
    onAreaChange(next as AnnualAreaFilter);
    if (place !== "all") onPlaceChange("all");
  };
  const areaOptions = area === "all" ? areas : areas.filter((item) => item.key === area);

  const topicLabel = topic !== "all" ? themes.find((t) => t.key === topic)?.title ?? topic : null;
  const placeLabel = place !== "all" ? places.find((pl) => pl.key === place)?.label ?? place : null;
  return (
    <div className="py-6">
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface px-3.5 py-2.5 text-ui-caption">
        <span className="font-medium text-ink-3">当前筛选：</span>
        <span className="inline-flex items-center rounded-full bg-bg-sunk px-2.5 py-1 text-ink-2">区域：{regionLabelText}</span>
        {caseFilterLabel && caseIdSet && (
          <button type="button" onClick={onClearCaseFilter} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 font-medium text-accent hover:underline">
            关联事件：{caseFilterLabel}（{caseIdSet.size} 个） <IconClose size={11} />
          </button>
        )}
        {topicLabel && (
          <button type="button" onClick={() => onTopicChange("all")} className="inline-flex items-center gap-1 rounded-full bg-bg-sunk px-2.5 py-1 text-ink-2 hover:text-accent">
            议题：{topicLabel} <IconClose size={11} />
          </button>
        )}
        {placeLabel && (
          <button type="button" onClick={() => onPlaceChange("all")} className="inline-flex items-center gap-1 rounded-full bg-bg-sunk px-2.5 py-1 text-ink-2 hover:text-accent">
            城市/区域：{placeLabel} <IconClose size={11} />
          </button>
        )}
        {area !== "all" && (
          <button type="button" onClick={() => onAreaChange("all")} className="inline-flex items-center gap-1 rounded-full bg-bg-sunk px-2.5 py-1 text-ink-2 hover:text-accent">
            片区：{ANNUAL_AREA_META[area as AnnualAreaKey]?.shortLabel ?? area} <IconClose size={11} />
          </button>
        )}
        {evidence !== "all" && (
          <button type="button" onClick={() => setEvidence("all")} className="inline-flex items-center gap-1 rounded-full bg-bg-sunk px-2.5 py-1 text-ink-2 hover:text-accent">
            材料：{evidence === "A" ? "含一手材料" : "事件链"} <IconClose size={11} />
          </button>
        )}
        {query.trim() && (
          <button type="button" onClick={() => setQuery("")} className="inline-flex items-center gap-1 rounded-full bg-bg-sunk px-2.5 py-1 text-ink-2 hover:text-accent">
            搜索：{query.trim()} <IconClose size={11} />
          </button>
        )}
        {hasFilters && (
          <button type="button" onClick={reset} className="ml-auto font-medium text-accent hover:underline">清除全部筛选</button>
        )}
      </div>
      <div className="rounded-card border border-line-soft bg-surface-2/75 p-4 @[640px]:p-5">
        <div className="border-b border-line pb-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Kicker>按片区查看</Kicker>
            <span className="text-ui-caption text-ink-4">先选片区，再筛选城市与议题</span>
          </div>
          <PillTabs
            size="sm"
            variant="soft"
            layoutId="annual-case-areas"
            label="按片区筛选年度案例"
            active={area}
            onSelect={changeArea}
            items={[{ key: "all", label: "全部片区", count: events.length }, ...areas.map((entry) => ({ key: entry.key, label: ANNUAL_AREA_META[entry.key].shortLabel, count: entry.eventIds.size }))]}
          />
        </div>

        <div className="flex items-start gap-3 border-b border-line py-4">
          <div className="min-w-0 flex-1">
            <PillTabs
              size="xs"
              variant="soft"
              layoutId="annual-case-topics"
              label="按行业议题筛选案例"
              active={topic}
              onSelect={onTopicChange}
              items={[{ key: "all", label: "全部议题", count: events.length }, ...themes.map((theme) => ({ key: theme.key, label: theme.title, count: theme.eventIds.length }))]}
            />
          </div>
          <div className="shrink-0">
            <Select value={order} onChange={(event) => setOrder(event.target.value as "desc" | "asc")} aria-label="事件排序">
              <option value="desc">最新在前</option>
              <option value="asc">最早在前</option>
            </Select>
          </div>
        </div>

        <div className="grid gap-3 border-b border-line py-4 @[760px]:grid-cols-[minmax(0,1fr)_220px]">
          <FilterSearch value={query} onChange={setQuery} type="search" aria-label="搜索年度事件案例" placeholder="搜索事件、主体、城市或事实" className="min-w-0" />
          <Select value={place} onChange={(event) => onPlaceChange(event.target.value)} aria-label="筛选城市或区域">
            <option value="all">{area === "all" ? "全部城市与区域" : "本片区全部城市与区域"}</option>
            {areaOptions.map((entry) => (
              <optgroup key={entry.key} label={ANNUAL_AREA_META[entry.key].label}>
                {entry.places.map((item) => <option key={item.key} value={item.key}>{item.label}{item.kind === "region" ? "（区域）" : ""}</option>)}
              </optgroup>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <PillTabs
            size="xs"
            variant="soft"
            layoutId="annual-case-evidence"
            label="按证据与归组方式筛选"
            active={evidence}
            onSelect={(key) => setEvidence(key as EvidenceFilter)}
            items={[
              { key: "all", label: "全部材料", count: events.length },
              { key: "A", label: "含一手材料", count: events.filter((event) => event.evidenceGrade === "A").length },
              { key: "story", label: "事件链", count: events.filter((event) => event.grouping === "story").length },
            ]}
          />
          {hasFilters && (
            <button type="button" onClick={reset} className="inline-flex min-h-11 items-center gap-1 text-ui-caption font-medium text-accent transition-colors hover:text-accent-ink">
              <IconClose size={12} /> 清除筛选
            </button>
          )}
        </div>

        <div aria-live="polite" className="border-t border-line py-2 text-ui-caption text-ink-4">
          显示 {Math.min(visibleCount, filtered.length)} / 共 {filtered.length} 个事件或单篇观察
        </div>
        <div key={filterKey} className={swapped ? "anim-fade-in" : undefined}>
          {groups.length === 0 ? (
            <EmptyState title="当前条件下没有匹配的事件案例" action={<button type="button" onClick={reset} className="h-11 rounded-control border border-line px-4 text-ui-label text-ink-2">清除筛选</button>}>
              可更换片区、议题、城市或证据类型
            </EmptyState>
          ) : groups.map((group) => {
            const groupLabel = group.key === "cross" ? "跨片区事件" : ANNUAL_AREA_META[group.key].label;
            const groupSubtitle = group.key === "cross" ? "同一事件明确涉及多个片区，保留完整多城事件链" : ANNUAL_AREA_META[group.key].subtitle;
            const groupCount = group.months.reduce((total, [, monthEvents]) => total + monthEvents.length, 0);
            return (
              <section key={group.key} aria-label={`${groupLabel}事件案例`} className="border-b border-line last:border-b-0">
                <div className="flex flex-wrap items-end justify-between gap-2 border-y border-line bg-bg-sunk/35 py-3">
                  <div>
                    <h3 className="text-ui-body font-semibold text-ink">{groupLabel}</h3>
                    <p className="mt-1 text-ui-caption text-ink-4">{groupSubtitle}</p>
                  </div>
                  <span className="num text-ui-caption text-ink-4">当前显示 {groupCount} 个</span>
                </div>
                {group.months.map(([month, monthEvents]) => (
                  <section key={month} aria-label={`${groupLabel} ${month} 事件案例`}>
                    <h4 className="border-b border-line-soft py-2 text-ui-caption font-medium text-ink-3">{month.replace("-", " 年 ")} 月</h4>
                    <div>
                      {monthEvents.map((event) => <ProjectEventDisclosure key={event.id} event={event} />)}
                    </div>
                  </section>
                ))}
              </section>
            );
          })}
        </div>
        {filtered.length > visibleCount && (
          <div className="border-t border-line pt-4 text-center">
            <button type="button" onClick={() => setDisplay({ key: filterKey, count: visibleCount + 12 })} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-control border border-line px-4 text-ui-label font-medium text-ink-2 transition-colors hover:bg-bg-sunk hover:text-accent">
              再显示 {Math.min(12, filtered.length - visibleCount)} 个案例 <IconChevronDown size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function AnnualSourceIndex({ sources, events }: { sources: AnnualSourceEntry[]; events: AnnualProjectEvent[] }) {
  const eventMap = new Map(events.map((event) => [event.id, event]));
  if (!sources.length) return null;
  return (
    <div className="border-b border-line py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Kicker>原始来源索引</Kicker>
        <span className="text-ui-caption text-ink-4">一手材料与可信转述分列</span>
      </div>
      <div className="mt-4 grid border-y border-line @[760px]:grid-cols-2">
        {sources.map((source, index) => {
          const event = eventMap.get(source.eventId);
          return (
            <article key={source.url} className={`py-4 ${index % 2 === 0 ? "@[760px]:pr-8" : "border-t border-line @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-8"}`}>
              <div className="flex items-center gap-2 text-ui-caption text-ink-4">
                <Badge tone={source.sourceNature === "first_party" ? "ok" : "neutral"}>{source.sourceNature === "first_party" ? "一手" : "转述"}</Badge>
                <span>{source.scope}</span>
              </div>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="group mt-2 flex items-start justify-between gap-3 text-ui-body-sm font-semibold leading-[1.6] text-ink transition-colors hover:text-accent">
                <span>{source.label}</span><IconArrowUpRight size={13} className="mt-1 shrink-0" />
              </a>
              {event && <p className="mt-1 line-clamp-1 text-ui-caption text-ink-4">{event.title}</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

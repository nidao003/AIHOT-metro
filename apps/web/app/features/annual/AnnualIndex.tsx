import { useState } from "react";
import type { AnnualCardSummary, AnnualIndexResponse, AnnualSlug, AnnualYearGroup } from "@aihot/contracts/annual";
import { PhoneBar } from "../../components/shell/PhoneBar";
import { EmptyState } from "../../components/ui/Page";
import { IntentLink } from "../../components/ui/IntentLink";
import { PillTabs } from "../../components/ui/Tabs";
import { IconArrowRight, IconArrowUpRight } from "../../components/icons";

const TRACK_MARK: Record<AnnualSlug, string> = { overview: "01", business: "02", commercial: "03" };

function conciseThesis(card: AnnualCardSummary) {
  return card.thesis.replace(`${card.title}：`, "").replace(`${card.title}:`, "");
}

function leadEventPath(card: AnnualCardSummary): string {
  const id = card.leadEvent?.id;
  if (id?.startsWith("story:")) return `/story/${id.slice(6)}`;
  if (id?.startsWith("item:")) return `/items/${id.slice(5)}`;
  return `/annual/${card.year}/${card.slug}#s-cases`;
}

function TrackSignals({ card }: { card: AnnualCardSummary }) {
  return (
    <div className="grid border-t border-line sm:grid-cols-3">
      {card.keySignals.map((signal, index) => (
        <article key={signal.key} className={`min-w-0 px-5 py-4 sm:px-6 ${index > 0 ? "border-t border-line sm:border-l sm:border-t-0" : ""}`}>
          <span className="text-ui-caption leading-relaxed text-ink-4">年度信号 {String(index + 1).padStart(2, "0")}</span>
          <h3 className="mt-1 text-ui-body font-semibold leading-[1.5] text-ink">{signal.title}</h3>
          <p className="mt-1 line-clamp-2 text-ui-caption leading-[1.65] text-ink-3">{signal.question}</p>
        </article>
      ))}
    </div>
  );
}

function OverviewFeature({ year, card }: { year: AnnualYearGroup; card: AnnualCardSummary }) {
  const lead = card.leadEvent;
  return (
    <section aria-labelledby="annual-overview-title" className="card mt-6 overflow-hidden rounded-sheet">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7 lg:p-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-caption">
            <span className="font-semibold text-accent">{year.year} · 行业总览</span>
            <span className="num text-ink-4">{year.finalized ? "全年已定格" : `截至 ${year.asOfDate}`}</span>
          </div>
          <h2 id="annual-overview-title" className="mt-4 text-ui-title-2 font-semibold leading-tight text-ink sm:text-ui-title-5">{card.title}</h2>
          <p className="mt-4 max-w-[28em] text-ui-body-xl font-medium leading-[1.65] text-ink-2 [text-wrap:pretty]">{conciseThesis(card)}</p>
          <p className="mt-3 max-w-[42em] text-ui-label leading-[1.75] text-ink-3">{card.tagline}</p>
          <IntentLink to={`/annual/${card.year}/${card.slug}`} className="mt-6 inline-flex h-11 items-center gap-2 self-stretch rounded-control bg-accent px-5 text-ui-body-sm font-medium text-accent-contrast transition-colors hover:bg-accent-ink sm:self-start">
            阅读年度总览 <IconArrowRight size={16} />
          </IntentLink>
        </div>

        {lead && (
          <IntentLink viewTransition to={leadEventPath(card)} className="group flex flex-col border-t border-line bg-bg-sunk/55 p-5 transition-colors hover:bg-bg-sunk sm:p-6 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between gap-3 text-ui-caption text-ink-4">
              <span className="font-medium text-accent">年度代表事件</span>
              <IconArrowUpRight size={15} className="transition-colors group-hover:text-accent" />
            </div>
            <p className="mt-4 text-ui-caption text-ink-4">{lead.topicLabel}{lead.city ? ` · ${lead.city}` : ""}</p>
            <h3 className="mt-2 text-ui-body-lg font-semibold leading-[1.55] text-ink transition-colors group-hover:text-accent">{lead.title}</h3>
            <p className="mt-3 line-clamp-4 text-ui-body-sm leading-[1.75] text-ink-2">{lead.fact}</p>
            <span className="num mt-auto pt-4 text-ui-caption text-ink-4">{lead.lastReportedAt.slice(0, 10)}</span>
          </IntentLink>
        )}
      </div>
      <TrackSignals card={card} />
    </section>
  );
}

function TrackCard({ card }: { card: AnnualCardSummary }) {
  return (
    <article className="card group flex min-w-0 flex-col rounded-sheet p-5 transition-colors hover:border-line-strong sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-ui-label font-medium text-ink-3"><span className="num mr-2 text-accent">{TRACK_MARK[card.slug]}</span>{card.shortName}</span>
        <IconArrowUpRight size={17} className="shrink-0 text-ink-4 transition-colors group-hover:text-accent" />
      </div>
      <h3 className="mt-4 text-ui-heading-lg font-semibold text-ink">
        <IntentLink to={`/annual/${card.year}/${card.slug}`} className="transition-colors hover:text-accent">{card.title}</IntentLink>
      </h3>
      <p className="mt-3 text-ui-body-lg font-medium leading-[1.65] text-ink-2">{conciseThesis(card)}</p>
      <p className="mt-3 line-clamp-2 text-ui-label leading-[1.75] text-ink-3">{card.tagline}</p>

      <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
        {card.keySignals.slice(0, 2).map((signal) => (
          <div key={signal.key} className="min-w-0">
            <span className="text-ui-caption leading-relaxed text-ink-4">年度议题</span>
            <h4 className="mt-1 text-ui-body font-semibold leading-[1.5] text-ink">{signal.title}</h4>
          </div>
        ))}
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-6">
        <span className="text-ui-caption leading-relaxed text-ink-4">{card.leadEvent ? `${card.leadEvent.topicLabel}${card.leadEvent.city ? ` · ${card.leadEvent.city}` : ""}` : "事件链 · 原始出处"}</span>
        <IntentLink to={`/annual/${card.year}/${card.slug}`} aria-label={`阅读${card.title}`} className="inline-flex h-11 shrink-0 items-center gap-1 rounded-control px-3 text-ui-label font-medium text-accent transition-colors hover:bg-accent-soft">
          进入专题 <IconArrowRight size={15} />
        </IntentLink>
      </div>
    </article>
  );
}

function AnnualYearView({ year }: { year: AnnualYearGroup }) {
  const overview = year.cards.find((card) => card.slug === "overview") ?? year.cards[0];
  const tracks = year.cards.filter((card) => card.slug !== overview?.slug);
  if (!overview) return null;

  return (
    <>
      <OverviewFeature year={year} card={overview} />
      {tracks.length > 0 && (
        <section aria-labelledby="annual-tracks-title" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="annual-tracks-title" className="text-ui-heading-lg font-semibold text-ink">按业务线继续阅读</h2>
              <p className="mt-1.5 text-ui-label leading-relaxed text-ink-3">分别查看广告媒体经营与车站商业的事件、案例和经营主体路径</p>
            </div>
            <span className="num text-ui-caption text-ink-4">{tracks.length} 个专题</span>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">{tracks.map((card) => <TrackCard key={card.slug} card={card} />)}</div>
        </section>
      )}
      <footer className="mt-8 border-t border-line pt-4 text-ui-caption leading-[1.75] text-ink-4">
        <p>{year.windowLabel} · 数据截至 {year.asOfDate}</p>
        <p className="mt-1">年度观察基于公开行业事件与原始材料，证据层级、阶段定义与统计边界详见各篇报告</p>
      </footer>
    </>
  );
}

export function AnnualIndex({ data }: { data: AnnualIndexResponse }) {
  const [selectedYear, setSelectedYear] = useState(data.years[0]?.year ?? data.currentYear);
  const year = data.years.find((item) => item.year === selectedYear) ?? data.years[0];

  return (
    <div className="mx-auto w-full max-w-[1120px] pb-12">
      <PhoneBar title="年度观察" />
      <header className="border-b border-line pb-5 pt-3 lg:pt-1">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="max-w-[720px]">
            <p className="text-ui-caption font-semibold text-accent">城轨行业年度档案</p>
            <h1 data-page-title="" className="mt-1.5 text-ui-heading-lg font-semibold leading-tight text-ink lg:text-ui-title-2">年度观察</h1>
            <p className="mt-2 text-ui-body-sm leading-[1.75] text-ink-3">从全年行业事件、城市动态与经营主体路径中，理解线网建设、广告经营与车站商业</p>
          </div>
          {data.years.length > 1 && (
            <PillTabs size="sm" layoutId="annual-index-year" label="选择观察年份" active={String(year?.year ?? selectedYear)} onSelect={(key) => setSelectedYear(Number(key))} items={data.years.map((item) => ({ key: String(item.year), label: `${item.year} 年` }))} />
          )}
        </div>
      </header>

      {year ? <AnnualYearView key={year.year} year={year} /> : (
        <div className="card mt-6 rounded-sheet"><EmptyState title="年度观察正在整理">达到统计条件后，这里会呈现年度总览与专题观察</EmptyState></div>
      )}
    </div>
  );
}

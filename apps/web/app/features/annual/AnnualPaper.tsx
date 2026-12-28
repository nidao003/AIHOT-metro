import { useEffect, useState } from "react";
import { ANNUAL_REPORT_REGION_FILTERS, annualRegionFilterLabel, type AnnualAreaFilter, type AnnualDetailResponse, type AnnualRegionFilter } from "@aihot/contracts/annual";
import { SITE } from "@aihot/site";
import { Kicker } from "../../components/ui/Kicker";
import { IntentLink } from "../../components/ui/IntentLink";
import { SectionPage } from "../report/ReportPaper";
import { IconArrowLeft, IconArrowRight } from "../../components/icons";
import { Link } from "../../lib/link";
import { scrollBehavior, scrollToAnchor, useCurrentSection } from "../../lib/motion";
import { foldTo } from "../../lib/disclosure";
import { formatCount } from "../../lib/format";
import { PillTabs } from "../../components/ui/Tabs";
import { ANNUAL_OUTLINE, annualDetailPath } from "./AnnualLayout";
import {
  AnnualArchiveScanner,
  AnnualDisclosure,
  BenchmarkView,
  DimensionBars,
  EvidenceAndFooterView,
  MonthlyChart,
  OperatingFrameworkView,
} from "./AnnualVisuals";
import { AnnualResearchView } from "./AnnualResearch";
import {
  AnnualCaseExplorer,
  AnnualExpertPerspective,
  AnnualFeaturedEvents,
  AnnualRegionalComparisons,
  AnnualSignalGrid,
  AnnualSourceIndex,
  PlaceWatchSection,
} from "./AnnualIndustry";

const SECTION_IDS = ANNUAL_OUTLINE.map((entry) => entry.id);

export function AnnualPaper({ data }: { data: AnnualDetailResponse }) {
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [archiveRegion, setArchiveRegion] = useState<AnnualRegionFilter>(data.region);
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [selectedPlace, setSelectedPlace] = useState("all");
  const [selectedArea, setSelectedArea] = useState<AnnualAreaFilter>("all");
  const [reading, goSection] = useCurrentSection(SECTION_IDS);

  useEffect(() => {
    setSelectedMonth(null);
    setArchiveRegion(data.region);
    setSelectedTopic("all");
    setSelectedPlace("all");
    setSelectedArea("all");
  }, [data.year, data.slug, data.region]);

  const eventMap = new Map(data.industry.events.map((event) => [event.id, event]));
  const featuredEvents = data.industry.featuredEventIds.flatMap((id) => eventMap.get(id) ?? []);
  const featuredReasons = new Map((data.narrative.featuredEvents ?? []).map((item) => [item.eventId, item.reason]));
  const siblings = data.siblingTracks.filter((track) => track.slug !== data.slug);
  const spotlightItems = (data.narrative.mode === "ai" && data.narrative.trends.length > 0
    ? data.narrative.trends.slice(0, 3).map((trend, index) => ({
      key: `trend-${index}`,
      num: String(index + 1).padStart(2, "0"),
      title: trend.title,
      badge: trend.badge,
      topicKey: undefined as string | undefined,
    }))
    : data.industry.themes.slice(0, 3).map((theme, index) => ({
      key: `theme-${theme.key}`,
      num: String(index + 1).padStart(2, "0"),
      title: theme.title,
      badge: undefined as string | undefined,
      topicKey: theme.key as string | undefined,
    })));
  const hasExpertSuggestions = Boolean(data.narrative.expertAssessment || data.narrative.recommendations?.length);
  const selectPlace = (place: string) => {
    setSelectedPlace(place);
    if (place === "all") return;
    const area = data.industry.places.find((item) => item.key === place)?.area;
    if (area) setSelectedArea(area);
  };
  const showTopic = (topic: string) => {
    setSelectedTopic(topic);
    setSelectedPlace("all");
    setSelectedArea("all");
    requestAnimationFrame(() => goSection("s-cases"));
  };
  const showPlace = (place: string) => {
    selectPlace(place);
    setSelectedTopic("all");
    requestAnimationFrame(() => goSection("s-cases"));
  };
  const showArea = (area: AnnualAreaFilter) => {
    setSelectedArea(area);
    setSelectedPlace("all");
    setSelectedTopic("all");
    requestAnimationFrame(() => goSection("s-cases"));
  };
  const filterMonth = (month: number | null) => {
    setSelectedMonth(month);
    if (month !== null) requestAnimationFrame(() => {
      const panel = document.getElementById("archive-scanner")?.closest("details");
      if (panel) foldTo(panel, true);
      requestAnimationFrame(() => scrollToAnchor("archive-scanner"));
    });
  };

  return (
    <article className="@container pb-6 [overflow-wrap:anywhere]">
      <header className="pt-4 lg:pt-0">
        <div className="flex items-center justify-between gap-4 text-ui-caption text-ink-4">
          <span>城轨 · 行业年度观察</span>
          <span>{data.finalized ? "全年已定格" : `截至 ${data.asOfDate}`}</span>
        </div>

        <div className="py-4">
          <p className="mb-2 text-ui-label font-medium text-accent">{data.shortName}</p>
          <h1 data-page-title="" className="text-ui-title-5 font-semibold leading-[1.15] tracking-[-0.02em] text-ink [text-wrap:balance] @[640px]:text-ui-title-6 @[1040px]:text-ui-display-5">
            {data.title}
          </h1>
          <p className="mt-2.5 max-w-[44em] text-ui-label leading-[1.7] text-ink-3">{data.tagline}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-caption text-ink-4">
            <span className="num">{data.windowLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="num">{formatCount(data.kpis.totalArticles)} 条公开动态 · {formatCount(data.kpis.sourcesCount)} 个来源</span>
            <span aria-hidden="true">·</span>
            <span>{data.narrative.mode === "ai" ? "AI 辅助综述" : "结构化综述"} · 独立第三方观察</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-line py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="shrink-0 text-ui-caption font-medium text-ink-3">报告区域</span>
            <PillTabs
              size="sm"
              variant="soft"
              layoutId="annual-report-regions"
              label="选择年报区域"
              active={data.region}
              items={ANNUAL_REPORT_REGION_FILTERS.map((region) => ({
                key: region,
                label: annualRegionFilterLabel(region),
                to: annualDetailPath(data.year, data.slug, region),
                resetScroll: true,
                prefetchOnPress: true,
              }))}
            />
          </div>
          <span className="text-ui-caption-sm text-ink-4">切换后重算统计与案例</span>
        </div>

        <nav aria-label="年度核心议题" className="scrollbar-none flex items-center gap-x-5 overflow-x-auto whitespace-nowrap border-b border-line-strong py-2">
          <span className="shrink-0 text-ui-caption font-medium text-ink-3">年度议题</span>
          {data.industry.themes.slice(0, 5).map((theme) => (
            <button key={theme.key} type="button" onClick={() => showTopic(theme.key)} className="min-h-9 shrink-0 text-ui-body-sm font-medium text-ink-2 transition-colors hover:text-accent">
              {theme.title}
            </button>
          ))}
        </nav>
      </header>

      <div className="bleed sticky top-[var(--bar-h)] z-20 mt-2 bg-bg/95 py-1 backdrop-blur-md lg:mx-0 lg:px-0 side:hidden">
        <PillTabs
          size="sm"
          variant="underline"
          layoutId="annual-sections"
          label="年度报告章节导航"
          active={reading ?? "annual-start"}
          onSelect={goSection}
          items={ANNUAL_OUTLINE.map((entry) => ({ key: entry.id, label: entry.text }))}
        />
      </div>

      <section id="annual-start" aria-label="年度导读" className="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8 py-5 @[880px]:py-6">
        <div className="overflow-hidden rounded-sheet border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="grid @[880px]:grid-cols-[minmax(0,1fr)_292px]">
            <div className="border-t-[3px] border-t-accent p-5 @[880px]:border-l-[3px] @[880px]:border-t-0 @[880px]:border-l-accent @[880px]:p-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <Kicker>年度核心判断</Kicker>
                <span className="inline-flex h-5 items-center rounded-full bg-accent-soft px-2 text-ui-caption-sm font-medium text-accent">
                  {data.narrative.mode === "ai" ? "AI 综述" : "结构化综述"}
                </span>
              </div>
              <h2 className="mt-3 max-w-[26em] text-ui-title-2 font-bold leading-[1.35] tracking-[-0.02em] text-ink [text-wrap:balance] @[880px]:text-ui-title-4">{data.narrative.thesis}</h2>
              <p className="mt-3.5 max-w-[46em] text-ui-body-lg leading-[1.85] text-ink-2 [text-wrap:pretty]">{data.narrative.executiveSummary}</p>
              <p className="mt-5 border-t border-line-soft pt-3 text-ui-caption leading-[1.65] text-ink-4">
                范围：{annualRegionFilterLabel(data.region)} · 案例可回查原文与事件链
              </p>
            </div>
            <aside className="flex flex-col justify-between border-t border-line bg-accent-softer/70 p-5 @[880px]:border-l @[880px]:border-t-0 @[880px]:p-6">
              <div>
                <Kicker>本篇必看速览</Kicker>
                <ol className="mt-3 divide-y divide-line-soft">
                  {spotlightItems.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => (item.topicKey ? showTopic(item.topicKey) : goSection("s-signals"))}
                        className="group flex w-full items-start gap-3 py-3 text-left transition-colors hover:text-accent"
                      >
                        <span className="num shrink-0 pt-0.5 text-ui-label font-bold text-accent">{item.num}</span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block text-ui-body-sm font-semibold leading-[1.45] text-ink transition-colors group-hover:text-accent">{item.title}</span>
                          {item.badge && <span className="mt-0.5 block text-ui-caption-sm text-ink-4">{item.badge}</span>}
                        </span>
                        <IconArrowRight size={14} className="mt-1 shrink-0 text-ink-4 transition-colors group-hover:text-accent" />
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
              {hasExpertSuggestions && (
                <button
                  type="button"
                  onClick={() => goSection("s-expert")}
                  className="mt-3 inline-flex min-h-10 items-center justify-between gap-2 border-t border-line-soft pt-3 text-ui-label font-medium text-amber-ink transition-colors hover:text-accent"
                >
                  <span>跳至核心判断与行动建议</span>
                  <IconArrowRight size={14} />
                </button>
              )}
            </aside>
          </div>
        </div>
        <AnnualFeaturedEvents events={featuredEvents} reasons={featuredReasons} />
      </section>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-signals" no={1} label="年度信号">
        <AnnualSignalGrid
          themes={data.industry.themes}
          events={data.industry.events}
          trends={data.narrative.mode === "ai" ? data.narrative.trends : []}
          onSelectTopic={showTopic}
        />
        <AnnualExpertPerspective
          assessment={data.narrative.expertAssessment}
          recommendations={data.narrative.recommendations}
          observedSignals={data.narrative.mode === "ai" ? data.narrative.observedSignals : []}
          events={data.industry.events}
        />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-research" no={2} label={data.industry.research.title}>
        <p className="max-w-[56em] pt-4 text-ui-body-sm leading-[1.75] text-ink-3">围绕精选项目拆解业态结构、代表图文案例与全年推进时间线。</p>
        <AnnualResearchView key={`${data.year}-${data.slug}-${data.region}`} research={data.industry.research} events={data.industry.events} />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-cities" no={3} label="城市观察">
        <p className="max-w-[52em] pt-4 text-ui-body-sm leading-[1.75] text-ink-3">先看海内外跨区域路径差异，再按片区与城市下钻具体项目动态。</p>
        <AnnualRegionalComparisons comparisons={data.narrative.mode === "ai" ? data.narrative.regionalComparisons : []} />
        <PlaceWatchSection key={`${data.year}-${data.slug}-${data.region}`} places={data.industry.places} events={data.industry.events} onFilterPlace={showPlace} onFilterArea={showArea} />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-cases" no={4} label="案例索引">
        <p className="max-w-[54em] pt-4 text-ui-body-sm leading-[1.75] text-ink-3">按片区、月份、城市、议题与证据等级快速检索年度项目事件链。</p>
        <AnnualCaseExplorer
          key={`${data.year}-${data.slug}-${data.region}`}
          events={data.industry.events}
          themes={data.industry.themes}
          places={data.industry.places}
          topic={selectedTopic}
          place={selectedPlace}
          area={selectedArea}
          onTopicChange={setSelectedTopic}
          onPlaceChange={selectPlace}
          onAreaChange={(nextArea) => {
            setSelectedArea(nextArea);
            setSelectedPlace("all");
          }}
        />

        <AnnualDisclosure label="全部年度动态检索" note="按单篇报道查询" className="border-b border-line">
          <div id="archive-scanner" className="scroll-mt-[calc(var(--bar-h)+64px)] border-t border-line pt-4">
            <p className="mb-4 text-ui-caption leading-relaxed text-ink-4">此检索以单篇报道为单位，用于回查项目之外的全部年度样本；不与上方项目事件数混用。</p>
            <AnnualArchiveScanner
              key={`${data.year}-${data.slug}-${data.region}`}
              year={data.year}
              slug={data.slug}
              region={archiveRegion}
              month={selectedMonth}
              onRegionChange={setArchiveRegion}
              onMonthChange={setSelectedMonth}
            />
          </div>
        </AnnualDisclosure>
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-framework" no={5} label="经营体系">
        <div className="border-b border-line py-6">
          <Kicker>年度案例分析框架</Kicker>
          <h3 className="mt-3 max-w-[30em] text-ui-title-2 font-semibold leading-[1.4] tracking-[-0.02em] text-ink [text-wrap:balance]">{data.headline}</h3>
          <blockquote className="mt-5 max-w-[52em] border-l-2 border-accent py-1 pl-5 text-ui-body leading-[1.8] text-ink-2">{data.pullQuote}</blockquote>
        </div>
        <OperatingFrameworkView framework={data.framework} events={data.industry.events} />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-benchmark" no={6} label="路径对标">
        <BenchmarkView benchmark={data.benchmark} events={data.industry.events} />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-evidence" no={7} label="证据与口径">
        <EvidenceAndFooterView thirdPartyStatement={data.thirdPartyStatement} boundaries={data.narrative.boundaries} />
        <AnnualSourceIndex sources={data.industry.sources} events={data.industry.events} />

        <AnnualDisclosure label="统计附录：报道结构与月度分布" note="只描述样本口径" className="border-b border-line">
          <div className="border-t border-line pt-2">
            <DimensionBars groups={data.dimensions} />
            <MonthlyChart monthly={data.monthly} selectedMonth={selectedMonth} onSelectMonth={filterMonth} />
          </div>
        </AnnualDisclosure>

        {data.monthlyReports.length > 0 && (
          <AnnualDisclosure label="月度研究回顾" note={`${data.monthlyReports.length} 期`} className="border-b border-line">
            <div className="grid border-t border-line @[760px]:grid-cols-2">
              {data.monthlyReports.map((report, index) => (
                <IntentLink key={report.key} to={`/monthly/${report.key}`} className={`group py-4 ${index % 2 === 0 ? "@[760px]:pr-8" : "border-t border-line @[760px]:border-l @[760px]:border-t-0 @[760px]:pl-8"}`}>
                  <div className="flex items-center justify-between text-ui-caption text-ink-4"><span className="font-medium text-accent">{report.label}</span><span className="num">第 {report.issueNumber} 期</span></div>
                  <p className="mt-1.5 text-ui-body-sm font-semibold leading-snug text-ink transition-colors group-hover:text-accent">{report.title ?? `${data.year} 年 ${Number(report.key.slice(5, 7))} 月城轨月报`}</p>
                </IntentLink>
              ))}
            </div>
          </AnnualDisclosure>
        )}
      </SectionPage>

      <nav aria-label="同年度其他观察" className={`mt-12 grid border-y border-line-strong ${siblings.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
        {siblings.map((sibling, index) => (
          <Link key={sibling.slug} to={annualDetailPath(data.year, sibling.slug, data.region)} className={`group flex min-w-0 flex-col py-6 ${index === 0 ? "pr-5 @[880px]:pr-10" : "items-end border-l border-line pl-5 text-right @[880px]:pl-10"}`}>
            <span className="inline-flex items-center gap-1 text-ui-caption text-ink-4">{index === 0 ? <IconArrowLeft size={13} /> : null}{sibling.shortName}{index > 0 ? <IconArrowRight size={13} /> : null}</span>
            <span className="mt-2.5 line-clamp-2 text-ui-body-lg font-semibold leading-[1.5] text-ink transition-colors group-hover:text-accent">{sibling.title}</span>
            <span className="mt-2 text-ui-caption text-ink-4">阅读专题</span>
          </Link>
        ))}
      </nav>

      <footer className="py-9 text-center">
        <div className="text-ui-label font-medium text-ink-4">（本篇完）</div>
        <p className="mt-3 text-ui-caption leading-relaxed text-ink-4">{SITE.name} 年度观察为独立第三方行业信息聚合与结构化分析</p>
        <div className="mt-4 flex items-center justify-center gap-5 text-ui-label font-medium">
          <Link to="/annual" className="text-accent transition-colors hover:text-accent-ink">返回年度观察首页</Link>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })} className="text-ink-3 transition-colors hover:text-accent">返回顶部</button>
        </div>
      </footer>
    </article>
  );
}

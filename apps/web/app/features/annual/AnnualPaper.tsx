import { lazy, Suspense, useEffect, useState } from "react";
import {
  ANNUAL_REPORT_REGION_FILTERS,
  ANNUAL_SAMPLE_COVERAGE_NOTE,
  ANNUAL_REGION_SCOPE_NOTE,
  ANNUAL_THIRD_PARTY_SHORT,
  ANNUAL_TRACK_LIST,
  ANNUAL_TRACKS,
  annualRegionFilterLabel,
  type AnnualAreaFilter,
  type AnnualDetailResponse,
  type AnnualRegionFilter,
} from "@aihot/contracts/annual";
import { SITE } from "@aihot/site";
import { Kicker } from "../../components/ui/Kicker";
import { IntentLink } from "../../components/ui/IntentLink";
import { SectionPage } from "../report/ReportPaper";
import { IconArrowRight, IconShare } from "../../components/icons";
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

const PosterSheet = lazy(() => import("../item/PosterSheet"));

export function AnnualPaper({ data }: { data: AnnualDetailResponse }) {
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [archiveRegion, setArchiveRegion] = useState<AnnualRegionFilter>(data.region);
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [selectedPlace, setSelectedPlace] = useState("all");
  const [selectedArea, setSelectedArea] = useState<AnnualAreaFilter>("all");
  const [caseFilter, setCaseFilter] = useState<{ ids: string[]; label: string } | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const [posterRequested, setPosterRequested] = useState(false);

  const hasExpertSuggestions = Boolean(data.narrative.expertAssessment || data.narrative.recommendations?.length);
  const outline = hasExpertSuggestions ? ANNUAL_OUTLINE : ANNUAL_OUTLINE.filter((entry) => entry.id !== "s-expert");
  const [reading, goSection] = useCurrentSection(outline.map((entry) => entry.id));

  useEffect(() => {
    setSelectedMonth(null);
    setArchiveRegion(data.region);
    setSelectedTopic("all");
    setSelectedPlace("all");
    setSelectedArea("all");
    setCaseFilter(null);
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
      caseIds: trend.caseIds as string[] | undefined,
    }))
    : data.industry.themes.slice(0, 3).map((theme, index) => ({
      key: `theme-${theme.key}`,
      num: String(index + 1).padStart(2, "0"),
      title: theme.title,
      badge: undefined as string | undefined,
      caseIds: theme.eventIds as string[] | undefined,
    })));

  const showCaseFilter = (ids: string[], label: string) => {
    if (!ids.length) return;
    setCaseFilter({ ids, label });
    setSelectedTopic("all");
    setSelectedPlace("all");
    setSelectedArea("all");
    requestAnimationFrame(() => goSection("s-cases"));
  };
  const selectPlace = (place: string) => {
    setSelectedPlace(place);
    if (place === "all") return;
    const area = data.industry.places.find((item) => item.key === place)?.area;
    if (area) setSelectedArea(area);
  };
  const showTopic = (topic: string) => {
    setCaseFilter(null);
    setSelectedTopic(topic);
    setSelectedPlace("all");
    setSelectedArea("all");
    requestAnimationFrame(() => goSection("s-cases"));
  };
  const showPlace = (place: string) => {
    setCaseFilter(null);
    selectPlace(place);
    setSelectedTopic("all");
    requestAnimationFrame(() => goSection("s-cases"));
  };
  const showArea = (area: AnnualAreaFilter) => {
    setCaseFilter(null);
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

  const openPoster = () => {
    setPosterRequested(true);
    setPosterOpen(true);
  };

  const topicBarItems = data.narrative.mode === "ai" && data.narrative.trends.length > 0
    ? data.narrative.trends.map((trend, index) => ({
      key: `trend-${index}`,
      title: trend.title,
      action: () => showCaseFilter(trend.caseIds, trend.title),
    }))
    : data.industry.themes.map((theme) => ({
      key: theme.key,
      title: theme.title,
      action: () => showTopic(theme.key),
    }));

  return (
    <article className="@container pb-6 [overflow-wrap:anywhere]">
      <header className="pt-4 lg:pt-0">
        <div className="flex items-center justify-between gap-4 text-ui-caption text-ink-4">
          <span>城轨 · 行业年度观察</span>
          <span className="shrink-0">{data.finalized ? "全年已定格" : `截至 ${data.asOfDate}`}</span>
        </div>

        <div className="py-4">
          <p className="mb-2 text-ui-label font-medium text-accent">{data.shortName}</p>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 data-page-title="" className="min-w-0 flex-1 text-ui-title-5 font-semibold leading-[1.15] tracking-[-0.02em] text-ink [text-wrap:balance] @[640px]:text-ui-title-6 @[1040px]:text-ui-display-5">
              {data.title}
            </h1>
            <button
              type="button"
              onClick={openPoster}
              className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-4 text-ui-label font-medium text-accent transition-colors hover:border-accent hover:bg-accent-soft"
            >
              <IconShare size={15} /> 生成分享海报
            </button>
          </div>
          <p className="mt-2.5 max-w-[48em] text-ui-label leading-[1.7] text-ink-3">{data.tagline}</p>
          <div className="mt-3 flex flex-col gap-1.5 text-ui-caption text-ink-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="num">{data.windowLabel}</span>
              <span className="num whitespace-nowrap">共 {formatCount(data.kpis.totalArticles)} 条分析样本</span>
              <span className="num whitespace-nowrap">{formatCount(data.kpis.sourcesCount)} 个公开来源</span>
            </div>
            <p className="leading-relaxed">
              {data.narrative.mode === "ai"
                ? "基于垂域大模型和数据库的 AI 自动生成 · 第三方客观观察"
                : "基于行业数据库的结构化整理 · 客观口径呈现"}
            </p>
          </div>
        </div>

        <nav aria-label="本系列三篇专题" className="mb-4 rounded-sheet border border-line bg-surface p-3">
          <div className="flex items-center justify-between px-1 pb-2">
            <span className="text-ui-caption font-medium text-ink-3">本系列 3 篇专题（可并列阅读）</span>
            <span className="text-ui-caption-sm text-ink-4">非前后翻页</span>
          </div>
          <div className="grid gap-2.5 @[720px]:grid-cols-3">
            {ANNUAL_TRACK_LIST.map((track) => {
              const current = track.slug === data.slug;
              const title = track.nameForYear(data.year);
              const to = annualDetailPath(data.year, track.slug, data.region);
              if (current) {
                return (
                  <div key={track.slug} aria-current="page" className="flex flex-col justify-between rounded-card border-2 border-accent bg-accent-soft/60 p-3.5">
                    <div>
                      <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-ui-caption-sm font-medium text-accent-contrast">当前阅读</span>
                      <p className="mt-2 text-ui-body font-semibold text-ink">{title}</p>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-ui-caption leading-[1.6] text-ink-3">{track.shortName}</p>
                  </div>
                );
              }
              return (
                <IntentLink
                  key={track.slug}
                  to={to}
                  className="group flex flex-col justify-between rounded-card border border-line bg-bg p-3.5 transition-colors hover:border-accent hover:bg-accent-soft/30"
                >
                  <div>
                    <span className="text-ui-caption-sm font-medium text-ink-4">并列专题</span>
                    <p className="mt-1.5 text-ui-body font-semibold text-ink transition-colors group-hover:text-accent">{title}</p>
                  </div>
                  <span className="mt-2 inline-flex items-center gap-1 text-ui-caption font-medium text-accent">进入专题 <IconArrowRight size={13} /></span>
                </IntentLink>
              );
            })}
          </div>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-line py-2.5">
          <div className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <span className="shrink-0 text-ui-caption font-medium text-ink-3">报告区域</span>
            <div className="min-w-0 max-w-full flex-1">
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
          </div>
          <span className="text-ui-caption-sm text-ink-4">{ANNUAL_REGION_SCOPE_NOTE} · 切换后重算统计与案例</span>
        </div>

        <nav aria-label="年度核心议题" className="scrollbar-none flex items-center gap-x-5 overflow-x-auto whitespace-nowrap border-b border-line-strong py-2">
          <span className="shrink-0 text-ui-caption font-medium text-ink-3">年度议题</span>
          {topicBarItems.map((item) => (
            <button key={item.key} type="button" onClick={item.action} className="min-h-9 shrink-0 text-ui-body-sm font-medium text-ink-2 transition-colors hover:text-accent">
              {item.title}
            </button>
          ))}
        </nav>
      </header>

      <div className="bleed scrollbar-none sticky top-[var(--bar-h)] z-20 mt-2 max-w-full overflow-x-auto bg-bg/95 py-1 backdrop-blur-md lg:mx-0 lg:px-0 side:hidden">
        <PillTabs
          size="sm"
          variant="underline"
          layoutId="annual-sections"
          label="年度报告章节导航"
          active={reading ?? "annual-start"}
          onSelect={goSection}
          items={outline.map((entry) => ({ key: entry.id, label: entry.text }))}
        />
      </div>

      <section id="annual-start" aria-label="年度导读" className="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8 py-5 @[880px]:py-6">
        <div className="overflow-hidden rounded-sheet border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="grid @[880px]:grid-cols-[minmax(0,1fr)_292px]">
            <div className="border-t-[3px] border-t-accent p-5 @[880px]:border-l-[3px] @[880px]:border-t-0 @[880px]:border-l-accent @[880px]:p-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <Kicker>年度主线观察</Kicker>
                <span className="inline-flex h-5 items-center rounded-full bg-accent-soft px-2 text-ui-caption-sm font-medium text-accent">
                  {data.narrative.mode === "ai" ? "AI 自动生成" : "结构化整理"}
                </span>
              </div>
              <h2 className="mt-3 max-w-[26em] text-ui-title-2 font-bold leading-[1.35] tracking-[-0.02em] text-ink [text-wrap:balance] @[880px]:text-ui-title-4">{data.narrative.thesis}</h2>
              <p className="mt-3.5 max-w-[46em] text-ui-body-lg leading-[1.85] text-ink-2 [text-wrap:pretty]">{data.narrative.executiveSummary}</p>
              <p className="mt-5 border-t border-line-soft pt-3 text-ui-caption leading-[1.65] text-ink-4">
                范围：{annualRegionFilterLabel(data.region)} · 常规招标与比选程序不计入样本 · 案例可回查原文与事件链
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
                        onClick={() => item.caseIds?.length ? showCaseFilter(item.caseIds, item.title) : goSection("s-signals")}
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
                  <span>跳至谨慎判断与观察建议</span>
                  <IconArrowRight size={14} />
                </button>
              )}
            </aside>
          </div>
        </div>
        <p className="mt-3 text-ui-caption leading-relaxed text-ink-4">{ANNUAL_THIRD_PARTY_SHORT}</p>
        <AnnualFeaturedEvents events={featuredEvents} reasons={featuredReasons} />
        <p className="mt-3 text-ui-caption text-ink-4">代表事件按事件主体层级、经营相关度、阶段进展与公开材料完整度综合遴选，非单纯按发布时间排序。</p>
      </section>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-signals" no={1} label="年度信号">
        <AnnualSignalGrid
          themes={data.industry.themes}
          events={data.industry.events}
          trends={data.narrative.mode === "ai" ? data.narrative.trends : []}
          onSelectTopic={showTopic}
          onSelectCases={showCaseFilter}
        />
        <AnnualExpertPerspective
          assessment={data.narrative.expertAssessment}
          recommendations={data.narrative.recommendations}
          observedSignals={data.narrative.mode === "ai" ? data.narrative.observedSignals : []}
          events={data.industry.events}
        />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-research" no={2} label="年度事件研究">
        <p className="max-w-[56em] pt-4 text-ui-body-sm leading-[1.75] text-ink-3">围绕精选事件拆解业态结构、代表图文案例与全年推进时间线。</p>
        <AnnualResearchView key={`${data.year}-${data.slug}-${data.region}`} research={data.industry.research} events={data.industry.events} />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-cities" no={3} label="城市观察">
        <p className="max-w-[52em] pt-4 text-ui-body-sm leading-[1.75] text-ink-3">先看跨区域路径差异，再按片区与城市下钻具体事件动态。</p>
        <AnnualRegionalComparisons comparisons={data.narrative.mode === "ai" ? data.narrative.regionalComparisons : []} />
        <PlaceWatchSection key={`${data.year}-${data.slug}-${data.region}`} places={data.industry.places} events={data.industry.events} onFilterPlace={showPlace} onFilterArea={showArea} />
      </SectionPage>

      <SectionPage anchorClassName="scroll-mt-[calc(var(--bar-h)+64px)] side:scroll-mt-8" id="s-cases" no={4} label="案例索引">
        <p className="max-w-[54em] pt-4 text-ui-body-sm leading-[1.75] text-ink-3">按片区、城市、议题或上方信号的关联事件集快速检索年度事件链。</p>
        <AnnualCaseExplorer
          key={`${data.year}-${data.slug}-${data.region}`}
          events={data.industry.events}
          themes={data.industry.themes}
          places={data.industry.places}
          topic={selectedTopic}
          place={selectedPlace}
          area={selectedArea}
          onTopicChange={(next) => { setCaseFilter(null); setSelectedTopic(next); }}
          onPlaceChange={(next) => { setCaseFilter(null); selectPlace(next); }}
          onAreaChange={(nextArea) => {
            setCaseFilter(null);
            setSelectedArea(nextArea);
            setSelectedPlace("all");
          }}
          caseIds={caseFilter?.ids ?? null}
          caseFilterLabel={caseFilter?.label ?? null}
          onClearCaseFilter={() => setCaseFilter(null)}
          regionLabelText={annualRegionFilterLabel(data.region)}
        />

        <AnnualDisclosure label="全部年度动态检索" note="按单篇报道查询" className="border-b border-line">
          <div id="archive-scanner" className="scroll-mt-[calc(var(--bar-h)+64px)] border-t border-line pt-4">
            <p className="mb-4 text-ui-caption leading-relaxed text-ink-4">此检索以单篇报道为单位，与上方 KPI 采用同一分析样本口径（不含常规招标与比选公告）；如需查询完整招采公告档案，请前往全站「全部动态」。</p>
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
        <p className="mt-3 rounded-card border border-line-soft bg-surface-2/70 px-4 py-3 text-ui-caption leading-[1.7] text-ink-3">{ANNUAL_SAMPLE_COVERAGE_NOTE}</p>
        <AnnualSourceIndex sources={data.industry.sources} events={data.industry.events} />

        <AnnualDisclosure label="统计附录：报道结构与月度分布" note="只描述样本口径" className="border-b border-line">
          <div className="border-t border-line pt-2">
            <DimensionBars groups={data.dimensions} />
            <MonthlyChart monthly={data.monthly} selectedMonth={selectedMonth} onSelectMonth={filterMonth} />
            <p className="mt-2 text-ui-caption leading-relaxed text-ink-4">{ANNUAL_SAMPLE_COVERAGE_NOTE}</p>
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

      <section aria-labelledby="annual-sibling-heading" className="mt-12 border-y border-line-strong py-7">
        <h2 id="annual-sibling-heading" className="text-ui-title-3 font-semibold text-ink">同一年度的另外 {siblings.length} 篇专题报告</h2>
        <p className="mt-1.5 text-ui-caption leading-relaxed text-ink-4">这三篇是并列的年度专题，不是前后翻页；点击卡片进入对应专题完整阅读。</p>
        <div className="mt-4 grid gap-4 @[680px]:grid-cols-2">
          {siblings.map((sibling) => (
            <Link
              key={sibling.slug}
              to={annualDetailPath(data.year, sibling.slug, data.region)}
              className="group flex flex-col justify-between rounded-card border border-line bg-surface p-5 transition-colors hover:border-accent"
            >
              <div>
                <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-ui-caption-sm font-medium text-accent">并列专题</span>
                <p className="mt-3 text-ui-body-lg font-semibold leading-[1.45] text-ink transition-colors group-hover:text-accent">{sibling.title}</p>
                <p className="mt-2 text-ui-caption leading-[1.65] text-ink-3">{ANNUAL_TRACKS[sibling.slug].tagline}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-ui-label font-medium text-accent">进入专题 <IconArrowRight size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="py-9 text-center">
        <div className="text-ui-label font-medium text-ink-4">（本篇完）</div>
        <p className="mt-3 text-ui-caption leading-relaxed text-ink-4">{SITE.name} 年度观察：基于垂域大模型和数据库的 AI 自动生成，作第三方客观观察</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-ui-label font-medium">
          <button type="button" onClick={openPoster} className="text-accent transition-colors hover:text-accent-ink">生成分享海报</button>
          <Link to="/annual" className="text-accent transition-colors hover:text-accent-ink">返回年度观察首页</Link>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })} className="text-ink-3 transition-colors hover:text-accent">返回顶部</button>
        </div>
      </footer>

      {posterRequested && (
        <Suspense fallback={null}>
          <PosterSheet
            id={`annual-${data.year}-${data.slug}`}
            title={data.title}
            srcPath={`/og/annual-poster/${data.year}/${data.slug}.png`}
            open={posterOpen}
            onClose={() => setPosterOpen(false)}
          />
        </Suspense>
      )}
    </article>
  );
}

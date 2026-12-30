// Annual reader shell: mirrors ReportLayout/ReportNav with a sticky left archive + section outline sidebar
// flush against the site navigation on wide desktops, and pill track switch + outline sheet on narrower screens.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ANNUAL_DEFAULT_REGION, type AnnualArchiveYear, type AnnualRegionFilter, type AnnualSlug } from "@aihot/contracts/annual";
import { PillTabs } from "../../components/ui/Tabs";
import { IntentLink } from "../../components/ui/IntentLink";
import { BarButton, PhoneBar } from "../../components/shell/PhoneBar";
import { OutlineSheet, type OutlineEntry } from "../../components/ui/OutlineSheet";
import { IconChevronRight, IconList } from "../../components/icons";
import { foldTo } from "../../lib/disclosure";
import { useCurrentSection } from "../../lib/motion";

export const ANNUAL_OUTLINE: OutlineEntry[] = [
  { id: "annual-start", mark: "00", text: "年度导读", level: 2 },
  { id: "s-signals", mark: "01", text: "年度信号", level: 2 },
  { id: "s-expert", mark: "", text: "谨慎判断与观察建议", level: 3 },
  { id: "s-research", mark: "02", text: "年度事件研究", level: 2 },
  { id: "s-cities", mark: "03", text: "城市观察", level: 2 },
  { id: "s-cases", mark: "04", text: "案例索引", level: 2 },
  { id: "s-framework", mark: "05", text: "经营体系", level: 2 },
  { id: "s-benchmark", mark: "06", text: "路径对标", level: 2 },
  { id: "s-evidence", mark: "07", text: "证据与口径", level: 2 },
];

const TRACK_BADGE: Record<AnnualSlug, { num: string; short: string }> = {
  overview: { num: "01", short: "总览" },
  business: { num: "02", short: "广告" },
  commercial: { num: "03", short: "商业" },
};

export function annualDetailPath(year: number, slug: AnnualSlug, region: AnnualRegionFilter) {
  return `/annual/${year}/${slug}${region === ANNUAL_DEFAULT_REGION ? "" : `?region=${region}`}`;
}

const TRACK_ITEMS = (year: number, region: AnnualRegionFilter) => [
  { key: "overview" as AnnualSlug, label: "总览", to: annualDetailPath(year, "overview", region), resetScroll: true, prefetchOnPress: true },
  { key: "business" as AnnualSlug, label: "广告媒体", to: annualDetailPath(year, "business", region), resetScroll: true, prefetchOnPress: true },
  { key: "commercial" as AnnualSlug, label: "车站商业", to: annualDetailPath(year, "commercial", region), resetScroll: true, prefetchOnPress: true },
];

function AnnualTrackSwitch({ year, slug, region, phone = false, layoutId }: {
  year: number;
  slug: AnnualSlug;
  region: AnnualRegionFilter;
  phone?: boolean;
  layoutId: string;
}) {
  return (
    <PillTabs
      fill={!phone}
      size={phone ? "sm" : "md"}
      layoutId={layoutId}
      label="切换总览、经营观察、车站商业"
      active={slug}
      items={TRACK_ITEMS(year, region)}
    />
  );
}

function AnnualArchiveGroup({ entry, currentYear, slug, region, initiallyOpen }: {
  entry: AnnualArchiveYear;
  currentYear: number;
  slug: AnnualSlug;
  region: AnnualRegionFilter;
  initiallyOpen: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const fold = useRef<HTMLDetailsElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) first.current = false;
    else foldTo(fold.current, initiallyOpen);
  }, [initiallyOpen]);

  return (
    <details ref={fold} open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="disclosure group/month border-b border-line">
      <summary className="flex h-11 items-center gap-1.5 pl-1 pr-1.5 text-ui-label text-ink transition-colors hover:text-accent">
        <IconChevronRight size={14} className="text-ink-4 turn group-open/month:rotate-90" />
        <span className="flex-1 font-semibold">{entry.year} 年</span>
        <span className="num text-ui-caption-md text-ink-4">{entry.finalized ? "已定格" : "更新中"}</span>
      </summary>
      <ul className="space-y-0.5 pb-3">
        {entry.tracks.map((track) => {
          const on = entry.year === currentYear && track.slug === slug;
          const badge = TRACK_BADGE[track.slug];
          return (
            <li key={track.slug}>
              <IntentLink
                to={annualDetailPath(entry.year, track.slug, region)}
                aria-current={on ? "page" : undefined}
                title={track.title}
                className={`group flex gap-3 rounded-tile py-2.5 pl-2.5 pr-2 transition-colors ${on ? "bg-accent-soft" : "hover:bg-bg-sunk"}`}
              >
                <span className="flex w-8 shrink-0 flex-col items-center">
                  <span className={`num text-ui-heading-md font-black leading-none tracking-[-0.03em] ${on ? "text-accent" : "text-ink"}`}>{badge.num}</span>
                  <span className="mt-1 whitespace-nowrap text-ui-micro-7 leading-none text-ink-4">{badge.short}</span>
                </span>
                <span className={`line-clamp-2 min-w-0 text-ui-caption-lg leading-[18px] transition-colors ${on ? "font-semibold text-ink" : "text-ink-2 group-hover:text-ink"}`}>
                  {track.title}
                </span>
              </IntentLink>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function AnnualSidebar({ year, slug, region, archive, outline }: {
  year: number;
  slug: AnnualSlug;
  region: AnnualRegionFilter;
  archive: AnnualArchiveYear[];
  outline: OutlineEntry[];
}) {
  const [reading, goSection] = useCurrentSection(outline.map((entry) => entry.id));
  const activeId = reading ?? "annual-start";

  return (
    <aside className="sticky top-0 hidden h-dvh w-[280px] shrink-0 flex-col border-r border-line bg-[color-mix(in_srgb,var(--sidebar)_50%,var(--surface))] pl-5 pr-3 side:flex dark:bg-[color-mix(in_srgb,var(--sidebar)_50%,var(--bg))]">
      <div className="pb-4 pt-8">
        <AnnualTrackSwitch year={year} slug={slug} region={region} layoutId="annual-track-sidebar" />
      </div>
      <div className="scrollbar-thin -mr-3 flex-1 overflow-y-auto pb-6 pr-3">
        <div className="border-b border-line-strong pb-2 pl-1 text-ui-caption-md font-semibold tracking-[0.3em] text-ink">年度档案</div>
        <nav aria-label="年度档案">
          {archive.map((entry) => (
            <AnnualArchiveGroup
              key={entry.year}
              entry={entry}
              currentYear={year}
              slug={slug}
              region={region}
              initiallyOpen={entry.year === year}
            />
          ))}
        </nav>

        <div className="mt-5 border-b border-line-strong pb-2 pl-1 text-ui-caption-md font-semibold tracking-[0.3em] text-ink">本篇目录</div>
        <nav aria-label="本篇目录" className="pt-2">
          <ul className="space-y-0.5">
            {outline.map((entry) => {
              const on = activeId === entry.id;
              const sub = entry.level > 2;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => goSection(entry.id)}
                    aria-current={on ? "location" : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-tile ${sub ? "pl-8 pr-2.5 py-1.5 text-ui-caption" : "px-2.5 py-2 text-ui-caption-lg"} text-left transition-colors ${on ? "bg-accent-soft font-semibold text-ink" : "text-ink-2 hover:bg-bg-sunk hover:text-ink"}`}
                  >
                    {!sub && <span className={`num w-5 shrink-0 text-ui-caption-md font-semibold ${on ? "text-accent" : "text-ink-4"}`}>{entry.mark}</span>}
                    <span className="min-w-0 truncate">{entry.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </aside>
  );
}

export function AnnualLayout({ year, slug, region, archive, hasExpert = true, children }: {
  year: number;
  slug: AnnualSlug;
  region: AnnualRegionFilter;
  archive: AnnualArchiveYear[];
  hasExpert?: boolean;
  children: ReactNode;
}) {
  const [outlineOpen, setOutlineOpen] = useState(false);
  const outline = hasExpert ? ANNUAL_OUTLINE : ANNUAL_OUTLINE.filter((entry) => entry.id !== "s-expert");

  return (
    <div className="report-shell lg:-mx-5 lg:-mb-[72px] lg:-mt-6 lg:flex lg:min-h-dvh wide:-mx-7">
      <AnnualSidebar year={year} slug={slug} region={region} archive={archive} outline={outline} />
      <div className="min-w-0 flex-1 pb-6 lg:flex lg:flex-col lg:items-center lg:px-10 lg:pb-16 lg:pt-9">
        <PhoneBar
          center={<AnnualTrackSwitch year={year} slug={slug} region={region} phone layoutId="annual-track-phone" />}
          actions={<BarButton label="本篇目录" onClick={() => setOutlineOpen(true)}><IconList size={21} /></BarButton>}
        />
        <div className="hidden w-full max-w-[1160px] items-center justify-between gap-4 pb-3 lg:flex side:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <AnnualTrackSwitch year={year} slug={slug} region={region} phone layoutId="annual-track-narrow" />
            {archive.length > 1 && (
              <div className="flex items-center gap-1">
                {archive.map((entry) => (
                  <IntentLink
                    key={entry.year}
                    to={annualDetailPath(entry.year, slug, region)}
                    aria-current={entry.year === year ? "page" : undefined}
                    className={`num inline-flex h-9 items-center rounded-control px-2.5 text-ui-caption transition-colors ${entry.year === year ? "bg-bg-sunk font-semibold text-ink" : "text-ink-4 hover:text-accent"}`}
                  >
                    {entry.year} 年
                  </IntentLink>
                ))}
              </div>
            )}
          </div>
          <button type="button" onClick={() => setOutlineOpen(true)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-ui-label font-medium text-ink-3 transition-colors hover:bg-bg-sunk hover:text-ink">
            <IconList size={16} /> 本期目录
          </button>
        </div>

        {archive.length > 1 && (
          <nav aria-label="选择年份" className="scrollbar-none bleed flex gap-2 overflow-x-auto pb-1 pt-1.5 lg:hidden">
            {archive.map((entry) => (
              <IntentLink
                key={entry.year}
                to={annualDetailPath(entry.year, slug, region)}
                aria-current={entry.year === year ? "page" : undefined}
                className={`num inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-ui-label transition-colors ${entry.year === year ? "border-ink bg-ink font-semibold text-bg" : "border-line-strong bg-surface text-ink-2 active:bg-bg-sunk"}`}
              >
                {entry.year} 年
              </IntentLink>
            ))}
          </nav>
        )}

        <OutlineSheet title="本篇目录" open={outlineOpen} onClose={() => setOutlineOpen(false)} outline={outline} />
        <div className="w-full lg:max-w-[1160px]">{children}</div>
      </div>
    </div>
  );
}

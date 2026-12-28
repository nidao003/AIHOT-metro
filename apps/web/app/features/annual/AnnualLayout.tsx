// Annual reader shell: the same single-content-column model as story pages, with track/year switching and a reading outline.
import { useState, type ReactNode } from "react";
import type { AnnualArchiveYear, AnnualRegionFilter, AnnualSlug } from "@aihot/contracts/annual";
import { PillTabs } from "../../components/ui/Tabs";
import { IntentLink } from "../../components/ui/IntentLink";
import { BarButton, PhoneBar } from "../../components/shell/PhoneBar";
import { OutlineSheet, type OutlineEntry } from "../../components/ui/OutlineSheet";
import { IconArrowLeft, IconList } from "../../components/icons";

export const ANNUAL_OUTLINE: OutlineEntry[] = [
  { id: "annual-start", mark: "", text: "年度导读", level: 2 },
  { id: "s-signals", mark: "01", text: "年度信号", level: 2 },
  { id: "s-research", mark: "02", text: "专题研究", level: 2 },
  { id: "s-cities", mark: "03", text: "城市观察", level: 2 },
  { id: "s-cases", mark: "04", text: "案例索引", level: 2 },
  { id: "s-framework", mark: "05", text: "经营体系", level: 2 },
  { id: "s-benchmark", mark: "06", text: "路径对标", level: 2 },
  { id: "s-evidence", mark: "07", text: "证据与口径", level: 2 },
];

export function annualDetailPath(year: number, slug: AnnualSlug, region: AnnualRegionFilter) {
  return `/annual/${year}/${slug}${region === "cn" ? "" : `?region=${region}`}`;
}

const TRACK_ITEMS = (year: number, region: AnnualRegionFilter) => [
  { key: "overview" as AnnualSlug, label: "总览", to: annualDetailPath(year, "overview", region), resetScroll: true, prefetchOnPress: true },
  { key: "business" as AnnualSlug, label: "广告经营", to: annualDetailPath(year, "business", region), resetScroll: true, prefetchOnPress: true },
  { key: "commercial" as AnnualSlug, label: "车站商业", to: annualDetailPath(year, "commercial", region), resetScroll: true, prefetchOnPress: true },
];

function AnnualTrackSwitch({ year, slug, region, phone = false, layoutId }: { year: number; slug: AnnualSlug; region: AnnualRegionFilter; phone?: boolean; layoutId: string }) {
  return (
    <PillTabs
      fill={!phone}
      size={phone ? "sm" : "md"}
      variant="underline"
      layoutId={layoutId}
      label="切换总览、经营观察、车站商业"
      active={slug}
      items={TRACK_ITEMS(year, region)}
    />
  );
}

export function AnnualLayout({ year, slug, region, archive, children }: { year: number; slug: AnnualSlug; region: AnnualRegionFilter; archive: AnnualArchiveYear[]; children: ReactNode }) {
  const [outlineOpen, setOutlineOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-[var(--page-max-reading)] pb-12">
      <PhoneBar
        back={{ to: "/annual", label: "年度" }}
        center={<AnnualTrackSwitch year={year} slug={slug} region={region} phone layoutId="annual-track-phone" />}
        actions={<BarButton label="本期目录" onClick={() => setOutlineOpen(true)}><IconList size={21} /></BarButton>}
      />

      <div className="hidden min-h-12 items-center justify-between gap-4 border-b border-line lg:flex">
        <div className="flex min-w-0 items-center gap-3">
          <IntentLink to="/annual" className="inline-flex h-9 shrink-0 items-center gap-1 rounded-control px-2 text-ui-label text-ink-3 transition-colors hover:bg-bg-sunk hover:text-accent">
            <IconArrowLeft size={15} /> 年度观察
          </IntentLink>
          <AnnualTrackSwitch year={year} slug={slug} region={region} phone layoutId="annual-track-desktop" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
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
          <button type="button" onClick={() => setOutlineOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-ui-label font-medium text-ink-3 transition-colors hover:bg-bg-sunk hover:text-ink">
            <IconList size={16} /> 本期目录
          </button>
        </div>
      </div>

      {archive.length > 1 && (
        <nav aria-label="选择年份" className="scrollbar-none bleed flex gap-2 overflow-x-auto py-2 lg:hidden">
          {archive.map((entry) => (
            <IntentLink
              key={entry.year}
              to={annualDetailPath(entry.year, slug, region)}
              className={`num inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-ui-label transition-colors ${entry.year === year ? "border-ink bg-ink font-semibold text-bg" : "border-line-strong bg-surface text-ink-2"}`}
            >
              {entry.year} 年
            </IntentLink>
          ))}
        </nav>
      )}

      <OutlineSheet title="本期目录" open={outlineOpen} onClose={() => setOutlineOpen(false)} outline={ANNUAL_OUTLINE} />
      {children}
    </div>
  );
}

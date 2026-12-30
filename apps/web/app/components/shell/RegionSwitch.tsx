import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import {
  isRegionScopedPath,
  OVERSEAS_CITIES,
  REGION_CONTINENTS,
  regionLabel,
  type RegionKey,
} from "@aihot/contracts/regions";
import { Presence } from "../ui/Presence";
import { Sheet } from "../ui/Sheet";
import { IconCheck, IconChevronDown, IconChevronRight, IconClose, IconGlobe, IconSearch } from "../icons";
import { useHydrated } from "../../lib/hydration";
import { setRegion, useRegion } from "../../lib/local-state";
import { readRegion } from "../../lib/seo";
import { useNavigate } from "../../lib/link";
import { useT } from "../../lib/i18n";

export type RegionSwitchVariant = "sidebar" | "rail" | "row";

/**
 * Region preference switcher:
 * - `"sidebar"`: wide desktop sidebar footer button (above 更多) opening a pop-up panel.
 * - `"rail"`: narrow desktop rail footer icon button opening the same pop-up panel.
 * - `"row"`: mobile row in `/more` (or shortcut in `FilterSheet`) opening a bottom Sheet.
 *
 * Scoped strictly to 精选 (/), 全部动态 (/all), 主题 (/topics, /topics/*), and 热点 (/hot, /stories).
 * Daily/weekly/monthly reports remain unfiltered.
 */
export function RegionSwitch({
  variant = "sidebar",
  onPicked,
}: {
  variant?: RegionSwitchVariant;
  onPicked?: () => void;
}) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const live = useHydrated();
  const stored = useRegion();
  const scoped = isRegionScopedPath(location.pathname);
  const urlRegion = useMemo(() => readRegion(new URLSearchParams(location.search)), [location.search]);

  // Avoid SSR/hydration mismatch: scoped paths reflect URL immediately; non-scoped paths fall back to "all" until hydrated.
  const active: RegionKey = scoped ? urlRegion : (live ? stored : "all");
  const isFiltered = active !== "all";
  const label = regionLabel(active);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REGION_CONTINENTS.map((cont) => ({
      ...cont,
      cities: OVERSEAS_CITIES.filter((c) => {
        if (c.continent !== cont.key) return false;
        if (!q) return true;
        return c.label.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q);
      }),
    })).filter((g) => g.cities.length > 0);
  }, [query]);

  const pick = (next: RegionKey) => {
    setRegion(next);
    setOpen(false);
    setQuery("");
    if (scoped) {
      const base = location.pathname.replace(/\/page\/\d+\/?$/, "") || "/";
      const sp = new URLSearchParams(location.search);
      if (next === "all") sp.delete("region");
      else sp.set("region", next);
      sp.delete("cursor");
      sp.delete("page");
      const qs = sp.toString();
      navigate(qs ? `${base}?${qs}` : base);
    }
    onPicked?.();
  };

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    if (variant !== "row") {
      const r = triggerRef.current?.getBoundingClientRect();
      if (r) {
        const left = variant === "rail" ? r.right + 10 : r.left;
        const maxLeft = Math.max(8, window.innerWidth - 308);
        setAt({
          left: Math.min(left, maxLeft),
          bottom: Math.max(8, window.innerHeight - r.top + (variant === "rail" ? -r.height : 8)),
        });
      }
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open || variant === "row") return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };
    const onResize = () => setOpen(false);
    const onScroll = (e: Event) => {
      // Allow scrolling inside the city list inside the pop-up panel.
      if (panelRef.current && e.target instanceof Node && panelRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, variant]);

  const panelBody = (
    <div className="flex flex-col">
      <div className="grid grid-cols-1 gap-1.5 px-3 pt-2.5">
        {([
          { key: "all", text: "全部区域" },
          { key: "cn", text: "中国内地及港澳台地区" },
          { key: "overseas", text: "海外国家和地区" },
        ] as const).map((opt) => {
          const on = active === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => pick(opt.key)}
              aria-pressed={on}
              className={`flex h-9 items-center justify-center rounded-control border px-2 text-ui-caption font-medium whitespace-nowrap transition-colors touch:h-10 ${
                on
                  ? "border-accent bg-accent-soft text-accent font-semibold"
                  : "border-line bg-bg text-ink-2 hover:bg-bg-sunk hover:text-ink"
              }`}
            >
              {opt.text}
            </button>
          );
        })}
      </div>

      <div className="px-3 pt-2.5">
        <div className="relative">
          <IconSearch size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-4" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("筛选单个海外城市…", "Filter overseas cities…")}
            className="h-8 w-full rounded-control bg-well pl-8 pr-7 text-ui-caption text-ink outline-none ring-1 ring-inset ring-line-soft placeholder:text-ink-4 focus:bg-surface focus:ring-accent"
          />
          {query && (
            <button
              type="button"
              aria-label={t("清空搜索", "Clear search")}
              onClick={() => {
                setQuery("");
                searchRef.current?.focus();
              }}
              className="absolute right-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-ink-4 hover:bg-bg-sunk hover:text-ink"
            >
              <IconClose size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="scrollbar-thin mt-2 max-h-[260px] overflow-y-auto px-3 pb-2.5">
        {filteredGroups.length === 0 ? (
          <p className="py-5 text-center text-ui-caption text-ink-4">{t("没有匹配的城市", "No matching cities")}</p>
        ) : (
          <div className="space-y-3">
            {filteredGroups.map((group) => (
              <div key={group.key}>
                <div className="mb-1.5 text-ui-caption-sm font-medium text-ink-4">{group.label}</div>
                <div className="flex flex-wrap gap-1.5">
                  {group.cities.map((city) => {
                    const on = active === city.slug;
                    return (
                      <button
                        key={city.slug}
                        type="button"
                        onClick={() => pick(city.slug)}
                        aria-pressed={on}
                        className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-ui-caption transition-colors touch:h-9 ${
                          on
                            ? "border-accent bg-accent-soft font-semibold text-accent"
                            : "border-line bg-surface text-ink-2 hover:bg-bg-sunk hover:text-ink"
                        }`}
                      >
                        <span>{city.label}</span>
                        {on && <IconCheck size={12} strokeWidth={2.2} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-line-soft px-3 py-2 text-ui-caption-sm leading-snug text-ink-4">
        {t("仅对精选、全部动态、主题、热点生效；日报为全量", "Applies to Top Picks, All, Topics & Trending. Daily reports include all regions.")}
      </div>
    </div>
  );

  if (variant === "row") {
    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          onClick={toggle}
          className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left text-ui-body-lg font-medium text-ink transition-colors active:bg-bg-sunk lg:hover:bg-bg-sunk"
        >
          <span className={isFiltered ? "text-accent" : "text-ink-3"}>
            <IconGlobe size={20} />
          </span>
          <span className="flex-1">{t("内容地区", "Region")}</span>
          <span className={`text-ui-body-sm font-normal ${isFiltered ? "text-accent" : "text-ink-4"}`}>
            {label}
          </span>
          <IconChevronRight size={16} className="text-ink-4" />
        </button>
        <Sheet open={open} onClose={() => setOpen(false)} title={t("选择内容地区", "Select region")}>
          {panelBody}
        </Sheet>
      </>
    );
  }

  return (
    <>
      {variant === "rail" ? (
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-label={t(`内容地区：${label}`, `Region: ${label}`)}
          title={t(`内容地区：${label}`, `Region: ${label}`)}
          onClick={toggle}
          className={`relative flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors ${
            open || isFiltered
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-line text-ink-3 hover:bg-bg-sunk hover:text-ink"
          }`}
        >
          <IconGlobe size={18} />
          {isFiltered && (
            <span aria-hidden="true" className="absolute right-2 top-2 size-1.5 rounded-full bg-accent" />
          )}
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={toggle}
          className={`mx-1 flex h-[34px] w-[calc(100%-0.5rem)] items-center gap-1.5 rounded-full border px-2.5 text-ui-caption-lg transition-colors touch:h-11 ${
            open || isFiltered
              ? "border-accent/50 bg-accent-soft font-medium text-accent"
              : "border-line text-ink-3 hover:bg-bg-sunk hover:text-ink"
          }`}
        >
          <IconGlobe size={14} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          <IconChevronDown size={13} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
      {live && createPortal(
        <div inert={!open} aria-hidden={!open || undefined}>
          <Presence show={open} motion="pop">
            <div
              ref={panelRef}
              id={id}
              role="dialog"
              aria-label={t("选择内容地区", "Select region")}
              style={at ? { left: at.left, bottom: at.bottom } : undefined}
              className="fixed z-50 w-[296px] origin-bottom-left overflow-hidden rounded-tile border border-line bg-raised shadow-[var(--shadow-pop)]"
            >
              {panelBody}
            </div>
          </Presence>
        </div>,
        document.body,
      )}
    </>
  );
}

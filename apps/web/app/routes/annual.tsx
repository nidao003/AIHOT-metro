import { useLoaderData } from "react-router";
import type { AnnualIndexResponse } from "@aihot/contracts/annual";
import { SITE } from "@aihot/site";
import type { Route } from "./+types/annual";
import { cachedPage, loadOr404 } from "../lib/api.server";
import { pageReuse } from "../lib/page-reuse";
import { breadcrumbLd, pageMeta } from "../lib/seo";
import type { Screen } from "../components/shell/screens";
import { AnnualIndex } from "../features/annual/AnnualIndex";
import { L, localeOf } from "../lib/i18n";

export const handle: Screen = { home: "me", name: L("年度观察", "Annual") };
export { pageHeaders as headers } from "../lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ request }: { request: Request }) {
  const data = await loadOr404<AnnualIndexResponse>("/api/site/annual", { signal: request.signal });
  return cachedPage(300, data);
}

export function meta({ loaderData, location }: Route.MetaArgs) {
  const locale = localeOf(location.pathname);
  const latest = loaderData?.years[0];
  const overview = latest?.cards.find((card) => card.slug === "overview");
  return pageMeta({
    locale,
    title: "年度观察",
    description: overview?.thesis ?? "独立第三方视角按自然年观察全球城轨行业结构变化、广告经营与车站商业趋势。",
    path: "/annual",
    image: "/og/pages/annual.png",
    jsonLd: [
      breadcrumbLd([{ name: SITE.name, path: "/" }, { name: L("年度观察", "Annual"), path: "/annual" }], locale),
    ],
  });
}

export default function AnnualIndexPage() {
  const data = useLoaderData<typeof loader>();
  return <AnnualIndex data={data} />;
}

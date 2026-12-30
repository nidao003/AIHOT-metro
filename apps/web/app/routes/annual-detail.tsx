import { useLoaderData } from "react-router";
import { ANNUAL_DEFAULT_REGION, isAnnualRegionFilter, type AnnualDetailResponse } from "@aihot/contracts/annual";
import { SITE } from "@aihot/site";
import type { Route } from "./+types/annual-detail";
import { cachedPage, loadOr404 } from "../lib/api.server";
import { pageReuse } from "../lib/page-reuse";
import { breadcrumbLd, pageMeta, titled } from "../lib/seo";
import type { Screen } from "../components/shell/screens";
import { AnnualLayout } from "../features/annual/AnnualLayout";
import { AnnualPaper } from "../features/annual/AnnualPaper";
import { L, localeOf } from "../lib/i18n";

export const handle: Screen = { home: "me", name: L("年度观察", "Annual") };
export { pageHeaders as headers } from "../lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ params, request }: Route.LoaderArgs) {
  const { year, slug } = params;
  const requestedRegion = new URL(request.url).searchParams.get("region");
  const region = requestedRegion === "cn" ? ANNUAL_DEFAULT_REGION : isAnnualRegionFilter(requestedRegion) ? requestedRegion : ANNUAL_DEFAULT_REGION;
  const data = await loadOr404<AnnualDetailResponse>(
    `/api/site/annual/${encodeURIComponent(year)}/${encodeURIComponent(slug)}?region=${encodeURIComponent(region)}`,
    { signal: request.signal },
  );
  return cachedPage(300, data);
}

export function meta({ loaderData, location }: Route.MetaArgs) {
  const locale = localeOf(location.pathname);
  if (!loaderData) return [{ title: titled("年度观察不存在") }, { name: "robots", content: "noindex" }];
  return pageMeta({
    locale,
    title: loaderData.title,
    description: loaderData.narrative.executiveSummary.slice(0, 150),
    path: `/annual/${loaderData.year}/${loaderData.slug}${loaderData.region === ANNUAL_DEFAULT_REGION ? "" : `?region=${loaderData.region}`}`,
    image: `/og/annual/${loaderData.year}/${loaderData.slug}.png`,
    jsonLd: [
      breadcrumbLd(
        [
          { name: SITE.name, path: "/" },
          { name: L("年度观察", "Annual"), path: "/annual" },
          { name: loaderData.title, path: `/annual/${loaderData.year}/${loaderData.slug}` },
        ],
        locale,
      ),
    ],
  });
}

export default function AnnualDetailPage() {
  const data = useLoaderData<typeof loader>();
  return (
    <AnnualLayout year={data.year} slug={data.slug} region={data.region} archive={data.archive} hasExpert={Boolean(data.narrative.expertAssessment || data.narrative.recommendations?.length)}>
      <AnnualPaper data={data} />
    </AnnualLayout>
  );
}

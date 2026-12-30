import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { previewOn } from "@/lib/preview-mode";
import StaticPageView from "@/components/StaticPageView";
import { getPage } from "@/lib/api";
import { pageSocial, robotsFrom } from "@/lib/seo";
import { COUNTRY, dayHref, isCountry, isView } from "@/lib/racingLinks";

type Props = { params: Promise<{ country: string; view: string }>; searchParams: Promise<{ date?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country, view } = await params;
  if (!isCountry(country) || !isView(view)) {
    // Not a fields/results view: a page saved under this path (the live site's
    // /racing/australia/australian-feature-races/).
    const draft = await previewOn(`racing/${country}/${view}`);
    const page = await getPage(`racing/${country}/${view}`, { draft });
    if (!page) return {};
    return {
      title: { absolute: page.seo.title },
      description: page.seo.description ?? undefined,
      alternates: { canonical: page.seo.canonical_url },
      robots: draft ? { index: false, follow: false } : robotsFrom(page.seo.robots),
      ...pageSocial({ title: page.seo.title, description: page.seo.description, url: page.seo.canonical_url }),
    };
  }
  return { title: `${COUNTRY[country].name} harness ${view === "fields" ? "fields" : "results & replays"}` };
}

export default async function RaceDayPage({ params, searchParams }: Props) {
  const { country, view } = await params;
  if (!isCountry(country) || !isView(view)) {
    const draft = await previewOn(`racing/${country}/${view}`);
    const page = await getPage(`racing/${country}/${view}`, { draft });
    if (!page) notFound();
    return <StaticPageView page={page} />;
  }
  // Fields and results are one page each now, with the country as a filter.
  const date = (await searchParams).date;
  permanentRedirect(dayHref(country, view, date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined));
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategory } from "@/lib/api";
import { isCountrySlug } from "@/lib/countries";
import RegionLanding from "@/components/RegionLanding";
import Pager from "@/components/Pager";
import { checkPage, pageNumber, pagePath, pageTitle } from "@/lib/paging";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string; n?: string }> };

// /country/{slug}/ — the country archives the live navigation links to. Same
// stories as the matching geographic category, at the URL that ranks today.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, n } = await params;
  const page = pageNumber(n);
  if (!isCountrySlug(slug)) return {};
  const data = await getCategory(slug, page);
  if (!data) return {};
  return {
    title: pageTitle(`${data.category.name} Harness Racing News`, page),
    description: `${data.category.name} harness racing news, results and features — updated daily by Harnesslink.`,
    alternates: { canonical: `https://harnesslink.com${pagePath(`/country/${data.category.slug}/`, page)}` },
  };
}

export default async function CountryPage({ params }: Params) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  if (!isCountrySlug(slug)) notFound();
  const data = await getCategory(slug, page);
  if (!data) notFound();

  checkPage(page, data.total, `/country/${data.category.slug}/`);

  return (
    <RegionLanding
      name={data.category.name}
      slug={data.category.slug}
      articles={data.articles}
      page={page}
      pager={<Pager base={`/country/${data.category.slug}/`} page={page} total={data.total} />}
    />
  );
}

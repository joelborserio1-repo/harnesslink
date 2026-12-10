import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import CountryTabs from "@/components/CountryTabs";
import RegionLanding from "@/components/RegionLanding";
import { getCategory, listArticles } from "@/lib/api";
import { COUNTRY_COOKIE, NEWS_COUNTRIES, geoKey, pickCountry } from "@/lib/countryPref";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ country?: string }> };

export const metadata: Metadata = {
  title: "Harness racing news",
  description: "The latest harness racing news from Australia, New Zealand, North America and Europe, updated daily by Harnesslink.",
};

// /news/: every story, or one country's, on the same page. The country archives
// (/country/{slug}/, /category/{slug}/) keep working for search and old links.
export default async function NewsPage({ searchParams }: Props) {
  const remembered = (await cookies()).get(COUNTRY_COOKIE)?.value;
  const geo = geoKey((await headers()).get("x-hl-country"));
  const c = pickCountry(NEWS_COUNTRIES, (await searchParams).country, remembered, "all", geo);
  const articles = c.news ? ((await getCategory(c.news))?.articles ?? []) : (await listArticles(1, 24)).articles;
  return (
    <RegionLanding
      name={c.key === "all" ? "Latest news" : `${c.name} news`}
      slug={c.news ?? ""}
      articles={articles}
      kicker="News"
      intro={`Harness racing news, results and features from ${c.key === "all" ? "around the world" : c.name}, updated daily by Harnesslink.`}
      nav={<CountryTabs label="News from" options={NEWS_COUNTRIES} active={c.key} href={(k) => `/news/?country=${k}`} />}
    />
  );
}

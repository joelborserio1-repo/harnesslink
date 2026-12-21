import { getCategory, getTag, listArticles, type ArticleSummary } from "@/lib/api";
import AdSlot from "@/components/AdSlot";
import Hero from "@/components/home/Hero";
import CupPanel from "@/components/home/CupPanel";
import InsiderPanel from "@/components/home/InsiderPanel";
import TrendingTile from "@/components/home/TrendingTile";
import InternationalGrid from "@/components/home/InternationalGrid";
import LatestNews from "@/components/home/LatestNews";
import { headers } from "next/headers";
import Link from "next/link";
import Icon from "@/components/racing/icons";
import { geoKey } from "@/lib/countryPref";
import { ago } from "@/lib/format";
import type { Metadata } from "next";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL, pageSocial } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/` },
  ...pageSocial({ title: HOME_TITLE, description: HOME_DESCRIPTION, url: `${SITE_URL}/` }),
};

export const dynamic = "force-dynamic";

const LATEST = 6; // stories in the Latest News list

export default async function HomePage() {
  const [{ articles }, slider, top4, h] = await Promise.all([
    listArticles(1, 48),
    getTag("slider"), // as on the live site: the lead slider is the newest four stories tagged "Slider"
    getCategory("top4"), // fallback if nothing is tagged
    headers(),
  ]);

  const heroSlides: ArticleSummary[] = (slider?.articles.length ? slider.articles : top4?.articles.length ? top4.articles : articles).slice(0, 4);
  const heroIds = new Set(heroSlides.map((a) => a.id));
  // As on the live site, Blog posts stay off the homepage lists.
  const isBlog = (a: ArticleSummary) => a.category?.slug === "blog" || a.categories.some((c) => c.slug === "blog");
  const rest = articles.filter((a) => !heroIds.has(a.id) && !isBlog(a));

  // Latest news beside the slider: the newest non-Blog stories not already in
  // the slider, starting on the reader's country. Trending and the grid then
  // carry on below where the "All" list stops, so no story shows twice.
  const latest = rest.slice(0, 40).map((a) => ({ ...a, when: ago(a.published_at) }));
  const start = geoKey(h.get("x-hl-country")) ?? "all";
  const below = rest.slice(LATEST);
  const trending = below.slice(0, 4);
  const international = below.slice(4);

  return (
    <div className="bg-[#F7F6F2] font-['Barlow',sans-serif]">
      <div className="wrap flex flex-col gap-8 pb-10 pt-6">
        {/* The page's one heading, for search engines and screen readers only. */}
        <h1 className="sr-only">International Harness Racing Updates</h1>

        {/* Top: the lead-story slider beside the running Latest News list, the same height. */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-stretch">
          <Hero slides={heroSlides} />
          <LatestNews items={latest} start={start} limit={LATEST} />
        </div>

        <AdSlot format="billboard" zone="home-billboard" />

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-8">
            <section aria-labelledby="trending" className="flex flex-col gap-4">
              <SectionHead id="trending" icon="bolt" title="Trending" href="/news/" more="All news" />
              <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {trending.map((a, i) => (
                  <li key={a.id} className="flex">
                    <TrendingTile article={a} rank={i + 1} />
                  </li>
                ))}
              </ol>
            </section>

            <AdSlot format="banner" zone="home-mid" fill />

            <section aria-labelledby="world" className="flex flex-col gap-4">
              <SectionHead id="world" icon="pin" title="Around the world" href="/news/" more="News by country" />
              <p className="-mt-2 max-w-[68ch] text-[15.5px] text-[#33415A]">
                The latest from Australia, New Zealand, North America and Europe, filed by our reporters at the track.
              </p>
              <InternationalGrid articles={international} />
            </section>

            <AdSlot format="banner" zone="home-bottom" fill />
          </div>

          {/* Rail: the 300 × 250 boxes level with Trending, as on the live
              site, then the feature race and The Insider. On phones it
              follows the main column. */}
          <aside className="flex flex-col gap-6">
            <AdSlot format="mpu" zone="home-rail" />
            <CupPanel />
            <InsiderPanel />
          </aside>
        </div>

        <section className="max-w-[80ch] border-t border-line pt-6">
          <h2 className="font-display text-[20px] font-bold uppercase text-navy">Harness racing news that feels close to the track</h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#5B6B85]">
            Harnesslink brings you the latest standardbred news from Australia, New Zealand, the United States, Canada and
            Europe: race reports, driver and trainer features, breeding and sales coverage, and the form that matters. From
            Menangle and Albion Park to the Meadowlands, Addington and Gloucester Park, our reporters cover the meetings, the
            Group 1s and the stories behind the stables.
          </p>
        </section>
      </div>
    </div>
  );
}

// A section title as on the race calendar: icon, uppercase display type, and a link on the right.
function SectionHead({ id, icon, title, href, more }: { id: string; icon: "bolt" | "pin"; title: string; href: string; more: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 id={id} className="flex items-center gap-2.5 font-display text-[28px] font-bold uppercase leading-none text-navy">
        <Icon name={icon} size={24} />
        {title}
      </h2>
      <Link href={href} className="shrink-0 text-[14.5px] font-semibold text-blue hover:underline">
        {more} <span aria-hidden>→</span>
      </Link>
    </div>
  );
}

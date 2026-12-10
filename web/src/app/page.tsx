import { getCategory, getTag, listArticles, type ArticleSummary } from "@/lib/api";
import AdSlot from "@/components/AdSlot";
import Hero from "@/components/home/Hero";
import CupPanel from "@/components/home/CupPanel";
import InsiderPanel from "@/components/home/InsiderPanel";
import TrendingTile from "@/components/home/TrendingTile";
import InternationalGrid from "@/components/home/InternationalGrid";
import LatestNews from "@/components/home/LatestNews";
import { headers } from "next/headers";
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

  // Latest news in the rail: the newest non-Blog stories, starting on the reader's country.
  const latest = articles.filter((a) => !isBlog(a)).slice(0, 40).map((a) => ({ ...a, when: ago(a.published_at) }));
  const start = geoKey(h.get("x-hl-country")) ?? "all";
  const trending = rest.slice(0, 5);
  const international = rest.slice(3);

  return (
    <div className="wrap pb-6 pt-[25px]">
      {/* Row 1 — the feature race panel (WA Pacing Cup) · lead stories · The Insider, as on the live site. */}
      {/* The two panels match: 408px each at full width (29.5% on smaller
          screens) and the slider's 440px height from 1280px wide; narrower, the
          slider goes on top with the two panels side by side below. */}
      <div className="grid gap-[15px] md:grid-cols-2 xl:grid-cols-[minmax(0,min(408px,29.5%))_minmax(0,1fr)_minmax(0,min(408px,29.5%))]">
        <div className="order-2 xl:order-1">
          <LatestNews items={latest} start={start} limit={5} />
        </div>
        <div className="order-1 md:col-span-2 xl:order-2 xl:col-span-1">
          <Hero slides={heroSlides} />
        </div>
        <div className="order-3">
          <InsiderPanel />
        </div>
      </div>

      <AdSlot format="billboard" zone="home-billboard" className="mt-6" />

      {/* The page's one heading, for search engines and screen readers only. */}
      <h1 className="sr-only">International Harness Racing Updates</h1>

      {/* Row 2 — main column + rail. */}
      <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-7">
          <section className="sheet p-6">
            <div className="rule-head">
              <p className="kicker kicker-gold">Global coverage</p>
              <h2 className="font-headline mt-1 text-[26px] font-bold text-navy">Explore our Trending Stories</h2>
            </div>
            <div className="mt-5 grid gap-6 sm:grid-cols-3 xl:grid-cols-5 xl:gap-5">
              {trending.map((a, i) => (
                <TrendingTile key={a.id} article={a} rank={i + 1} />
              ))}
            </div>
          </section>

          <AdSlot format="banner" zone="home-mid" />

          <section className="sheet p-6">
            <div className="rule-head">
              <h2 className="font-headline text-[26px] font-bold text-navy">Explore Our International Coverage</h2>
              <p className="mt-1.5 max-w-[68ch] text-[15px] leading-relaxed text-[#474b54]">
                The latest harness racing news, insight and features from Australia, New Zealand,
                North America and Europe, filed by our reporters at the track.
              </p>
            </div>
            <InternationalGrid articles={international} />
          </section>

          <AdSlot format="banner" zone="home-bottom" />

          <section className="border-t border-line pt-5">
            <h2 className="font-headline text-xl font-bold text-navy">Harness racing news that feels close to the track</h2>
            <p className="mt-2 max-w-[78ch] text-sm leading-relaxed text-[#4a4f59]">
              Harnesslink brings you the latest standardbred news from Australia, New Zealand, the
              United States, Canada and Europe — race reports, driver and trainer features, breeding
              and sales coverage, and the form that matters. From Menangle and Albion Park to the
              Meadowlands, Addington and Gloucester Park, our reporters cover the meetings, the
              Group 1s and the stories behind the stables.
            </p>
          </section>
        </div>

        {/* Rail — three stacked 300 × 250 boxes level with Trending, as on the
            live site, then the running news list. On phones the rail follows
            the main column, so the boxes sit just above the footer. */}
        <aside className="flex flex-col gap-7">
          <AdSlot format="mpu" zone="home-rail" />
          <CupPanel />
        </aside>
      </div>
    </div>
  );
}

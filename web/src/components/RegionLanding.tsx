import Link from "next/link";
import Thumb from "@/components/Thumb";
import ArticleTile from "@/components/home/ArticleTile";
import RegionNav from "@/components/RegionNav";
import AdSlot from "@/components/AdSlot";
import Icon from "@/components/racing/icons";
import type { ArticleSummary } from "@/lib/api";
import { formatCardDate } from "@/lib/format";

// News and the country/category landing pages: the race calendar's header
// band (Barlow, display title, segmented country switch), a lead story card,
// then a three-across grid of story cards, with the ad rail alongside.
export default function RegionLanding({
  name,
  slug,
  articles,
  kicker = "Explore by country",
  nav,
  intro,
  pager,
  page = 1,
}: {
  name: string;
  slug: string;
  articles: ArticleSummary[];
  kicker?: string;
  nav?: React.ReactNode; // the News page's country filter, in place of the links to each country's page
  intro?: string;
  pager?: React.ReactNode;
  page?: number;
}) {
  const [lead, ...rest] = articles;

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      {/* Same header band as the race calendar and the racing day pages. */}
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-4 py-6">
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
              <Icon name="note" size={16} />
              {kicker}
            </p>
            <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{name}</h1>
            <p className="mt-2 max-w-[70ch] text-[16px] text-[#33415A]">
              {intro ?? `The latest ${name} harness racing news, results and features from Harnesslink.`}
            </p>
          </div>
          {nav ?? <RegionNav activeSlug={slug} />}
        </div>
      </header>

      <div className="wrap grid gap-7 py-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0">
          {articles.length === 0 ? (
            <div className="rounded-[14px] border border-line bg-white p-8 text-[#5B6B85]">No {name} stories yet. Check back soon.</div>
          ) : (
            <div className="flex flex-col gap-7">
              <article className="group grid overflow-hidden rounded-[14px] border border-line bg-white md:grid-cols-[1.3fr_1fr] md:items-stretch">
                <Link href={lead.url} className="block aspect-[3/2] overflow-hidden bg-mist md:aspect-auto md:min-h-[320px]" tabIndex={-1} aria-hidden>
                  <Thumb
                    image={lead.image}
                    seed={lead.id}
                    alt=""
                    sizes="(max-width: 768px) 100vw, 560px"
                    eager
                    className="h-full transition duration-500 group-hover:scale-[1.03]"
                  />
                </Link>
                <div className="flex flex-col justify-center p-6">
                  <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-blue">{page > 1 ? `Page ${page}` : "Latest"}</p>
                  <h2 className="font-headline mt-2 text-[28px] font-bold leading-[1.15] text-navy [text-wrap:balance]">
                    <Link href={lead.url} className="hl-link">
                      {lead.title}
                    </Link>
                  </h2>
                  <p className="mt-3 text-[14px] text-[#5B6B85]">
                    {lead.author && <>By <b className="text-[#1B2A40]">{lead.author.name}</b> · </>}
                    {lead.published_at && <time dateTime={lead.published_at}>{formatCardDate(lead.published_at)}</time>}
                  </p>
                  {lead.excerpt && <p className="mt-3 text-[16px] leading-relaxed text-[#33415A] line-clamp-4">{lead.excerpt}</p>}
                </div>
              </article>

              {rest.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {rest.map((a) => (
                    <ArticleTile key={a.id} article={a} card />
                  ))}
                </div>
              )}
            </div>
          )}
          {pager}
        </div>

        {/* Three stacked 300 × 250 boxes, as on the live archive pages; below
            the stories on phones. */}
        <aside className="flex flex-col gap-7">
          <AdSlot format="mpu" zone="archive-rail" />
        </aside>
      </div>
    </div>
  );
}

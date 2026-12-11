import Link from "next/link";
import Thumb from "@/components/Thumb";
import type { ArticleSummary } from "@/lib/api";
import { formatCardDate } from "@/lib/format";

// A numbered Trending card: photo, the rank in a small navy disc, headline, date.
export default function TrendingTile({ article, rank }: { article: ArticleSummary; rank: number }) {
  return (
    <article className="group flex w-full flex-col overflow-hidden rounded-[14px] border border-line bg-white">
      <Link href={article.url} className="relative block aspect-[3/2] overflow-hidden bg-mist" tabIndex={-1} aria-hidden>
        <Thumb
          image={article.image}
          seed={article.id + 100}
          alt=""
          sizes="(max-width: 640px) 100vw, 260px"
          className="transition duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-navy font-display text-[17px] font-bold text-white">{rank}</span>
      </Link>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        {article.category && <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-blue">{article.category.name}</p>}
        <h3 className="font-headline mt-1 text-[17px] font-bold leading-[1.25] text-navy [text-wrap:balance]">
          <Link href={article.url} className="hl-link">
            {article.title}
          </Link>
        </h3>
        {article.published_at && <p className="mt-auto pt-2 text-[13px] text-[#5B6B85]">{formatCardDate(article.published_at)}</p>}
      </div>
    </article>
  );
}

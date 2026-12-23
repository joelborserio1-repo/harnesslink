import type { Metadata } from "next";
import Pager from "@/components/Pager";
import RegionLanding from "@/components/RegionLanding";
import { ARCHIVE_PAGE, listArticles } from "@/lib/api";
import { checkPage, pageNumber, pagePath, pageTitle } from "@/lib/paging";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ n: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageNumber((await params).n);
  return { title: pageTitle("Harness racing news", page), alternates: { canonical: `${SITE_URL}${pagePath("/news/", page)}` } };
}

// /news/page/N/: every story, further back (WordPress's /page/N/ lands here).
export default async function NewsOlderPage({ params }: Props) {
  const page = pageNumber((await params).n);
  const { articles, total } = await listArticles(page, ARCHIVE_PAGE);
  checkPage(page, total, "/news/");
  return (
    <RegionLanding
      name="Latest news"
      slug=""
      articles={articles}
      kicker="News"
      intro="Harness racing news, results and features from around the world, updated daily by Harnesslink."
      page={page}
      pager={<Pager base="/news/" page={page} total={total} />}
    />
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArchiveSection from "@/components/ArchiveSection";
import Pager from "@/components/Pager";
import { listArticlesBetween } from "@/lib/api";
import { dateArchive } from "@/lib/dateArchive";
import { checkPage, pageNumber, pagePath, pageTitle } from "@/lib/paging";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

// WordPress's date archives, /2026/12/22/, /2026/12/ and /2026/ (each with
// /page/N/), rewritten here in next.config.ts.
type Props = { params: Promise<{ date: string[] }> };

async function read(params: Props["params"]) {
  const { date } = await params;
  const at = date.indexOf("page");
  const parts = at === -1 ? date : date.slice(0, at);
  const archive = dateArchive(parts);
  if (!archive) notFound();
  return { ...archive, page: pageNumber(at === -1 ? undefined : date[at + 1]) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { label, base, page } = await read(params);
  return {
    title: pageTitle(label, page),
    description: `Harness racing news from ${label} on Harnesslink.`,
    alternates: { canonical: `${SITE_URL}${pagePath(base, page)}` },
  };
}

export default async function DateArchivePage({ params }: Props) {
  const { label, base, from, to, page } = await read(params);
  const { articles, total } = await listArticlesBetween(from, to, page);
  if (!total) notFound();
  checkPage(page, total, base);
  return <ArchiveSection eyebrow="Archive" title={label} articles={articles} pager={<Pager base={base} page={page} total={total} />} />;
}

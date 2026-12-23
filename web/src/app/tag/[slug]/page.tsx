import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTag } from "@/lib/api";
import ArchiveSection from "@/components/ArchiveSection";
import Pager from "@/components/Pager";
import { checkPage, pageNumber, pagePath, pageTitle } from "@/lib/paging";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string; n?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, n } = await params;
  const page = pageNumber(n);
  const data = await getTag(slug, page);
  if (!data) return {};
  return {
    title: pageTitle(data.tag.name, page),
    description: `${data.tag.name} — harness racing news and results from Harnesslink.`,
    alternates: { canonical: `https://harnesslink.com${pagePath(`/tag/${data.tag.slug}/`, page)}` },
  };
}

export default async function TagPage({ params }: Params) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  const data = await getTag(slug, page);
  if (!data) notFound();

  checkPage(page, data.total, `/tag/${data.tag.slug}/`);

  return (
    <ArchiveSection
      eyebrow="Tag"
      title={data.tag.name}
      articles={data.articles}
      pager={<Pager base={`/tag/${data.tag.slug}/`} page={page} total={data.total} />}
    />
  );
}

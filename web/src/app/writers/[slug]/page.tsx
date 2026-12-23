import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getAuthor } from "@/lib/api";
import ArchiveSection from "@/components/ArchiveSection";
import Pager from "@/components/Pager";
import { checkPage, pageNumber, pagePath, pageTitle } from "@/lib/paging";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string; n?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, n } = await params;
  const page = pageNumber(n);
  const data = await getAuthor(slug, page);
  if (!data?.author) return {};
  return {
    title: pageTitle(data.author.name, page),
    description: `Articles by ${data.author.name} on Harnesslink.`,
    alternates: { canonical: `https://harnesslink.com${pagePath(`/writers/${data.author.slug}/`, page)}` },
  };
}

export default async function AuthorPage({ params }: Params) {
  const { slug, n } = await params;
  const page = pageNumber(n);
  const data = await getAuthor(slug, page);
  if (!data) notFound();
  if (data.redirect_to) permanentRedirect(data.redirect_to);
  if (!data.author) notFound();
  checkPage(page, data.total, `/writers/${data.author.slug}/`);

  return (
    <ArchiveSection
      eyebrow="Contributor"
      title={data.author.name}
      subtitle={data.author.bio || data.author.role_title}
      articles={data.articles ?? []}
      pager={<Pager base={`/writers/${data.author.slug}/`} page={page} total={data.total} />}
    />
  );
}

import { archiveFeedXml, feedResponse } from "@/lib/sitemaps";

// /category/<slug>/feed/ and the like (rewritten here in next.config.ts).
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params;
  const xml = await archiveFeedXml(kind, slug);
  return xml ? feedResponse(xml) : new Response("Not found", { status: 404 });
}

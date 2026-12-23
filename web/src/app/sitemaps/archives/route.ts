import { archivesXml, xmlResponse } from "@/lib/sitemaps";

// Served at the public path via a rewrite in next.config.ts.
// Built on request: at build time there is no CMS to read, and an empty list would be kept.
export const dynamic = "force-dynamic";

export async function GET() {
  return xmlResponse(await archivesXml());
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, draftMode } from "next/headers";
import { PREVIEW_SECRET } from "@/lib/preview";

// Two ways into a draft. The newsroom's Preview button opens every draft in that
// browser. A share link (/api/preview/?story=<id>&key=<key>) can be sent to
// anyone: it opens that one unpublished story and no other, and the key gives
// nothing else away.
export const ONE_STORY = "hl-preview-one";

export const shareKey = (documentId: string) => createHmac("sha256", PREVIEW_SECRET).update(`story:${documentId}`).digest("hex").slice(0, 40);

export function shareKeyMatches(documentId: string, given: string) {
  if (!PREVIEW_SECRET || !documentId) return false;
  const want = shareKey(documentId);
  return given.length === want.length && timingSafeEqual(Buffer.from(given), Buffer.from(want));
}

/** Should this address show its draft in this browser? */
export async function previewOn(slug: string): Promise<boolean> {
  if (!(await draftMode()).isEnabled) return false;
  const only = (await cookies()).get(ONE_STORY)?.value;
  return !only || only === slug;
}

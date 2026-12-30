import { timingSafeEqual } from "node:crypto";
import { cookies, draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { PREVIEW_SECRET, previewTarget } from "@/lib/preview";
import { ONE_STORY, shareKeyMatches } from "@/lib/preview-mode";

function secretMatches(given: string) {
  if (!PREVIEW_SECRET || given.length !== PREVIEW_SECRET.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(PREVIEW_SECRET));
}

// GET /api/preview/?secret=…&uid=…&documentId=… — called by Strapi's Preview
// button. Switches on draft mode for this browser and opens the draft.
// GET /api/preview/?story=…&key=… — a share link: that one story only.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const story = q.get("story") || "";
  const shared = !!story && shareKeyMatches(story, q.get("key") || "");
  if (!shared && !secretMatches(q.get("secret") || "")) {
    return new Response("Preview link is invalid.", { status: 401 });
  }
  const path = shared ? await previewTarget("api::article.article", story) : await previewTarget(q.get("uid") || "", q.get("documentId") || "");
  if (!path) return new Response("Save the story first — it has no URL yet.", { status: 404 });

  const jar = await cookies();
  if (shared) jar.set(ONE_STORY, path.replace(/^\/|\/$/g, ""), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  else jar.delete(ONE_STORY);
  (await draftMode()).enable();
  redirect(path);
}

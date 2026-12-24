// Which photo a file is, whatever copy of it: "/uploads/Leap_To_Fame_Pic1_9a649794a9.jpg"
// (newsroom) and ".../2026/12/Leap-To-Fame-Pic1-1024x683.jpg" (WordPress) are the same.
export function photoKey(url: string): string {
  let name = url.split(/[?#]/)[0].split("/").pop() || "";
  try { name = decodeURIComponent(name); } catch { /* a stray % in an old file name */ }
  return name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/_[0-9a-f]{10}$/, "")
    .replace(/-(\d+x\d+|scaled)$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const images = (html: string) => [...html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/gi)].map((m) => m[1]);

/**
 * Whether the lead photo goes above the text. WordPress stories printed their
 * photo in the text, so there any photo in it replaces the lead. In stories
 * written in the newsroom the lead always shows, unless the same photo is
 * already in the text.
 */
export function showsLead(html: string | null, leadUrl: string | null | undefined, fromWordPress: boolean): boolean {
  if (!leadUrl) return false;
  if (fromWordPress) return !/<img\b/i.test(html ?? "");
  return !images(html ?? "").some((src) => photoKey(src) === photoKey(leadUrl));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * An older story with its lead photo in the text and no caption there: the
 * caption goes under that photo as the page is built. The stored story stays
 * as it was, and a story that already has any caption is left alone.
 */
export function captionInText(html: string | null, photo: { url: string; caption?: string | null } | null | undefined): string | null {
  if (!html || !photo?.caption || /<figcaption|wp-caption-text/i.test(html)) return html;
  const key = photoKey(photo.url);
  let done = false;
  return html.replace(/(<a\b[^>]*>\s*)?<img\b[^>]*?\ssrc="([^"]+)"[^>]*>(\s*<\/a>)?/gi, (all, _open, src: string) => {
    if (done || photoKey(src) !== key) return all;
    done = true;
    return `${all}<span class="hl-photo-credit">${esc(photo.caption!)}</span>`;
  });
}

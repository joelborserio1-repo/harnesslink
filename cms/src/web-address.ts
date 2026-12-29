// A story's web address from its headline. Shared by the server
// (./story-address) and the story page (./admin/NeededPanel), so what the
// writer sees while typing is what gets saved.

const MAX = 120;

/** "Dunn’s Horses win $5,000" → "dunns-horses-win-5-000", cut at a whole word when very long. */
export function addressFrom(title?: string | null): string {
  const s = String(title || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’‘`]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.length <= MAX ? s : s.slice(0, s.lastIndexOf('-', MAX) > 0 ? s.lastIndexOf('-', MAX) : MAX);
}

/** Strapi's stand-in ("article", "article-3") that a new story gets before it has a headline. */
export const standIn = (slug?: string | null) => !slug || /^article(-\d+)?$/.test(slug);

/** Was this address made from this headline, by us or by the email intake (cut at 80)? A number may follow where the address was taken. */
export function madeFrom(slug: string | null | undefined, title: string | null | undefined): boolean {
  const full = addressFrom(title);
  if (!slug || !full) return false;
  return [full, full.slice(0, 80).replace(/-+$/, '')].some((a) => slug === a || (slug.startsWith(`${a}-`) && /^\d{1,2}$/.test(slug.slice(a.length + 1))));
}

/** Does the address follow the headline? Not once somebody has typed their own. */
export const followsHeadline = (slug: string | null | undefined, title: string | null | undefined) => standIn(slug) || madeFrom(slug, title);

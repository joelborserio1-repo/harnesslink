import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

// Is something published at this address right now?
async function isLive(strapi: Core.Strapi, path: string): Promise<boolean> {
  const segments = path.split('/').filter(Boolean);
  if (!segments.length) return false;
  const db = strapi.db.connection;
  const live = (table: string, column: string, value: string) =>
    db(table).where(column, value).whereNotNull('published_at').first('id');
  if (await live('pages', 'path', segments.join('/'))) return true;
  if (segments.length !== 1) return false;
  return !!((await live('articles', 'slug', segments[0])) || (await live('event_pages', 'slug', segments[0])));
}

// Section names that led story addresses before the WordPress site went flat
// (/usa/some-story/, /New-Zealand/Some-Story/), and where the bare section goes.
const SECTIONS: Record<string, string> = {
  usa: '/category/usa/',
  canada: '/category/canada/',
  australia: '/category/australia/',
  'new-zealand': '/category/new-zealand/',
  europe: '/category/europe/',
  'uk-ire': '/category/uk-ire/',
  'uk-ireland': '/category/uk-ire/',
  international: '/category/international/',
  top4: '/category/top4/',
  news: '/news/',
};
// First path parts that are never a story (their own pages handle the rest).
const NOT_STORIES = new Set([
  'category', 'country', 'tag', 'writers', 'author', 'search', 'page', 'racing', 'directory', 'podcasts',
  'the-insider', 'tracks', 'form-guide', 'fields', 'results', 'scratchings', 'api', 'track', 'ad', 'img',
]);

// WordPress answered these old shapes by finding the story from the last part
// of the address. No Redirect rows exist for them, so work the target out:
//   /usa/some-story/            -> /some-story/ (or wherever that slug now redirects)
//   /Some-Story/                -> /some-story/
//   /some-story/feed/           -> /some-story/
//   /some-story/photo-name/     -> /some-story/
//   /edition/insider-1st-october/ -> the edition, now named with its year
// Returns null when nothing matches, so real misses stay 404s.
async function oldShape(strapi: Core.Strapi, path: string): Promise<string | null> {
  const db = strapi.db.connection;
  let segs: string[];
  try {
    segs = path.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  } catch {
    return null; // malformed % escapes
  }
  if (!segs.length || segs.length > 4) return null;
  const first = segs[0].toLowerCase();

  if (first === 'edition' && segs.length === 2) {
    const slug = segs[1].toLowerCase();
    const has = (s: string) => db('insider_editions').where('slug', s).whereNotNull('published_at').first('id');
    if (await has(slug)) return null;
    if (await has(`${slug}-2026`)) return `/edition/${slug}-2026/`;
    return slug.startsWith('harnesslink-insider-') ? '/the-insider/editions/' : null;
  }
  if (NOT_STORIES.has(first)) return null;

  const feed = segs.findIndex((s, i) => i > 0 && s.toLowerCase() === 'feed');
  const hadFeed = feed > 0;
  if (hadFeed) segs = segs.slice(0, feed);

  const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const story = async (raw: string): Promise<string | null> => {
    const slug = slugOf(raw);
    if (!slug) return null;
    if (await db('articles').where('slug', slug).whereNotNull('published_at').first('id')) return `/${slug}/`;
    const moved = await db('redirects').whereIn('from_path', [`/${slug}/`, `/${slug}`]).first('to_path');
    return moved?.to_path ?? null;
  };

  if (segs.length === 1) {
    if (!hadFeed && segs[0] === slugOf(segs[0]) && !SECTIONS[first]) return null; // an ordinary address
    return (await story(segs[0])) ?? SECTIONS[first] ?? null;
  }
  if (segs.length === 2) return SECTIONS[first] ? story(segs[1]) : story(segs[0]);
  return null;
}

// GET /api/redirects/resolve?path=/old-slug/ — used by the site on every
// request; answers { redirect: false } or the target, and counts the hit.
export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async resolve(ctx: Context) {
    const path = String(ctx.query.path || '');
    if (!path.startsWith('/')) {
      ctx.body = { redirect: false };
      return;
    }
    const variants = path.endsWith('/') ? [path, path.slice(0, -1)] : [path, `${path}/`];
    const hit = await strapi.db.connection('redirects').whereIn('from_path', variants).first();
    if (!hit) {
      const to = (await isLive(strapi, path)) ? null : await oldShape(strapi, path);
      ctx.body = to && !variants.includes(to) ? { redirect: true, location: to, status: 301 } : { redirect: false };
      return;
    }
    // Like WordPress, an old-slug redirect never hides content that lives at
    // that address now: a published story, page or event page wins (238
    // stories share a slug another post once had). Only checked on a hit, so
    // ordinary requests cost nothing extra.
    if (await isLive(strapi, path)) {
      ctx.body = { redirect: false };
      return;
    }
    await strapi.db.connection('redirects').where({ id: hit.id }).increment('hits', 1);
    ctx.body = { redirect: true, location: hit.to_path, status: hit.status_code || 301 };
  },
});

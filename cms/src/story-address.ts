import type { Core } from '@strapi/strapi';
import { addressFrom, followsHeadline, madeFrom, standIn } from './web-address';

// A new story's web address comes from its headline and follows it while the
// story is a draft. It never changes here once the story has been live
// (publishDate is stamped at the first publish), on a story from WordPress, or
// when somebody typed their own.

const ARTICLE = 'api::article.article';

// The site's own pages (web/src/app): a story there would never be seen.
const SITE_PAGES = new Set([
  'api', 'archive', 'article', 'author', 'canada-race-calendar', 'category', 'cms', 'contact-us', 'country', 'directory', 'driver', 'edition',
  'feature-race-calendar-au', 'feature-race-calendar-nz', 'fields', 'form-guide', 'horse', 'img', 'international-race-calendar', 'login', 'my-account',
  'news', 'page', 'password-reset', 'podcasts', 'racing', 'register', 'results', 'runner-index', 'scratchings', 'search', 'sitemaps', 'subscribe', 'tag',
  'the-insider', 'track', 'tracks', 'trainer', 'united-states-race-calendar', 'uploads', 'writers',
]);

async function isFree(strapi: Core.Strapi, slug: string, documentId?: string): Promise<boolean> {
  if (SITE_PAGES.has(slug)) return false;
  const db = strapi.db.connection;
  const taken = await Promise.all([
    db('articles').where('slug', slug).modify((q: any) => { if (documentId) q.whereNot('document_id', documentId); }).first('id'),
    db('pages').where('path', slug).first('id'),
    db('event_pages').where('slug', slug).first('id'),
    db('redirects').whereIn('from_path', [slug, `/${slug}`, `/${slug}/`]).first('id'),
  ]);
  return !taken.some(Boolean);
}

async function freeAddress(strapi: Core.Strapi, base: string, documentId?: string): Promise<string> {
  for (let n = 1; n < 100; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (await isFree(strapi, slug, documentId)) return slug;
  }
  return `${base}-${Date.now()}`;
}

// Tags and writers made in the newsroom get their address from their name too,
// in place of Strapi's stand-in ("tag-2"). Only when they are made: an address
// in use is never changed.
const NAMED: Record<string, string> = { 'api::tag.tag': 'tags', 'api::author.author': 'authors' };

async function nameAddress(strapi: Core.Strapi, uid: string, data: Record<string, any>) {
  const base = addressFrom(data.name);
  if (!base || (data.slug && !/^(tag|author)(-\d+)?$/.test(data.slug))) return;
  for (let n = 1; n < 100; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await strapi.db.connection(NAMED[uid]).where('slug', slug).first('id'))) return void (data.slug = slug);
  }
}

export function registerStoryAddress(strapi: Core.Strapi) {
  strapi.documents.use(async (ctx, next) => {
    if (NAMED[ctx.uid] && ctx.action === 'create' && (ctx.params as any).data) {
      await nameAddress(strapi, ctx.uid, (ctx.params as any).data);
      return next();
    }
    if (ctx.uid !== ARTICLE || (ctx.action !== 'create' && ctx.action !== 'update')) return next();
    const { documentId, data } = ctx.params as { documentId?: string; data?: Record<string, any> };
    if (!data || !('title' in data || 'slug' in data)) return next();

    const stored: any = documentId
      ? await strapi.documents(ARTICLE).findOne({ documentId, status: 'draft', fields: ['title', 'slug', 'publishDate', 'legacyWpId'] as any })
      : null;
    if (stored?.publishDate || stored?.legacyWpId || data.legacyWpId) return next();
    if (documentId && (await strapi.db.connection('articles').where('document_id', documentId).whereNotNull('published_at').first('id'))) return next();

    const title = data.title ?? stored?.title;
    const base = addressFrom(title);
    const slug = data.slug ?? stored?.slug;
    if (!base) return next();
    // Untouched address, new headline: it was made from the headline before this one.
    const follows = followsHeadline(slug, title) || (slug === stored?.slug && followsHeadline(slug, stored?.title));
    if (!follows) return next();
    // Already right: leave it, so an address doesn't hop about between saves.
    if (!standIn(slug) && madeFrom(slug, title) && (await isFree(strapi, slug, documentId))) return next();
    data.slug = await freeAddress(strapi, base, documentId);
    return next();
  });
}

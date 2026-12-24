import type { Core } from '@strapi/strapi';
import { cleanCaption } from './photo-credit';
import { findOrCreateAuthor, freeSlug, slugify, uploadPhoto } from './email-processor';

// Partner news: state bodies that have given Harnesslink permission to
// republish their stories (SA Trots and Racing Queensland, December 2026; HRV
// once its firewall lets our server through). Every 30 minutes (cron-tasks.ts)
// each source is checked for stories from the last LOOKBACK_DAYS; a story not
// imported before becomes a DRAFT for an editor to check and publish:
//   - the original headline, text and photo, republished as written;
//   - a credit linking to the original, which is also the canonical address
//     (syndicationUrl), so the partner keeps the search ranking;
//   - category Australia, author from the story's byline (or the partner).
// A story is matched by its original address, so it is never imported twice.
// Racing Queensland's form analyses are skipped (our own form guide covers them).

// SA Trots' host resets connections for some agent strings; this one names us and gets through.
const UA = 'Mozilla/5.0 (Harnesslink news; +https://harnesslink.com)';
const LOOKBACK_DAYS = 7;
const MAX_PER_RUN = 15;

type Story = { partner: string; url: string; title: string; html: string; date: string | null; image: string | null; caption?: string | null; byline: string | null };

const decode = (s: string) =>
  s.replace(/&#8217;|&rsquo;/g, '’').replace(/&#8216;|&lsquo;/g, '‘').replace(/&#8220;|&ldquo;/g, '“').replace(/&#8221;|&rdquo;/g, '”')
    .replace(/&#8211;|&ndash;/g, '–').replace(/&#8212;|&mdash;/g, '—').replace(/&#038;|&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'");
const text = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Keep the story's structure (paragraphs, headings, lists, quotes, links, images),
// drop everything else: scripts, styles, classes, spans, forms, embeds.
const KEEP = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'a', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'img', 'figure', 'figcaption']);
function clean(html: string, base: string) {
  let s = html.replace(/<(script|style|iframe|form|noscript|svg)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag: string, attrs: string) => {
    const t = tag.toLowerCase();
    if (!KEEP.has(t)) return '';
    if (m.startsWith('</')) return `</${t}>`;
    const abs = (u: string) => { try { return new URL(decode(u), base).toString(); } catch { return ''; } };
    if (t === 'a') { const h = /href="([^"]+)"/i.exec(attrs)?.[1]; return h ? `<a href="${esc(abs(h))}" rel="noopener">` : '<a>'; }
    if (t === 'img') { const src = /src="([^"]+)"/i.exec(attrs)?.[1]; const alt = /alt="([^"]*)"/i.exec(attrs)?.[1] || ''; return src ? `<img src="${esc(abs(src))}" alt="${esc(decode(alt))}">` : ''; }
    return `<${t}>`;
  });
  return s.replace(/<p>\s*(&nbsp;|\s)*<\/p>/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

async function get(url: string, json = false) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: json ? 'application/json' : 'text/html' }, signal: AbortSignal.timeout(20_000), redirect: 'follow' });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return json ? res.json() : res.text();
}

// ---------- SA Trots: WordPress API, category News ----------
async function saTrots(since: Date): Promise<Story[]> {
  const q = new URLSearchParams({ categories: '1', per_page: '20', after: since.toISOString(), _embed: 'wp:featuredmedia', orderby: 'date' });
  const posts = (await get(`https://satrots.com.au/wp-json/wp/v2/posts?${q}`, true)) as any[];
  return posts.map((p) => {
    const html = clean(p.content?.rendered || '', p.link);
    const by = /^<p>\s*(?:<(?:strong|b|em)>)?\s*By ([^<]{3,60})<\/(?:strong|b|em)>?\s*<\/p>/i.exec(html)?.[1] || null;
    return {
      partner: 'SA Trots',
      url: p.link,
      title: text(p.title?.rendered || ''),
      html: by ? html.replace(/^<p>[\s\S]*?<\/p>/, '') : html,
      date: p.date_gmt ? `${p.date_gmt}Z` : p.date || null,
      image: p._embedded?.['wp:featuredmedia']?.[0]?.source_url || null,
      caption: text(p._embedded?.['wp:featuredmedia']?.[0]?.caption?.rendered || ''),
      byline: by ? text(by) : null,
    };
  });
}

// The page's own caption for a photo: the <figure> holding that same file.
export function captionOf(page: string, image: string) {
  const file = (u: string) => (decode(u).split('?')[0].split('/').pop() || '').toLowerCase();
  const want = file(image);
  if (!want) return null;
  const fig = (page.match(/<figure\b[\s\S]*?<\/figure>/gi) || []).find((f) => [...f.matchAll(/(?:src|srcset|data-src)="([^"\s]+)/gi)].some((m) => file(m[1]) === want));
  return text(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i.exec(fig || '')?.[1] || '') || null;
}

// ---------- Racing Queensland: harness news page, then each story ----------
async function racingQueensland(since: Date): Promise<Story[]> {
  const base = 'https://www.racingqueensland.com.au';
  const list = (await get(`${base}/news/category/harness`)) as string;
  // Only the harness story cards: the page also carries a latest-news strip for every code.
  const cards = list.split(/class="c-news-item\s+/).slice(1).filter((c) => /^c-news-item--harness\b/.test(c));
  const links = [...new Set(cards.map((c) => /href="(\/news\/\d{4}\/[^"#?]+)"/.exec(c)?.[1]).filter(Boolean) as string[])].filter((l) => !/form-analysis/i.test(l));
  const out: Story[] = [];
  for (const path of links.slice(0, 20)) {
    const url = base + path;
    const page = (await get(url)) as string;
    const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page)?.[1];
    let meta: any = {};
    try { meta = ld ? JSON.parse(ld) : {}; } catch { meta = {}; }
    const date = meta.datePublished || null;
    if (date && new Date(date) < since) continue;
    const blocks = [...page.matchAll(/<div class="w-text__inner[^"]*">([\s\S]*?)<\/div>\s*<\/div>/g)].map((m) => m[1]);
    let html = clean(blocks.join('\n'), url);
    const by = /^<p>\s*(?:<(?:strong|b)>)?\s*By ([^<]{3,60})/i.exec(html)?.[1] || null;
    if (by) html = html.replace(/^<p>[\s\S]*?<\/p>/, '');
    const ogImage = /<meta property="og:image" content="([^"]+)"/.exec(page)?.[1];
    const ogTitle = /<meta property="og:title" content="([^"]+)"/.exec(page)?.[1];
    out.push({
      partner: 'Racing Queensland',
      url,
      title: text(meta.headline || (ogTitle || '').replace(/\s*::\s*Racing Queensland\s*$/, '')),
      html,
      date,
      image: ogImage ? decode(ogImage) : null,
      caption: captionOf(page, ogImage ? decode(ogImage) : ''),
      byline: by ? text(by) : null,
    });
  }
  return out;
}

// Exported for a dry run (no drafts made).
export const SOURCES: { name: string; fetch: (since: Date) => Promise<Story[]> }[] = [
  { name: 'SA Trots', fetch: saTrots },
  { name: 'Racing Queensland', fetch: racingQueensland },
];

async function photoFor(strapi: Core.Strapi, s: Story) {
  if (!s.image) return null;
  try {
    const res = await fetch(s.image, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').split(';')[0];
    if (!/^image\/(jpeg|png|webp)$/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const ext = type.split('/')[1].replace('jpeg', 'jpg');
    const file = await uploadPhoto(strapi, { content: buf, contentType: type, size: buf.length, filename: `${slugify(s.title).slice(0, 60)}.${ext}` } as any,
      cleanCaption(s.caption) ? `${cleanCaption(s.caption).replace(/\.$/, '')} (${s.partner})` : `Photo: ${s.partner}`, s.title);
    return file.id;
  } catch {
    return null;
  }
}

async function importStory(strapi: Core.Strapi, s: Story) {
  const db = strapi.db.connection;
  const seen = await db('articles').where('syndication_url', s.url).first('id');
  if (seen || !s.title || text(s.html).length < 120) return null;
  const category = await db('categories').where('slug', 'australia').whereNotNull('published_at').first('document_id');
  const author = await findOrCreateAuthor(strapi, s.byline || s.partner);
  const featuredImage = await photoFor(strapi, s);
  const lead = text(/<p>([\s\S]*?)<\/p>/.exec(s.html)?.[1] || s.html).slice(0, 280);
  const credit = `<p><em>This story first appeared on <a href="${esc(s.url)}">${esc(s.partner)}</a> and is republished with permission.</em></p>`;
  const doc = await strapi.documents('api::article.article').create({
    data: {
      title: s.title.slice(0, 250),
      slug: await freeSlug(strapi, slugify(s.title), 'articles'),
      excerpt: lead,
      bodyFormat: 'legacy_html',
      bodyHtml: `${s.html}\n${credit}`,
      needsReview: true,
      priority: 'standard',
      syndicationUrl: s.url,
      syndicationSource: s.partner,
      ...(category ? { primaryCategory: category.document_id, categories: [category.document_id] } : {}),
      ...(author ? { authors: [author] } : {}),
      ...(featuredImage ? { featuredImage } : {}),
      seo: { metaTitle: s.title.slice(0, 70), metaDescription: lead.slice(0, 170) },
      importFlags: {
        source: 'partner',
        partner: s.partner,
        sourceUrl: s.url,
        sourceDate: s.date,
        editorNote: `Republished from ${s.partner} with permission. The original stays the canonical address, so it keeps its search ranking. Check the text and photo, then publish.${featuredImage ? '' : ' No photo came with it: add one before publishing.'}`,
      },
    } as never,
  });
  return doc.documentId as string;
}

export async function importPartnerNews(strapi: Core.Strapi) {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000);
  let made = 0;
  for (const src of SOURCES) {
    try {
      const stories = await src.fetch(since);
      for (const s of stories) {
        if (made >= MAX_PER_RUN) return made;
        const id = await importStory(strapi, s).catch((e) => {
          strapi.log.warn(`[partner-news] ${src.name}: ${s.url}: ${(e as Error).message}`);
          return null;
        });
        if (id) {
          made++;
          strapi.log.info(`[partner-news] ${src.name}: draft ${id} "${s.title}"`);
        }
      }
    } catch (e) {
      strapi.log.warn(`[partner-news] ${src.name}: ${(e as Error).message}`);
    }
  }
  return made;
}

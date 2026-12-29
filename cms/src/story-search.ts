import type { Core } from '@strapi/strapi';

// "Find a story" in the newsroom (src/admin/FindStory.tsx): every story, drafts
// included, by any words from the headline, intro or writer's name, or by pasting
// its link. Reads the draft row, which every story has; about a fifth
// of a second across 66,000 stories, so it needs no index of its own.
const ARTICLE = 'api::article.article';
const PAGE = 20;
const SHOWS = ['all', 'draft', 'published', 'mine', 'noauthor'] as const;
const site = () => (process.env.SITE_URL || 'https://harnesslink.com').replace(/\/$/, '');

// A pasted link (or /path/) is looked up by its last part, which is the slug.
export function slugFromLink(q: string): string | null {
  if (!/^(https?:\/\/|www\.|(staging\.)?harnesslink\.com\/|\/)/i.test(q)) return null;
  const path = q.replace(/^https?:\/\//i, '').replace(/^[^/]*/, '').split(/[?#]/)[0];
  return path.split('/').filter(Boolean).pop()?.toLowerCase() || null;
}

// "king" finds King and Kingman, not "making". Straight and curly apostrophes
// match each other; everything else is matched as typed, never as a pattern.
export const wordPattern = (w: string) =>
  (/^[\p{L}\p{N}]/u.test(w) ? '\\m' : '') + w.replace(/[^\p{L}\p{N}\s]/gu, (c) => (/['’‘`]/.test(c) ? "['’‘`]" : `\\${c}`)).replace(/\s+/g, '\\s+');

async function search(strapi: Core.Strapi, user: any, ownOnly: boolean, q: string, show: (typeof SHOWS)[number], page: number) {
  const where = ['a.published_at is null'];
  const args: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => { where.push(sql); args.push(...v); };

  const slug = slugFromLink(q);
  const words = slug ? [] : q.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 8);
  if (slug) add('(a.slug = ? or p.slug = ?)', slug, slug);
  for (const w of words.map(wordPattern)) {
    add(
      `(a.title ~* ? or a.excerpt ~* ? or a.id in
        (select l.article_id from articles_authors_lnk l join authors w on w.id = l.author_id where w.name ~* ?))`,
      w, w, w
    );
  }
  if (show === 'draft') add('p.id is null');
  if (show === 'published') add('p.id is not null');
  // Live stories from the newsroom with nobody's name on them. Those from WordPress are left out.
  if (show === 'noauthor') add('p.id is not null and a.legacy_wp_id is null and not exists (select 1 from articles_authors_lnk l where l.article_id = p.id)');
  if (show === 'mine') {
    add(
      `(a.created_by_id = ? or a.id in
        (select l.article_id from articles_authors_lnk l join authors w on w.id = l.author_id where lower(w.email) = lower(?)))`,
      user.id, user.email || ''
    );
  }
  if (ownOnly) add('a.created_by_id = ?', user.id);

  // The words as a phrase in the headline come first, then the newest stories.
  // With nothing typed: the stories somebody worked on last.
  const order = words.length ? '(a.title ~* ?) desc, coalesce(a.publish_date, a.updated_at) desc' : show === 'noauthor' ? 'a.publish_date desc nulls last' : 'a.updated_at desc';
  if (words.length) args.push(wordPattern(words.join(' ')));
  const { rows } = await strapi.db.connection.raw(
    `select a.id, a.document_id, a.title, coalesce(p.slug, a.slug) as slug, a.publish_date, a.updated_at,
            p.id is not null as live, p.id is not null and a.updated_at > p.updated_at + interval '500 milliseconds' as edited
       from articles a left join articles p on p.document_id = a.document_id and p.published_at is not null
      where ${where.join(' and ')}
      order by ${order}, a.id desc limit ${PAGE + 1} offset ${(page - 1) * PAGE}`,
    args as any
  );
  const shown = rows.slice(0, PAGE);
  const ids = shown.map((r: any) => r.id);
  const [authors, editors] = ids.length
    ? await Promise.all([
        strapi.db.connection('articles_authors_lnk as l').join('authors as w', 'w.id', 'l.author_id').whereIn('l.article_id', ids).orderBy('l.author_ord').select('l.article_id', 'w.name'),
        strapi.db.connection('articles as a').join('admin_users as u', 'u.id', 'a.updated_by_id').whereIn('a.id', ids).select('a.id', 'u.id as user_id', 'u.firstname', 'u.lastname'),
      ])
    : [[], []];
  // The flag on the home screen needs to know how many there are.
  const total = show === 'noauthor' && !words.length && !slug
    ? Number((await strapi.db.connection.raw(`select count(*) from articles a left join articles p on p.document_id = a.document_id and p.published_at is not null where ${where.join(' and ')}`, args as any)).rows[0].count)
    : undefined;
  return {
    page,
    total,
    more: rows.length > PAGE,
    stories: shown.map((r: any) => {
      const by: any = editors.find((e: any) => e.id === r.id);
      return {
        documentId: r.document_id,
        title: r.title || '(no headline yet)',
        writer: authors.filter((w: any) => w.article_id === r.id).map((w: any) => w.name).join(', '),
        status: r.live ? (r.edited ? 'edited' : 'published') : 'draft',
        publishDate: r.live ? r.publish_date : null,
        updatedAt: r.updated_at,
        updatedBy: by ? (by.user_id === user.id ? 'you' : [by.firstname, by.lastname].filter(Boolean).join(' ')) : null,
        link: r.live ? `${site()}/${r.slug}/` : null,
      };
    }),
  };
}

export function registerStorySearchRoutes(strapi: Core.Strapi) {
  strapi.server.routes({
    type: 'admin',
    prefix: '',
    routes: [
      {
        method: 'GET',
        path: '/hl-stories/search',
        config: { policies: ['admin::isAuthenticatedAdmin'] },
        handler: async (ctx: any) => {
          const can = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ctx.state.userAbility, model: ARTICLE });
          if (can.cannot.read()) return ctx.forbidden();
          // Journalists may open only their own stories: a story by nobody they are tells us which.
          const ownOnly = can.cannot.read({ id: 0, createdBy: { id: 0 } });
          const show = SHOWS.includes(ctx.query.show) ? ctx.query.show : 'all';
          const page = Math.min(Math.max(parseInt(String(ctx.query.page || '1'), 10) || 1, 1), 50);
          ctx.body = await search(strapi, ctx.state.user, ownOnly, String(ctx.query.q || '').trim().slice(0, 300), show, page);
        },
      },
    ],
  } as any);
}

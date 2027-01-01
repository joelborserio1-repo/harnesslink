import { findOrCreateAuthor, TEAM } from './email-processor';
import { registerStoryAddress } from './story-address';
import { registerAuthorCheck, registerPhotoCaptions, registerPhotoCredits } from './photo-credit';
import type { Core } from '@strapi/strapi';
import { registerStorySearchRoutes } from './story-search';
import { LAYOUTS, LAYOUT_VERSION } from './admin-layouts';
import { fillRunnerGuide } from './runner-guide';
import { draftRaceMap, fillRaceMap, mapDrafterSaving } from './race-map';
import { registerStoryBuilderRoutes } from './story-builder';
import { seedMenus } from './menus';
import { applyPluginSettings } from './plugin-settings';
import { setupReaders } from './readers-setup';
import { registerRevisionCapture, registerRevisionRoutes } from './revisions';
import { registerDashboardRoutes } from './dashboard';
import { ensureAdStats, registerAdReportRoutes } from './api/ad/stats';
import { registerSocialRoutes } from './social';
import { registerSecurityRoutes } from './security';
import { linkAdvertisers } from './invoice-reminders';
import { backfillUploads, ensurePhotoTable, registerPhotoRoutes, registerUploadSync } from './photos';
import { ensureEmailIntakeTable } from './email-intake';
import { ensureStoryStats, registerStoryStatsRoutes } from './story-stats';
import { ensurePollTable } from './api/poll/controllers/poll';
import { ensureListingStats, registerDirectoryNotices, registerDirectoryReportRoutes } from './directory';
import { registerRaceAnalysisRoutes, seedTracks } from './race-analysis';
import { grantRaceCalendar, seedRaceCalendar } from './race-calendar';

// What the public website may read without a token (Users & Permissions
// "Public" role). Ads, subscribers, redirects and the 404 log are only reached
// through their own narrow routes, never listed.
const PUBLIC_READ = [
  'api::article.article',
  'api::author.author',
  'api::category.category',
  'api::tag.tag',
  'api::page.page',
  'api::country.country',
  'api::track.track',
  'api::event-page.event-page',
  'api::insider-edition.insider-edition',
];

// Plugin endpoints the website calls: menus, and reader comments (read and
// post; posts wait for an editor's approval before they show).
const PUBLIC_PLUGIN_ACTIONS = [
  'plugin::navigation.client.render',
  'plugin::navigation.client.renderChild',
  'plugin::comments.client.findAllFlat',
  'plugin::comments.client.findAllInHierarchy',
  'plugin::comments.client.post',
  'plugin::comments.client.reportAbuse',
];

async function grantPublicRead(strapi: Core.Strapi) {
  const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
  if (!role) return;
  const actions = [...PUBLIC_READ.flatMap((uid) => [`${uid}.find`, `${uid}.findOne`]), ...PUBLIC_PLUGIN_ACTIONS];
  for (const action of actions) {
    const exists = await strapi.db
      .query('plugin::users-permissions.permission')
      .findOne({ where: { action, role: role.id } });
    if (!exists) {
      await strapi.db.query('plugin::users-permissions.permission').create({ data: { action, role: role.id } });
    }
  }
}

// Journalists use Strapi's built-in "Author" role: they write and edit their
// own stories but only editors (built-in "Editor" role) and admins publish.
async function authorsCannotPublish(strapi: Core.Strapi) {
  const author = await strapi.db.query('admin::role').findOne({ where: { code: 'strapi-author' } });
  if (!author) return;
  await strapi.db.query('admin::permission').deleteMany({
    where: {
      role: author.id,
      action: 'plugin::content-manager.explorer.publish',
      subject: { $in: ['api::article.article', 'api::page.page'] },
    },
  });
}

// Strapi gives a new story field to Super Admins only; these are for editors too
// (Joel, 24 Dec 2026). Add a new field here to give it to them. Each is granted
// once, so it can still be unticked under Settings > Roles.
const EDITOR_FIELDS = ['insiderOnly', 'priority', 'poll', 'raceAnalysis', 'raceMap', 'runnerGuide', 'gallery', 'embed', 'mainSlider', 'sliderUntil', 
  // Parts added later to something editors already had are named in full: a part
  // an editor may not change is dropped when they save.
  'raceMap.interactive', 'raceMap.speedAfter', ...['speed', 'profile', 'records', 'ageSex', 'rating', 'form', 'career', 'bestMile'].map((f) => `raceMap.runners.${f}`)];

async function grantEditorFields(strapi: Core.Strapi) {
  const store = strapi.store({ type: 'plugin', name: 'harnesslink' });
  const granted = ((await store.get({ key: 'editor_fields' })) as string[] | null) ?? ((await store.get({ key: 'editors_insider_only' })) ? ['insiderOnly'] : []);
  const wanted = EDITOR_FIELDS.filter((f) => !granted.includes(f));
  if (!wanted.length) return;
  const fieldsOf = async (code: string) => {
    const role = await strapi.db.query('admin::role').findOne({ where: { code } });
    return role
      ? strapi.db.query('admin::permission').findMany({
          where: {
            role: role.id,
            subject: 'api::article.article',
            action: { $in: ['create', 'read', 'update'].map((a) => `plugin::content-manager.explorer.${a}`) },
          },
        })
      : [];
  };
  const [admin, editor] = await Promise.all([fieldsOf('strapi-super-admin'), fieldsOf('strapi-editor')]);
  let done = 0;
  for (const p of editor) {
    // Super Admins hold every field, with a component's parts spelled out ("poll.question").
    const all: string[] = admin.find((a: any) => a.action === p.action)?.properties?.fields ?? [];
    const add = all.filter((f) => wanted.includes(f) || wanted.includes(f.split('.')[0]));
    if (!add.length || !p.properties?.fields) continue;
    await strapi.db.query('admin::permission').update({
      where: { id: p.id },
      data: { properties: { ...p.properties, fields: [...new Set([...p.properties.fields, ...add])] } },
    });
    done++;
  }
  if (done) await store.set({ key: 'editor_fields', value: [...granted, ...wanted] });
}

// Indexes Strapi doesn't create on its own. With 64,000+ stories, lookups by
// URL slug, WordPress id and publish date must never scan the table (the site
// filters and sorts on them on every page; the importer looks up by id).
const INDEXES: Array<[name: string, table: string, columns: string]> = [
  ['hl_articles_slug', 'articles', 'slug'],
  ['hl_articles_legacy_wp_id', 'articles', 'legacy_wp_id'],
  ['hl_articles_legacy_url', 'articles', 'legacy_url'], // checked for uniqueness on every publish
  ['hl_articles_publish_date', 'articles', 'publish_date DESC'],
  ['hl_articles_main_slider', 'articles', 'main_slider, publish_date DESC'], // the home page's slider
  ['hl_articles_published_at', 'articles', 'published_at'],
  ['hl_story_revisions_doc', 'story_revisions', 'article_document_id, created_at DESC'], // a story's revisions, newest first
  ['hl_up_users_email', 'up_users', 'email'], // reader sign-in looks up by email
  ['hl_up_users_reset_token', 'up_users', 'reset_password_token'],
  ['hl_articles_updated_at', 'articles', 'updated_at DESC'], // the dashboard's "waiting" and "last edited" lists
  ['hl_redirects_from_path', 'redirects', 'from_path'],
  ['hl_missed_paths_path', 'missed_paths', 'path'], // looked up on every page not found; without it bots asking for missing pages stall the site
  ['hl_authors_slug', 'authors', 'slug'],
  ['hl_categories_slug', 'categories', 'slug'],
  ['hl_tags_slug', 'tags', 'slug'],
  ['hl_feature_races_date', 'feature_races', 'date'],
  ['hl_directory_listings_legacy_id', 'directory_listings', 'legacy_id'],
  ['hl_directory_listings_type', 'directory_listings', 'directory_type, is_featured'],
];

async function ensureIndexes(strapi: Core.Strapi) {
  if (strapi.db.dialect.client !== 'postgres') return;
  for (const [name, table, columns] of INDEXES) {
    await strapi.db.connection.raw(`CREATE INDEX IF NOT EXISTS ${name} ON ${table} (${columns})`);
  }
}

// Apply the newsroom editing layouts (src/admin-layouts.ts) once per version.
async function applyEditorLayouts(strapi: Core.Strapi) {
  const store = strapi.store({ type: 'plugin', name: 'harnesslink' });
  if ((await store.get({ key: 'layout_version' })) === LAYOUT_VERSION) return;

  const cm = strapi.store({ type: 'plugin', name: 'content_manager' });
  for (const layout of LAYOUTS) {
    const key = layout.component ? `configuration_components::${layout.uid}` : `configuration_content_types::${layout.uid}`;
    const config = (await cm.get({ key })) as {
      settings: Record<string, unknown>;
      metadatas: Record<string, { edit: Record<string, unknown>; list: Record<string, unknown> }>;
      layouts: { list: string[]; edit: Array<Array<{ name: string; size: number }>> };
    } | null;
    if (!config) continue; // Strapi writes defaults on first boot; we refine them next start

    const known = new Set(Object.keys(config.metadatas));
    const rows = layout.edit
      .map((row) => row.filter(([name]) => known.has(name)).map(([name, size]) => ({ name, size })))
      .filter((row) => row.length > 0);
    // Anything not placed above keeps a slot at the end rather than vanishing.
    const placed = new Set(rows.flat().map((f) => f.name));
    const editable = new Set(config.layouts.edit.flat().map((f) => f.name));
    for (const name of editable) if (!placed.has(name)) rows.push([{ name, size: 6 }]);

    if (layout.component) {
      config.layouts = { ...config.layouts, edit: rows };
    } else {
      config.settings = {
        ...config.settings,
        defaultSortBy: layout.sortBy,
        defaultSortOrder: layout.sortOrder,
        ...(layout.title ? { mainField: layout.title } : {}),
        ...(layout.pageSize ? { pageSize: layout.pageSize } : {}),
      };
      config.layouts = { ...config.layouts, list: (layout.list || []).filter((f) => known.has(f) || f === 'id'), edit: rows };
    }
    for (const [name, meta] of Object.entries(layout.fields)) {
      if (!config.metadatas[name]) continue;
      config.metadatas[name].edit = {
        ...config.metadatas[name].edit,
        label: meta.label,
        ...(meta.description !== undefined ? { description: meta.description } : {}),
        ...(meta.editable === false ? { editable: false } : {}),
      };
      if (config.metadatas[name].list) config.metadatas[name].list = { ...config.metadatas[name].list, label: meta.label };
    }
    await cm.set({ key, value: config });
  }
  await store.set({ key: 'layout_version', value: LAYOUT_VERSION });
  strapi.log.info(`[harnesslink] editor layouts applied (${LAYOUT_VERSION})`);
}

// WordPress habits, applied whenever a story is saved through Strapi:
// - first publish stamps `publishDate` (migrated stories keep their
//   WordPress date; later edits keep it);
// - publishing adds the main section to All sections, so the story is on its
//   country page;
// - a new story with no byline gets the writer whose profile email matches
//   the signed-in admin;
// - an empty standfirst is filled from the opening of the story.
const ARTICLE = 'api::article.article';
const EXCERPT_LENGTH = 200;

function excerptFrom(html: string): string {
  const firstPara = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? html;
  const text = firstPara
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&rsquo;/g, '\u2019')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= EXCERPT_LENGTH) return text;
  return `${text.slice(0, text.lastIndexOf(' ', EXCERPT_LENGTH)).replace(/[,;:.\s]+$/, '')}\u2026`;
}

function relationEmpty(rel: unknown): boolean {
  if (rel == null) return true;
  if (Array.isArray(rel)) return rel.length === 0;
  const r = rel as { connect?: unknown[]; set?: unknown[] };
  return !r.connect?.length && !r.set?.length;
}

function newsroomDefaults(strapi: Core.Strapi) {
  strapi.documents.use(async (ctx, next) => {
    if (ctx.uid !== ARTICLE) return next();
    const docs = strapi.documents(ARTICLE);
    const params = ctx.params as { documentId?: string; data?: Record<string, any> };

    if ((ctx.action === 'create' || ctx.action === 'update') && params.data) {
      const data = params.data;
      if (!data.excerpt && typeof data.bodyHtml === 'string' && data.bodyHtml.trim()) {
        data.excerpt = excerptFrom(data.bodyHtml);
      }
      if (data.runnerGuide && typeof data.runnerGuide === 'object') {
        await fillRunnerGuide(data.runnerGuide);
      }
      if (data.raceMap && typeof data.raceMap === 'object' && !(params.documentId && mapDrafterSaving.has(params.documentId))) {
        await fillRaceMap(data.raceMap);
      }
      if (ctx.action === 'create' && relationEmpty(data.authors)) {
        const email = strapi.requestContext.get()?.state?.user?.email;
        if (email) {
          const author = await strapi.documents('api::author.author').findFirst({
            filters: { email: { $eqi: email } },
            fields: ['documentId'],
          });
          if (author) data.authors = { connect: [{ documentId: author.documentId }] };
        }
      }
    }

    if (ctx.action === 'publish' && params.documentId) {
      const draft = await docs.findOne({ documentId: params.documentId, status: 'draft', fields: ['publishDate'] });
      if (draft && !draft.publishDate) {
        await docs.update({ documentId: params.documentId, data: { publishDate: new Date().toISOString() } as never });
      }
      // The main section always counts as one of the story's sections: country
      // pages list a story by All sections, which sits behind "More options".
      const filed: any = await docs.findOne({ documentId: params.documentId, status: 'draft', fields: ['documentId'], populate: { primaryCategory: { fields: ['name'] }, categories: { fields: ['name'] } } } as never);
      const main = filed?.primaryCategory?.documentId;
      if (main && !filed.categories?.some((c: any) => c.documentId === main)) {
        await docs.update({ documentId: params.documentId, data: { categories: { connect: [{ documentId: main }] } } as never });
      }
      // Our team's stories go out as Harnesslink Media, whoever's name is on the draft.
      const named: any = await docs.findOne({ documentId: params.documentId, status: 'draft', fields: ['documentId'], populate: { authors: { fields: ['name'] } } } as never);
      const isTeam = (a: { name?: string }) => TEAM.has(String(a.name || '').trim().toLowerCase());
      if (named?.authors?.some(isTeam)) {
        const house = await findOrCreateAuthor(strapi, 'Harnesslink Media');
        const rest = named.authors.filter((a: any) => !isTeam(a)).map((a: any) => a.documentId);
        await docs.update({ documentId: params.documentId, data: { authors: { set: [...new Set([house, ...rest])] } } as never });
      }
    }
    const result: any = await next();
    const id = params.documentId || result?.documentId;
    const raceMap = params.data?.raceMap;
    if ((ctx.action === 'create' || ctx.action === 'update') && raceMap?.draftWithClaude && id && !mapDrafterSaving.has(id)) {
      draftRaceMap(strapi, id);
    }
    return result;
  });
}

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    registerAuthorCheck(strapi); // first, so nothing changes on a story that can't be published yet
    registerPhotoCaptions(strapi);
    newsroomDefaults(strapi);
    registerStoryAddress(strapi);
    registerRevisionCapture(strapi);
    registerDashboardRoutes(strapi);
    registerRevisionRoutes(strapi);
    registerSocialRoutes(strapi);
    registerAdReportRoutes(strapi);
    registerDirectoryNotices(strapi);
    registerDirectoryReportRoutes(strapi);
    registerStoryStatsRoutes(strapi);
    registerRaceAnalysisRoutes(strapi);
    registerStoryBuilderRoutes(strapi);
    registerPhotoRoutes(strapi);
    registerStorySearchRoutes(strapi);
    registerSecurityRoutes(strapi);
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await ensureIndexes(strapi);
    await ensureAdStats(strapi);
    await ensureListingStats(strapi);
    await ensureStoryStats(strapi);
    await ensurePollTable(strapi);
    await ensurePhotoTable(strapi);
    await ensureEmailIntakeTable(strapi);
    registerUploadSync(strapi);
    registerPhotoCredits(strapi);
    await backfillUploads(strapi);
    await grantPublicRead(strapi);
    await authorsCannotPublish(strapi);
    await grantEditorFields(strapi);
    await linkAdvertisers(strapi);
    await applyEditorLayouts(strapi);
    await applyPluginSettings(strapi);
    await seedMenus(strapi);
    await setupReaders(strapi);
    await seedTracks(strapi);
    await grantRaceCalendar(strapi);
    seedRaceCalendar(strapi).catch((e) => strapi.log.error(`[race-calendar] not loaded: ${e.message}`));
  },
};

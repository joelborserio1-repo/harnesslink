import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

// POST /api/missed-paths/log { path, referer } — the site's 404 page reports
// real misses here, so they can be fixed with redirects.
export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async log(ctx: Context) {
    const body = (ctx.request.body || {}) as { path?: string; referer?: string };
    const path = String(body.path || '').slice(0, 500);
    if (!path.startsWith('/')) {
      ctx.status = 204;
      return;
    }
    const referer = body.referer ? String(body.referer).slice(0, 500) : undefined;
    const now = new Date();
    // One statement for a path already known: this runs on every miss.
    const known = await strapi.db
      .connection('missed_paths')
      .where({ path })
      .update({ hits: strapi.db.connection.raw('hits + 1'), last_seen_at: now, ...(referer ? { last_referer: referer } : {}) });
    if (!known) {
      await strapi.documents('api::missed-path.missed-path').create({
        data: { path, hits: 1, lastReferer: referer, lastSeenAt: now },
      });
    }
    ctx.status = 204;
  },
});

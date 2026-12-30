import type { Core } from '@strapi/strapi';

// Keeps the newsroom usable however hard the website is hit. When this many
// website reads are already being worked on, the next is refused at once
// ("busy, try again") and the website uses the copy it has. Without a limit
// they queued: on 30 Dec 2026 the wait reached 15 minutes, long after anyone
// was listening, and the newsroom and the site went down together.
//
// Never refuses the newsroom itself (/admin, /content-manager, /upload...) or
// readers signing in, commenting, subscribing or writing to us.
const MOST = Number(process.env.MAX_SITE_READS) || 60;
let working = 0;
let refused = 0;
let lastNote = 0;

const siteRead = (method: string, path: string) =>
  path.startsWith('/api/') && !path.startsWith('/api/readers/') && (method === 'GET' || path === '/api/missed-paths/log');

export default (_config: unknown, { strapi }: { strapi: Core.Strapi }) =>
  async (ctx: any, next: () => Promise<void>) => {
    if (!siteRead(ctx.method, ctx.path)) return next();
    if (working >= MOST) {
      refused++;
      if (Date.now() - lastNote > 60_000) {
        lastNote = Date.now();
        strapi.log.warn(`[busy] ${working} website reads at once; ${refused} refused since the start`);
      }
      ctx.status = 503;
      ctx.set('Retry-After', '5');
      ctx.body = { data: null, error: { status: 503, name: 'Busy', message: 'Try again in a few seconds.' } };
      return;
    }
    working++;
    try {
      await next();
    } finally {
      working--;
    }
  };

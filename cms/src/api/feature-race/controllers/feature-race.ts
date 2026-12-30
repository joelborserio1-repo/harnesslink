import { factories } from '@strapi/strapi';
import { publicCalendar } from '../../../race-calendar';

export default factories.createCoreController('api::feature-race.feature-race', ({ strapi }) => ({
  // GET /api/feature-races/calendar: the whole calendar in one answer (Strapi's
  // own list stops at 100). 503 until the calendar is loaded, so the website
  // keeps its built-in dates rather than showing half of them.
  async calendar(ctx) {
    const rows = await publicCalendar(strapi);
    if (!rows) {
      ctx.status = 503;
      ctx.body = { error: { status: 503, message: 'The race calendar is loading' } };
      return;
    }
    ctx.set('Cache-Control', 'public, max-age=60');
    ctx.body = { data: rows };
  },
}));

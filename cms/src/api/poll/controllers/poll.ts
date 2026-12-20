import { createHash, timingSafeEqual } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

export const POLL_TABLE = 'hl_poll_votes';
const PER_DAY = 20; // votes per poll per reader (IP) per day, as on the WordPress poll

// Votes per story and choice. Created at start-up (see src/index.ts).
export async function ensurePollTable(strapi: Core.Strapi) {
  const db = strapi.db.connection;
  if (await db.schema.hasTable(POLL_TABLE)) return;
  await db.schema.createTable(POLL_TABLE, (t) => {
    t.string('document_id', 64).notNullable();
    t.string('choice', 40).notNullable();
    t.integer('votes').notNullable().defaultTo(0);
    t.primary(['document_id', 'choice']);
  });
}

const recent = new Map<string, number>();

export default ({ strapi }: { strapi: Core.Strapi }) => {
  const pollOf = async (documentId: string) => {
    const story = (await strapi.documents('api::article.article').findOne({
      documentId,
      status: 'published',
      fields: ['documentId'],
      populate: { poll: { populate: { options: true } } },
    } as any)) as any;
    const poll = story?.poll;
    return poll?.options?.length ? poll : null;
  };

  const results = async (documentId: string, poll: any) => {
    const rows: { choice: string; votes: number }[] = await strapi.db.connection(POLL_TABLE).where({ document_id: documentId });
    const count = new Map(rows.map((r) => [r.choice, Number(r.votes)]));
    const options = poll.options.map((o: any) => ({ key: o.key, label: o.label, votes: count.get(o.key) || 0 }));
    const total = options.reduce((n: number, o: any) => n + o.votes, 0);
    return {
      open: poll.open !== false,
      total,
      options: options.map((o: any) => ({ ...o, pct: total ? Math.round((o.votes / total) * 100) : 0 })),
    };
  };

  // The site passes the reader's IP (shared secret); anything else counts by the caller's own address.
  const readerOf = (ctx: Context) => {
    const secret = Buffer.from(process.env.PREVIEW_SECRET || '');
    const sent = Buffer.from(String(ctx.get('x-hl-site') || ''));
    const trusted = secret.length > 0 && sent.length === secret.length && timingSafeEqual(sent, secret);
    const ip = (trusted && ctx.get('x-hl-ip')) || ctx.request.ip || '';
    return createHash('sha256').update(`${process.env.APP_KEYS || ''}|${ip}`).digest('hex').slice(0, 20);
  };

  return {
    // GET /api/polls/:documentId → { open, total, options: [{ key, label, votes, pct }] }
    async results(ctx: Context) {
      const poll = await pollOf(ctx.params.documentId);
      if (!poll) return ctx.notFound('No poll');
      ctx.set('Cache-Control', 'no-store');
      ctx.body = await results(ctx.params.documentId, poll);
    },

    // POST /api/polls/:documentId/vote { choice }
    async vote(ctx: Context) {
      const documentId = ctx.params.documentId;
      const poll = await pollOf(documentId);
      if (!poll) return ctx.notFound('No poll');
      if (poll.open === false) return ctx.forbidden('This poll has closed.');
      const choice = String((ctx.request.body as any)?.choice || '');
      if (!poll.options.some((o: any) => o.key === choice)) return ctx.badRequest('Unknown choice');

      const day = new Date().toISOString().slice(0, 10);
      const key = `${documentId}|${readerOf(ctx)}|${day}`;
      const n = recent.get(key) || 0;
      if (n >= PER_DAY) {
        ctx.status = 429;
        ctx.body = { error: { message: 'You’ve voted plenty today — thanks!' } };
        return;
      }
      recent.set(key, n + 1);
      if (recent.size > 50_000) recent.clear();

      await strapi.db.connection.raw(
        `INSERT INTO ${POLL_TABLE} (document_id, choice, votes) VALUES (?, ?, 1)
         ON CONFLICT (document_id, choice) DO UPDATE SET votes = ${POLL_TABLE}.votes + 1`,
        [documentId, choice]
      );
      ctx.set('Cache-Control', 'no-store');
      ctx.body = { ...(await results(documentId, poll)), voted: choice };
    },
  };
};

import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';
import { ZONES, advertiserKey, marketOf, pickForPages, showsIn, widePartner, type Zone } from '../zones';
import { isBot, recordAdEvent } from '../stats';

const UID = 'api::ad.ad';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  // GET /api/ads/live?country=AU — { ads: { zone: [creative, …] } } for every
  // booked zone, keeping only ads that run in the reader's country.
  async live(ctx: Context) {
    const market = marketOf(String(ctx.query.country || ''));
    const now = new Date().toISOString();
    const ads = await strapi.documents(UID).findMany({
      filters: {
        active: true,
        $and: [
          { $or: [{ startsAt: { $null: true } }, { startsAt: { $lte: now } }] },
          { $or: [{ endsAt: { $null: true } }, { endsAt: { $gte: now } }] },
        ],
      },
      populate: { image: { fields: ['url', 'width', 'height', 'alternativeText'] } },
      limit: 500,
    });

    type AdDoc = (typeof ads)[number] & { weight?: number | null };
    const byZone: Record<string, AdDoc[]> = {};
    for (const ad of ads as AdDoc[]) if (ad.zone && showsIn(ad as never, market)) (byZone[ad.zone] ||= []).push(ad);

    const out: Record<string, unknown[]> = {};
    // One page never shows the same advertiser twice while others are waiting.
    for (const [zone, list] of Object.entries(pickForPages(byZone, (ad) => advertiserKey(ad.linkUrl) || ad.documentId))) {
      out[zone] = list.map((ad) => {
        const image = ad.image as { url?: string; width?: number; height?: number } | null;
        const wide: any = ZONES[zone as Zone]?.format === 'banner' && !ad.html ? widePartner(ad, byZone['home-billboard'] as (typeof ad)[]) : null;
        const wideUrl = wide && !wide.html ? (wide.image?.url ?? wide.imageUrl) : null;
        return {
          id: ad.documentId,
          zone: ad.zone,
          image_url: image?.url ?? ad.imageUrl ?? null,
          width: ad.imageWidth ?? image?.width ?? null,
          height: ad.imageHeight ?? image?.height ?? null,
          ...(wideUrl && { wide: { image_url: wideUrl, width: wide.imageWidth ?? wide.image?.width ?? 1360, height: wide.imageHeight ?? wide.image?.height ?? 150 } }),
          html: ad.html || null,
          alt: ad.alt || ad.name,
          click_url: `/ad/${ad.documentId}/click/`,
        };
      });
    }

    ctx.set('Cache-Control', 'no-store');
    ctx.body = { ads: out };
  },

  // GET /api/ads/:documentId/click — count the click, then go to the advertiser.
  async click(ctx: Context) {
    const { documentId } = ctx.params;
    const ad = await strapi.documents(UID).findOne({ documentId, fields: ['linkUrl'] });
    if (ad && !isBot(ctx)) {
      await strapi.db.connection('ads').where({ document_id: documentId }).increment('clicks', 1);
      await recordAdEvent(strapi, ctx, documentId, 'clicks').catch((e) => strapi.log.warn(`[ads] ${e.message}`));
    }
    ctx.status = 302;
    ctx.redirect(ad?.linkUrl || '/');
  },

  // POST /api/ads/:documentId/impression — one viewable impression.
  async impression(ctx: Context) {
    if (isBot(ctx)) {
      ctx.status = 204;
      return;
    }
    const counted = await strapi.db.connection('ads').where({ document_id: ctx.params.documentId }).increment('impressions', 1);
    // Only real ads get a report row.
    if (Number(counted) > 0) await recordAdEvent(strapi, ctx, ctx.params.documentId, 'impressions').catch((e) => strapi.log.warn(`[ads] ${e.message}`));
    ctx.status = 204;
  },
});

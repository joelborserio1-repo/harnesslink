import { open } from 'node:fs/promises';
import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';
import { LEAD, LISTING, daysAgo, esc, listingReport, pathOf, publicId, reviewLink, toOffice } from '../../../directory';
import { absoluteUrl } from '../../../photos';
import { today } from '../../ad/stats';
import { DIRECTORY_TYPES, byKey } from '../types';

// A signed-in reader's own directory listings: create one (it waits for an
// editor's approval), change it, add photos, see what it did and who enquired.
// Called by the website's server with the reader's token, like the other
// /readers routes. Text from listers is stored as plain text, never HTML.

const MAX_WAITING = 5;
const PHOTOS = { free: 1, full: 12 };
const MAX_PHOTO = 10 * 1024 * 1024;
const POPULATE = { owner: true, contact: true, profileImage: true, gallery: { populate: { image: true } } } as any;

const TEXT: Record<string, number> = { name: 120, studName: 160, suburb: 80, region: 80, country: 80, shortSummary: 600 };
const FULL_TEXT: Record<string, number> = { tagline: 160, profileBio: 6000, statusNote: 160, serviceFee: 120, raceRecord: 160, yearOfBirth: 4, colour: 40 };

const tidy = (v: unknown, max: number) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/\r/g, '').trim().slice(0, max);
const link = (v: unknown) => {
  const t = tidy(v, 300);
  if (!t) return { ok: true, url: null };
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return { ok: /^https?:$/.test(u.protocol) && u.hostname.includes('.'), url: u.toString() };
  } catch {
    return { ok: false, url: null };
  }
};
// What the file really is, from its first bytes; the name and type sent with
// it can't be trusted.
async function photoType(path: string): Promise<string | null> {
  const f = await open(path, 'r');
  try {
    const { buffer: b } = await f.read(Buffer.alloc(12), 0, 12, 0);
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
    return null;
  } finally {
    await f.close();
  }
}
const plain = (html: string | null) =>
  String(html ?? '').replace(/<\/p>\s*/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#0?39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

export default ({ strapi }: { strapi: Core.Strapi }) => {
  const docs = () => strapi.documents(LISTING);
  const fail = (ctx: Context, status: number, message: string) => {
    ctx.status = status;
    ctx.body = { error: { message } };
  };
  const reader = (ctx: Context) => (strapi.service('api::reader.accounts') as any).fromToken(ctx.get('authorization'));
  const own = async (ctx: Context) => {
    const me = await reader(ctx);
    if (!me) return fail(ctx, 401, 'Please sign in again.'), null;
    const l: any = await docs().findFirst({ filters: { documentId: String(ctx.params.id), owner: { id: me.id } } as any, populate: POPULATE });
    if (!l) return fail(ctx, 404, 'We couldn’t find that listing in your account.'), null;
    return { me, l };
  };

  const view = (l: any) => ({
    id: l.documentId,
    publicId: publicId(l),
    name: l.name,
    type: l.directoryType,
    typeLabel: byKey(l.directoryType)?.singular ?? null,
    orgLabel: byKey(l.directoryType)?.org_label ?? null,
    plan: l.isPaying ? 'full' : 'free',
    status: l.listingStatus || 'live',
    path: pathOf(l),
    gait: l.gait,
    racingId: l.racingId ?? null,
    reportEmails: l.reportEmails !== false,
    ...Object.fromEntries([...Object.keys(TEXT), ...Object.keys(FULL_TEXT)].map((k) => [k, k === 'profileBio' ? plain(l[k]) : l[k] ?? ''])),
    contactEmail: l.contact?.email ?? '',
    phone: l.contact?.phone ?? '',
    website: l.contact?.studWebsite || l.contact?.website || '',
    address: l.contact?.address ?? '',
    bookingUrl: l.bookingUrl ?? '',
    photos: [
      ...(l.profileImage?.url || l.profileImageUrl ? [{ id: 'main', url: absoluteUrl(l.profileImage?.url || l.profileImageUrl), main: true }] : []),
      ...(l.gallery || []).filter((g: any) => g.mediaType !== 'video').map((g: any) => ({ id: String(g.id), url: absoluteUrl(g.image?.url || g.url), main: false })),
    ],
    videos: (l.gallery || []).filter((g: any) => g.mediaType === 'video').map((g: any) => g.url),
    maxPhotos: l.isPaying ? PHOTOS.full : PHOTOS.free,
  });

  // Checks the form and returns what to save. Full-listing fields are ignored
  // on a free listing.
  const read = (b: Record<string, unknown>, l: any | null): { error?: string; data?: any } => {
    const data: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(b, k);
    for (const [k, max] of Object.entries(TEXT)) if (has(k)) data[k] = tidy(b[k], max) || null;
    if (l?.isPaying) {
      for (const [k, max] of Object.entries(FULL_TEXT)) {
        if (!has(k)) continue;
        // Leave an untouched bio alone: it may hold formatting from the old site.
        if (k === 'profileBio' && tidy(b[k], max) === plain(l.profileBio)) continue;
        // The bio is shown as HTML on the site, so a lister's text is escaped.
        data[k] = (k === 'profileBio' ? esc(tidy(b[k], max)) : tidy(b[k], max)) || null;
      }
      if (has('bookingUrl')) {
        const u = link(b.bookingUrl);
        if (!u.ok) return { error: 'The booking link isn’t a web address.' };
        data.bookingUrl = u.url;
      }
    }
    if ((!l || has('name')) && !data.name) return { error: 'Please give the listing a name.' };
    if (has('gait') && ['Pacer', 'Trotter'].includes(String(b.gait))) data.gait = b.gait;
    if (has('racingId')) data.racingId = Number(b.racingId) > 0 ? Math.floor(Number(b.racingId)) : null;
    if (has('reportEmails')) data.reportEmails = !!b.reportEmails;

    const contact: any = l?.contact ? { id: l.contact.id } : {};
    if (has('contactEmail') || !l) {
      const email = tidy(b.contactEmail, 200);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Please give an email address for enquiries.' };
      contact.email = email;
    }
    if (has('phone')) contact.phone = tidy(b.phone, 60) || null;
    if (has('address')) contact.address = tidy(b.address, 300) || null;
    if (has('website')) {
      const u = link(b.website);
      if (!u.ok) return { error: 'The website isn’t a web address.' };
      contact.website = u.url;
      contact.studWebsite = null;
    }
    data.contact = contact;

    if (l?.isPaying && Array.isArray(b.videos)) {
      const videos = b.videos.map((v) => tidy(v, 300)).filter(Boolean).slice(0, 4);
      if (videos.some((v) => !/^https:\/\/([\w-]+\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(v))) return { error: 'Videos need to be YouTube or Vimeo links.' };
      const old = l.gallery || [];
      data.gallery = [
        ...old.filter((g: any) => g.mediaType !== 'video').map((g: any) => ({ id: g.id })),
        ...videos.map((url) => { const same = old.find((g: any) => g.mediaType === 'video' && g.url === url); return same ? { id: same.id } : { mediaType: 'video', url }; }),
      ];
    }
    return { data };
  };

  const fresh = async (documentId: string) => view(await docs().findOne({ documentId, populate: POPULATE }));

  return {
    // GET /readers/listings
    async mine(ctx: Context) {
      const me = await reader(ctx);
      if (!me) return fail(ctx, 401, 'Please sign in again.');
      const mine: any[] = await docs().findMany({ filters: { owner: { id: me.id } } as any, populate: POPULATE, sort: 'name:asc', limit: 200 });
      const range = { from: daysAgo(29), to: today() };
      ctx.body = {
        types: DIRECTORY_TYPES.map((t) => ({ key: t.key, singular: t.singular, org_label: t.org_label })),
        listings: await Promise.all(
          mine.map(async (l) => ({
            ...view(l),
            stats: await listingReport(strapi, l.documentId, range),
            leads: (
              await strapi.documents(LEAD).findMany({ filters: { listing: { documentId: l.documentId } } as any, sort: 'submittedAt:desc', limit: 50 })
            ).map((x: any) => ({ id: x.documentId, name: x.contactName, email: x.contactEmail, phone: x.contactPhone, message: x.message, at: x.submittedAt, answered: x.status === 'answered' })),
          }))
        ),
      };
    },

    // POST /readers/listings
    async create(ctx: Context) {
      const me = await reader(ctx);
      if (!me) return fail(ctx, 401, 'Please sign in again.');
      const b = (ctx.request.body || {}) as Record<string, unknown>;
      const type = byKey(String(b.type));
      if (!type) return fail(ctx, 422, 'Please choose a category.');
      const waiting = await docs().count({ filters: { owner: { id: me.id }, listingStatus: 'pending' } as any });
      if (waiting >= MAX_WAITING) return fail(ctx, 429, 'You have five listings waiting for approval. Please wait for those first.');
      const { error, data } = read(b, null);
      if (error) return fail(ctx, 422, error);
      // New ids start well clear of the WordPress ones, which addresses use.
      const top = await strapi.db.connection('directory_listings').max({ m: 'legacy_id' });
      const slug = await strapi.plugin('content-manager').service('uid').generateUIDField({ contentTypeUID: LISTING, field: 'slug', data });
      const l: any = await docs().create({
        data: { ...data, slug, directoryType: type.key, legacyId: Math.max(100000, Number((top as any)[0]?.m) || 0) + 1, isPaying: false, isFeatured: false, listingStatus: 'pending', owner: me.id } as any,
      });
      await toOffice(strapi, `New free listing to approve: ${l.name}`, `<p><b>${esc(l.name)}</b> (${esc(type.singular)}) was submitted by ${esc(me.firstName || '')} ${esc(me.lastName || '')}, ${esc(me.email)}.</p><p style="white-space:pre-line">${esc(l.shortSummary)}</p><p>To approve it, change Status from pending to live: <a href="${esc(reviewLink(l))}">open the listing</a>.</p>`, me.email);
      ctx.status = 201;
      ctx.body = { listing: await fresh(l.documentId) };
    },

    // PUT /readers/listings/:id
    async update(ctx: Context) {
      const mine = await own(ctx);
      if (!mine) return;
      const { error, data } = read((ctx.request.body || {}) as Record<string, unknown>, mine.l);
      if (error) return fail(ctx, 422, error);
      await docs().update({ documentId: mine.l.documentId, data: { ...data, ownerEditedAt: new Date().toISOString() } });
      ctx.body = { listing: await fresh(mine.l.documentId) };
    },

    // POST /readers/listings/:id/photo (multipart, field "photo")
    async addPhoto(ctx: Context) {
      const mine = await own(ctx);
      if (!mine) return;
      const { l } = mine;
      const f: any = [(ctx.request as any).files?.photo].flat()[0];
      if (!f) return fail(ctx, 422, 'Please choose a photo.');
      if (f.size > MAX_PHOTO) return fail(ctx, 422, 'That photo is over 10 MB. Please choose a smaller one.');
      const type = await photoType(f.filepath);
      if (!type) return fail(ctx, 422, 'Photos need to be JPG, PNG or WebP.');
      const photos = view(l).photos;
      if (l.isPaying && photos.length >= PHOTOS.full) return fail(ctx, 422, `You can have up to ${PHOTOS.full} photos. Remove one first.`);
      f.originalFilename = `directory-${l.slug}-${Date.now()}.${type}`;
      f.mimetype = type === 'jpg' ? 'image/jpeg' : `image/${type}`;
      let file: any;
      try {
        [file] = await strapi.plugin('upload').service('upload').upload({ data: { fileInfo: { name: f.originalFilename, alternativeText: l.name } }, files: f });
      } catch (e) {
        strapi.log.warn(`[directory] photo upload: ${(e as Error).message}`);
        return fail(ctx, 422, 'We couldn’t read that photo. Please try another.');
      }
      const asMain = !l.isPaying || !photos.some((p) => p.main);
      await docs().update({
        documentId: l.documentId,
        data: (asMain
          ? { profileImage: file.id, ownerEditedAt: new Date().toISOString() }
          : { gallery: [...(l.gallery || []).map((g: any) => ({ id: g.id })), { mediaType: 'image', url: file.url, image: file.id }], ownerEditedAt: new Date().toISOString() }) as any,
      });
      ctx.body = { listing: await fresh(l.documentId) };
    },

    // DELETE /readers/listings/:id/photo/:photo — takes it off the listing.
    async removePhoto(ctx: Context) {
      const mine = await own(ctx);
      if (!mine) return;
      const { l } = mine;
      const data: any = ctx.params.photo === 'main'
        ? { profileImage: null, profileImageUrl: null }
        : { gallery: (l.gallery || []).filter((g: any) => String(g.id) !== ctx.params.photo).map((g: any) => ({ id: g.id })) };
      await docs().update({ documentId: l.documentId, data });
      ctx.body = { listing: await fresh(l.documentId) };
    },

    // PUT /readers/listings/:id/leads/:lead { answered }
    async markLead(ctx: Context) {
      const mine = await own(ctx);
      if (!mine) return;
      const lead: any = await strapi.documents(LEAD).findFirst({ filters: { documentId: String(ctx.params.lead), listing: { documentId: mine.l.documentId } } as any });
      if (!lead) return fail(ctx, 404, 'We couldn’t find that enquiry.');
      const answered = !!(ctx.request.body as any)?.answered;
      await strapi.documents(LEAD).update({ documentId: lead.documentId, data: { status: answered ? 'answered' : 'new' } as any });
      ctx.body = { ok: true, answered };
    },
  };
};

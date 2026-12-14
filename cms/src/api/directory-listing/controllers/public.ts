import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';
import { KINDS, LEAD, LIVE, deliverLead, esc, pathOf, publicId, recordListingEvent, reviewLink, toOffice, type Kind } from '../../../directory';
import { DIRECTORY_TYPES, byKey, byUrl } from '../types';

const UID = 'api::directory-listing.directory-listing';

type Media = { url?: string } | null | undefined;
type Listing = Record<string, any>;

const blank = (v: unknown) => (v === undefined || v === null || v === '' ? null : v);

const image = (l: Listing) => (l.profileImage as Media)?.url ?? blank(l.profileImageUrl);

// Some listings came over with another horse's photos attached (Village
// Mystic's gallery was all Walner). A picture whose file name or caption names
// a different listing, and not this one, is never shown.
const squash = (v: unknown) => {
  let t = String(v ?? '');
  try { t = decodeURIComponent(t); } catch { /* leave as is */ }
  return t.toLowerCase().replace(/[^a-z0-9]/g, '');
};
type Pic = { url: string; text: string };
const pic = (url: unknown, caption?: unknown): Pic | null =>
  url ? { url: String(url), text: squash(String(url).split('/').pop()) + ' ' + squash(caption) } : null;
const names = (p: Pic, name: string) => p.text.includes(squash(name));
const otherHorse = (p: Pic, l: Listing, all: string[]) =>
  !names(p, l.name) && all.some((n) => n !== l.name && squash(n).length > 4 && names(p, n));
const galleryPics = (l: Listing) =>
  (l.gallery || []).filter((g: Listing) => g.mediaType !== 'video').map((g: Listing) => pic((g.image as Media)?.url ?? g.url, g.caption)).filter(Boolean) as Pic[];

// The picture for a listing: one that names it, else the one staff chose.
function photo(l: Listing, all: string[]) {
  const chosen = [pic(image(l)), pic(blank(l.heroImageUrl))].filter(Boolean) as Pic[];
  return ([...chosen, ...galleryPics(l)].find((p) => names(p, l.name)) ?? chosen.find((p) => !otherHorse(p, l, all)))?.url ?? null;
}

const allNames = async (strapi: Core.Strapi): Promise<string[]> =>
  (await strapi.db.connection('directory_listings').select('name')).map((r: any) => r.name);

const first = (v: unknown) => String(v ?? '').split('\n')[0].trim() || null;

function summary(l: Listing, all: string[]) {
  const t = byKey(l.directoryType);
  return {
    id: publicId(l),
    slug: l.slug,
    name: l.name,
    directory_type: l.directoryType,
    type_label: t?.singular ?? null,
    org_label: t?.org_label ?? null,
    stud_name: blank(l.studName),
    country: blank(l.country),
    region: blank(l.region),
    gait: t?.supports_gait ? l.gait : null,
    summary: blank(l.shortSummary),
    is_paying: !!l.isPaying,
    is_featured: !!l.isFeatured,
    profile_image: image(l),
    photo: photo(l, all),
    status_note: blank(l.statusNote),
    service_fee: blank(l.serviceFee),
    sire: first(l.pedigree?.sire),
    dam: first(l.pedigree?.dam),
    path: pathOf(l),
  };
}

function full(l: Listing, all: string[]) {
  const data: Record<string, unknown> = {
    ...summary(l, all),
    stud_master: blank(l.studMaster),
    suburb: blank(l.suburb),
    industry: blank(l.industry),
    coverage: blank(l.coverage),
    profile_bio: blank(l.profileBio),
    race_record: blank(l.raceRecord),
    progeny_note: blank(l.progenyNote),
    racing_id: l.racingId ?? null,
    reachable: !!(l.contact?.email || l.owner), // an enquiry can be sent on to them
    tagline: blank(l.tagline),
    short_summary: blank(l.shortSummary),
    year_of_birth: blank(l.yearOfBirth),
    colour: blank(l.colour),
    sex: blank(l.sex),
    career_earnings: blank(l.careerEarnings),
    hero_image: blank(l.heroImageUrl),
    booking: l.bookingUrl ? { url: l.bookingUrl, label: l.bookingLabel || (l.directoryType === 'stallion' ? 'Book a service' : 'Book now') } : null,
    pedigree: l.pedigree ?? null,
    crosses_intro: blank(l.crossesIntro),
    crosses: (l.crosses || []).map((c: Listing) => ({ title: c.title, description: blank(c.description), examples: blank(c.examples) })),
    gallery: (l.gallery || []).filter((g: Listing) => {
      const p = g.mediaType === 'video' ? null : pic((g.image as Media)?.url ?? g.url, g.caption);
      return !p || !otherHorse(p, l, all);
    }).map((g: Listing) => ({
      media_type: g.mediaType,
      url: (g.image as Media)?.url ?? g.url,
      caption: blank(g.caption),
      description: blank(g.description),
    })),
    related: (l.related || []).map((r: Listing) => summary(r, all)),
    progeny: (l.progeny || []).map((p: Listing) => ({
      name: p.name,
      foaling_date: blank(p.foalingDate),
      country: blank(p.country),
      sex: blank(p.sex),
      dam: blank(p.dam),
      broodmare_sire: blank(p.broodmareSire),
      prizemoney: blank(p.prizemoney),
      mile_rate: blank(p.mileRate),
      starts: p.starts ?? 0,
      wins: p.wins ?? 0,
    })),
  };
  // Contact details are a paid-tier feature.
  if (l.isPaying && l.contact) {
    const c = l.contact;
    data.contact = Object.fromEntries(
      Object.entries({
        phone: c.phone, email: c.email, website: c.website, stud_website: c.studWebsite, address: c.address,
        au: c.contactAu, nz: c.contactNz, us: c.contactUs, fr: c.contactFr, other: c.contactOther,
      }).filter(([, v]) => blank(v) !== null)
    );
  }
  return data;
}

// The same rule as LIVE, for direct database queries.
const isLive = (q: any) => q.whereNull('listing_status').orWhere('listing_status', 'live');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// What a listing card needs.
const CARD = {
  profileImage: { fields: ['url'] },
  pedigree: true,
  gallery: { populate: { image: { fields: ['url'] } } },
} as any;

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  // GET /api/directory — the types with listing counts.
  async hub(ctx: Context) {
    const rows = await strapi.db.connection('directory_listings').where(isLive).select('directory_type').count({ n: '*' }).groupBy('directory_type');
    const counts: Record<string, number> = Object.fromEntries(rows.map((r: any) => [r.directory_type, Number(r.n)]));
    ctx.body = {
      types: DIRECTORY_TYPES.map((t) => ({ key: t.key, url: t.url, singular: t.singular, plural: t.plural, org_label: t.org_label, count: counts[t.key] || 0 })),
      total: Object.values(counts).reduce((a, b) => a + b, 0),
    };
  },

  // GET /api/directory/:type?country= — listings of one type, featured first.
  async type(ctx: Context) {
    const t = byUrl(ctx.params.type);
    if (!t) return ctx.notFound();
    const country = ctx.query.country ? String(ctx.query.country) : '';
    const listings = await strapi.documents(UID).findMany({
      filters: { $and: [LIVE, { directoryType: t.key, ...(country ? { country } : {}) }] } as any,
      sort: ['isFeatured:desc', 'isPaying:desc', 'name:asc'],
      populate: CARD,
      limit: 1000,
    });
    const all = await allNames(strapi);
    const countryRows = await strapi.db
      .connection('directory_listings')
      .where(isLive)
      .andWhere({ directory_type: t.key })
      .whereNotNull('country')
      .whereNot('country', '')
      .distinct('country')
      .orderBy('country');
    ctx.body = {
      type: { key: t.key, url: t.url, singular: t.singular, plural: t.plural, org_label: t.org_label, supports_gait: t.supports_gait },
      countries: countryRows.map((r: any) => r.country),
      listings: listings.map((l) => summary(l as Listing, all)),
    };
  },

  // GET /api/directory/:type/:id — one profile, by public id.
  async show(ctx: Context) {
    const id = Number(ctx.params.id);
    if (!Number.isFinite(id)) return ctx.notFound();
    const populate = {
      ...CARD,
      contact: true,
      owner: { fields: ['id'] },
      progeny: true,
      crosses: true,
      related: { populate: CARD },
    } as any;
    const listing =
      (await strapi.documents(UID).findFirst({ filters: { $and: [LIVE, { legacyId: id }] } as any, populate })) ||
      (await strapi.documents(UID).findFirst({ filters: { $and: [LIVE, { id, legacyId: { $null: true } }] } as any, populate }));
    if (!listing) return ctx.notFound();
    ctx.body = { listing: full(listing as Listing, await allNames(strapi)) };
  },

  // POST /api/directory-enquiries/submit — "list my business" form.
  async enquire(ctx: Context) {
    const b = (ctx.request.body || {}) as Record<string, unknown>;
    const s = (k: string, max = 255) => String(b[k] ?? '').replace(k === 'message' ? /\r/g : /[\r\n]+/g, ' ').trim().slice(0, max);
    // A field people never see; only form-filling bots complete it.
    if (s('website')) {
      ctx.status = 201;
      ctx.body = { ok: true };
      return;
    }
    if (!EMAIL.test(s('email')) || !s('name')) {
      ctx.status = 422;
      ctx.body = { error: 'Please give your name and a valid email address.' };
      return;
    }
    const about = Number(b.listing_id)
      ? await strapi.documents(UID).findFirst({ filters: { legacyId: Number(b.listing_id) }, fields: ['name', 'slug', 'legacyId', 'directoryType'] as any })
      : null;
    await strapi.documents('api::directory-enquiry.directory-enquiry').create({
      data: {
        ...(about ? { listing: about.documentId as any } : {}),
        contactName: s('name'), contactEmail: s('email'), contactPhone: s('phone'), listingType: s('listing_type', 60),
        studName: s('stud_name'), country: s('country', 80), region: s('region', 80), message: s('message', 5000),
        status: 'new', submittedAt: new Date().toISOString(),
      },
    });
    await toOffice(
      strapi,
      `Directory enquiry: ${about?.name || s('stud_name') || s('name')}`,
      `<p>${[s('name'), s('email'), s('phone'), s('stud_name'), s('region'), s('country')].filter(Boolean).map(esc).join('<br>')}</p><p style="white-space:pre-line">${esc(s('message', 5000))}</p>${about ? `<p><a href="${esc(reviewLink(about))}">Open the listing for ${esc(about.name)}</a></p>` : ''}`,
      s('email')
    );
    ctx.status = 201;
    ctx.body = { ok: true };
  },

  // POST /api/directory-leads/submit — a reader contacting a listed business.
  async lead(ctx: Context) {
    const b = (ctx.request.body || {}) as Record<string, unknown>;
    const s = (k: string, max = 255) => String(b[k] ?? '').replace(k === 'message' ? /\r/g : /[\r\n]+/g, ' ').trim().slice(0, max);
    const refuse = (status: number, error: string) => { ctx.status = status; ctx.body = { error }; };
    if (s('website')) { ctx.status = 201; ctx.body = { ok: true }; return; } // bots
    if (!s('name') || !EMAIL.test(s('email'))) return refuse(422, 'Please give your name and a valid email address.');
    if (s('message', 3000).length < 5) return refuse(422, 'Please add a message.');
    const listing: any = await strapi.documents(UID).findFirst({ filters: { $and: [LIVE, { legacyId: Number(b.listing_id) || -1 }] } as any, populate: { contact: true, owner: true } as any });
    if (!listing) return refuse(404, 'That listing is no longer here.');
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const leads = strapi.documents(LEAD);
    const [mine, everyone] = await Promise.all([
      leads.count({ filters: { contactEmail: { $eqi: s('email') }, submittedAt: { $gte: hourAgo } } as any }),
      leads.count({ filters: { submittedAt: { $gte: hourAgo } } as any }),
    ]);
    if (mine >= 6 || everyone >= 120) return refuse(429, 'That’s a lot of enquiries in an hour. Please try again later.');
    const data = { name: s('name', 120), email: s('email', 200), phone: s('phone', 60), message: s('message', 3000) };
    const lead = await leads.create({
      data: { listing: listing.documentId, contactName: data.name, contactEmail: data.email, contactPhone: data.phone || null, message: data.message, status: 'new', submittedAt: new Date().toISOString() } as any,
    });
    await recordListingEvent(strapi, ctx, listing.documentId, 'lead').catch((e) => strapi.log.warn(`[directory] ${e.message}`));
    const delivery = await deliverLead(strapi, listing, data);
    await leads.update({ documentId: lead.documentId, data: { delivery } as any });
    ctx.status = 201;
    ctx.body = { ok: true };
  },

  // POST /api/directory-events/:id/:kind — a view, or a tap on a contact detail.
  async event(ctx: Context) {
    ctx.status = 204;
    const kind = String(ctx.params.kind) as Kind;
    const id = Number(ctx.params.id);
    if (kind === 'lead' || !KINDS.includes(kind) || !Number.isSafeInteger(id)) return;
    const row = await strapi.db.connection('directory_listings').where(isLive).andWhere({ legacy_id: id }).first('document_id');
    if (row) await recordListingEvent(strapi, ctx, row.document_id, kind).catch((e) => strapi.log.warn(`[directory] ${e.message}`));
  },

  // GET /api/directory-search?q= — listings by name or business, for site search.
  async search(ctx: Context) {
    const q = String(ctx.query.q || '').trim().slice(0, 80);
    if (q.length < 3) { ctx.body = { listings: [] }; return; }
    const found = await strapi.documents(UID).findMany({
      filters: { $and: [LIVE, { $or: [{ name: { $containsi: q } }, { studName: { $containsi: q } }] }] } as any,
      sort: ['isFeatured:desc', 'isPaying:desc', 'name:asc'],
      populate: CARD,
      limit: 12,
    });
    const all = found.length ? await allNames(strapi) : [];
    ctx.body = { listings: found.map((l) => summary(l as Listing, all)) };
  },
});

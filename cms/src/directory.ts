import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';
import { countryOf, isBot, today } from './api/ad/stats';
import { byKey } from './api/directory-listing/types';

// The directory's value to the people listed in it: enquiries sent on to them,
// and a count of what their listing did for them.
//
// Emails to listers are OFF until DIRECTORY_EMAIL_LISTERS=true. While off, every
// message goes to the office address instead, marked with who it was meant for,
// so staging can never write to a real stud.

export const LISTING = 'api::directory-listing.directory-listing';
export const LEAD = 'api::directory-lead.directory-lead';
const TABLE = 'hl_listing_daily';
export const KINDS = ['view', 'phone', 'email', 'website', 'booking', 'lead'] as const;
export type Kind = (typeof KINDS)[number];

const site = () => (process.env.SITE_URL || 'https://harnesslink.com').replace(/\/$/, '');
const admin = () => `${(process.env.PUBLIC_URL || '').replace(/\/$/, '')}/admin`;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const oneLine = (s: unknown) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();
const n = (v: number) => v.toLocaleString('en-AU');

export const publicId = (l: any) => (l.legacyId ? Number(l.legacyId) : l.id);
export const pathOf = (l: any) => `/directory/${byKey(l.directoryType)?.url ?? 'listings'}/${publicId(l)}/${l.slug}/`;
// Listings the public may see. Migrated rows have no status; they are live.
export const LIVE = { $or: [{ listingStatus: { $null: true } }, { listingStatus: 'live' }] } as any;

// ---- Counting ----

export async function ensureListingStats(strapi: Core.Strapi) {
  const db = strapi.db.connection;
  if (await db.schema.hasTable(TABLE)) return;
  await db.schema.createTable(TABLE, (t) => {
    t.string('listing_document_id', 64).notNullable();
    t.date('day').notNullable();
    t.string('kind', 12).notNullable();
    t.string('country', 2).notNullable().defaultTo('XX');
    t.integer('n').notNullable().defaultTo(0);
    t.primary(['listing_document_id', 'day', 'kind', 'country']);
    t.index(['day']);
  });
}

export async function recordListingEvent(strapi: Core.Strapi, ctx: Context, documentId: string, kind: Kind) {
  if (isBot(ctx)) return;
  const db = strapi.db.connection;
  await db(TABLE)
    .insert({ listing_document_id: documentId, day: today(), kind, country: countryOf(ctx), n: 1 })
    .onConflict(['listing_document_id', 'day', 'kind', 'country'])
    .merge({ n: db.raw(`${TABLE}.n + 1`) });
}

export type Range = { from: string; to: string };
const zero = () => Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;

export async function listingReport(strapi: Core.Strapi, documentId: string, range: Range) {
  const db = strapi.db.connection;
  const rows: any[] = await db(TABLE)
    .where('listing_document_id', documentId)
    .whereBetween('day', [range.from, range.to])
    .select(db.raw("to_char(day, 'YYYY-MM-DD') as day"), 'kind', 'country', 'n');
  const totals = zero();
  const days = new Map<string, Record<Kind, number>>();
  const countries = new Map<string, number>();
  for (const r of rows) {
    const k = r.kind as Kind;
    const v = Number(r.n);
    totals[k] += v;
    const d = days.get(r.day) ?? zero();
    d[k] += v;
    days.set(r.day, d);
    if (k === 'view') countries.set(r.country, (countries.get(r.country) ?? 0) + v);
  }
  return {
    range,
    totals,
    byDay: [...days].sort((a, b) => a[0].localeCompare(b[0])).map(([day, d]) => ({ day, ...d })),
    byCountry: [...countries].sort((a, b) => b[1] - a[1]).map(([country, views]) => ({ country, views })),
  };
}

export const daysAgo = (d: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(new Date(Date.now() - d * 86_400_000));

// ---- Email ----

const office = (strapi: Core.Strapi) => String(strapi.config.get('plugin::email.settings.defaultReplyTo') || 'office@harnesslink.com');
export const listersOn = () => process.env.DIRECTORY_EMAIL_LISTERS === 'true';

const shell = (body: string) =>
  `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:600px">
<p style="font-family:Georgia,serif;font-size:22px;color:#00205E;margin:0 0 18px">Harnesslink</p>${body}</div>`;
const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${esc(href)}" style="background:#00205E;color:#fff;text-decoration:none;padding:11px 22px;border-radius:99px;font-weight:bold">${esc(label)}</a></p>`;

// Sends and reports how it went; a mail fault never fails the reader's request.
// The same email for programs that show text only (Strapi would send the HTML code).
const plain = (html: string) =>
  html
    .replace(/<br>|<\/(p|tr)>/g, '\n')
    .replace(/<\/td>/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(lt|gt|quot|#39|#039);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"' })[e] ?? "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export async function sendMail(strapi: Core.Strapi, to: string, subject: string, body: string, replyTo?: string): Promise<boolean> {
  try {
    await strapi.plugin('email').service('email').send({ to, subject: oneLine(subject).slice(0, 180), html: shell(body), text: plain(body), ...(replyTo ? { replyTo } : {}) });
    return true;
  } catch (e) {
    strapi.log.warn(`[email] "${oneLine(subject)}" failed: ${(e as Error).message}`);
    return false;
  }
}

export const toOffice = (strapi: Core.Strapi, subject: string, body: string, replyTo?: string) => sendMail(strapi, office(strapi), subject, body, replyTo);

async function toLister(strapi: Core.Strapi, to: string | null, subject: string, body: string, replyTo?: string): Promise<string> {
  if (to && listersOn()) return (await sendMail(strapi, to, subject, body, replyTo)) ? `Emailed to ${to}` : `Email to ${to} failed`;
  const why = to
    ? `Test mode: this would have gone to ${to}. Emails to listers are switched off.`
    : 'We have no email address for this listing. Please pass this on to them.';
  const ok = await toOffice(strapi, `[${to ? 'Directory test' : 'Pass on'}] ${subject}`, `<p style="background:#FFF8E5;border:1px solid #E7C873;padding:10px 14px;border-radius:8px">${esc(why)}</p>${body}`, replyTo);
  return ok ? (to ? 'Sent to the office (lister emails are off)' : 'Sent to the office: no email for this listing') : 'Email failed';
}

const listerEmail = (l: any): string | null => l.contact?.email?.trim() || l.owner?.email || null;

export async function deliverLead(strapi: Core.Strapi, listing: any, lead: { name: string; email: string; phone: string; message: string }) {
  const body = `<p>You have a new enquiry about <a href="${site()}${esc(pathOf(listing))}" style="color:#00205E"><b>${esc(listing.name)}</b></a> from your Harnesslink listing.</p>
<table style="border-collapse:collapse;margin:14px 0">
<tr><td style="padding:4px 14px 4px 0;color:#666">Name</td><td><b>${esc(lead.name)}</b></td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">Email</td><td><a href="mailto:${esc(lead.email)}">${esc(lead.email)}</a></td></tr>
${lead.phone ? `<tr><td style="padding:4px 14px 4px 0;color:#666">Phone</td><td>${esc(lead.phone)}</td></tr>` : ''}</table>
<p style="white-space:pre-line;border-left:3px solid #00205E;padding-left:14px">${esc(lead.message)}</p>
<p>Reply to this email to answer ${esc(lead.name)} directly.</p>
<p style="color:#777;font-size:13px">Harnesslink passes enquiries on as they arrive and doesn't check who sent them. Take the usual care before sending money or bank details.</p>`;
  return toLister(strapi, listerEmail(listing), `New enquiry for ${listing.name}`, body, lead.email);
}

// "Your listing is live" / "you now manage this listing", sent when an editor
// approves a listing or names its owner in the admin.
export function registerDirectoryNotices(strapi: Core.Strapi) {
  strapi.documents.use(async (ctx, next) => {
    const id = (ctx.params as { documentId?: string }).documentId;
    if (ctx.uid !== LISTING || ctx.action !== 'update' || !id) return next();
    const look = () => strapi.documents(LISTING).findOne({ documentId: id, populate: { owner: true, contact: true } as any }) as Promise<any>;
    const before = await look();
    const result = await next();
    const after = await look();
    const owner = after?.owner;
    if (owner && before) {
      const manage = button(`${site()}/my-account/listings/`, 'Manage your listing');
      if (before.listingStatus === 'pending' && after.listingStatus === 'live') {
        await toLister(strapi, owner.email, `${after.name} is live on Harnesslink`, `<p>Hi ${esc(owner.firstName || 'there')},</p><p>Your listing for <b>${esc(after.name)}</b> has been approved: <a href="${site()}${esc(pathOf(after))}" style="color:#00205E">${site()}${esc(pathOf(after))}</a></p><p>Enquiries will come to you by email. You can change your details and see your views and enquiries in your account.</p>${manage}`);
      } else if (before.owner?.id !== owner.id && after.listingStatus !== 'pending') {
        await toLister(strapi, owner.email, `You can now manage ${after.name} on Harnesslink`, `<p>Hi ${esc(owner.firstName || 'there')},</p><p>The directory listing for <b>${esc(after.name)}</b> is now yours to manage. Change your details and see your views and enquiries in your account.</p>${manage}`);
      }
    }
    return result;
  });
}

// ---- Monthly report ----

const monthName = (iso: string) => new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
const LABEL: [Kind, string][] = [['view', 'People who opened your page'], ['lead', 'Enquiries'], ['phone', 'Taps to call'], ['email', 'Taps to email'], ['website', 'Clicks to your website'], ['booking', 'Clicks to book']];

// `on` is the local (New Zealand) date: at 9am Sydney on the 1st it is still
// the last day of the old month in UTC.
export function monthRange(offset: number, on = today()): Range {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const y = Number(on.slice(0, 4));
  const m = Number(on.slice(5, 7)) - 1 + offset;
  return { from: day(new Date(Date.UTC(y, m, 1))), to: day(new Date(Date.UTC(y, m + 1, 0))) };
}

export async function sendMonthlyReports(strapi: Core.Strapi) {
  if (!listersOn()) return { sent: 0, reason: 'DIRECTORY_EMAIL_LISTERS is off' };
  const month = monthRange(-1);
  const prior = monthRange(-2);
  const listings: any[] = await strapi.documents(LISTING).findMany({
    filters: { $and: [LIVE, { $or: [{ isPaying: true }, { owner: { id: { $notNull: true } } }] }, { $or: [{ reportEmails: true }, { reportEmails: { $null: true } }] }] } as any,
    populate: { owner: true, contact: true } as any,
    limit: 5000,
  });
  let sent = 0;
  for (const l of listings) {
    const to = listerEmail(l);
    if (!to) continue;
    const [now, before] = [await listingReport(strapi, l.documentId, month), await listingReport(strapi, l.documentId, prior)];
    if (!now.totals.view) continue; // nothing to show yet
    const rows = LABEL.filter(([k]) => now.totals[k] || k === 'view' || k === 'lead')
      .map(([k, label]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e5e5">${label}</td><td style="padding:8px 0;border-bottom:1px solid #e5e5e5;text-align:right"><b>${n(now.totals[k])}</b></td><td style="padding:8px 0 8px 14px;border-bottom:1px solid #e5e5e5;text-align:right;color:#777">${before.totals.view ? `${n(before.totals[k])} the month before` : ''}</td></tr>`)
      .join('');
    const ok = await toLister(strapi, to, `${l.name} on Harnesslink: ${monthName(month.from)}`, `<p>Here's what your listing for <a href="${site()}${esc(pathOf(l))}" style="color:#00205E"><b>${esc(l.name)}</b></a> did in ${monthName(month.from)}.</p><table style="border-collapse:collapse;width:100%">${rows}</table>${l.owner ? button(`${site()}/my-account/listings/`, 'See your listing') : ''}<p style="color:#777;font-size:13px">Don't want this each month? Reply and we'll stop it${l.owner ? ', or turn it off in your account' : ''}.</p>`);
    if (ok.startsWith('Emailed')) sent += 1;
  }
  strapi.log.info(`[directory] ${sent} monthly reports sent`);
  return { sent };
}

// ---- Newsroom report ----

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function registerDirectoryReportRoutes(strapi: Core.Strapi) {
  const mayRead = (ctx: any) =>
    !strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ctx.state.userAbility, model: LISTING }).cannot.read();
  strapi.server.routes({
    type: 'admin',
    prefix: '',
    routes: [
      {
        method: 'GET',
        path: '/hl-directory/:documentId/report',
        config: { policies: ['admin::isAuthenticatedAdmin'] },
        handler: async (ctx: any) => {
          if (!mayRead(ctx)) return ctx.forbidden();
          const l: any = await strapi.documents(LISTING).findOne({ documentId: ctx.params.documentId, populate: { owner: true, contact: true } as any });
          if (!l) return ctx.notFound();
          const to = ISO.test(String(ctx.query.to)) ? String(ctx.query.to) : today();
          const from = ISO.test(String(ctx.query.from)) ? String(ctx.query.from) : '2000-01-01';
          ctx.body = {
            listing: { name: l.name, url: `${site()}${pathOf(l)}`, leadsGoTo: listerEmail(l), owner: l.owner?.email ?? null, emailsOn: listersOn() },
            ...(await listingReport(strapi, l.documentId, { from, to })),
          };
        },
      },
    ],
  } as any);
}

export const reviewLink = (l: any) => `${admin()}/content-manager/collection-types/${LISTING}/${l.documentId}`;
export { esc };

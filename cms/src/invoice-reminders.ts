import type { Core } from '@strapi/strapi';

// Monthly invoice reminder: on the 1st, one email to the office listing the
// advertisers to invoice (config/cron-tasks.ts). It only reminds staff; it
// never emails an advertiser and never creates an invoice.
//
// Ads say when something runs (start and finish date); the Advertiser says who
// pays, how much and when they were last invoiced.

const TZ = 'Australia/Sydney';
const ADVERTISER = 'api::advertiser.advertiser';
const AD = 'api::ad.ad';

type Ad = { name: string; active?: boolean | null; startsAt?: string | null; endsAt?: string | null };
type Advertiser = {
  documentId: string;
  name: string;
  billing?: string | null;
  amount?: number | string | null;
  currency?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  invoiceNotes?: string | null;
  lastInvoicedOn?: string | null;
  ads?: Ad[];
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const day = (d: Date | string) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d)); // 2027-01-31
const nice = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-AU', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

// Who belongs on this month's email. `today` is a Sydney date, YYYY-MM-DD.
export function invoiceList(advertisers: Advertiser[], today: string) {
  const month = today.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const lastMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  const due: Advertiser[] = [];
  const unset: Advertiser[] = [];
  const noAd: Advertiser[] = []; // a monthly amount, but nothing on the site to bill for
  const ending: { advertiser: string; ad: string; on: string }[] = [];
  const started: { advertiser: string; ad: string; on: string }[] = [];
  const finished: { advertiser: string; ad: string; on: string }[] = [];

  for (const a of advertisers) {
    const ads = (a.ads || []).filter((x) => x.active).map((x) => ({ name: x.name, from: x.startsAt ? day(x.startsAt) : null, to: x.endsAt ? day(x.endsAt) : null }));
    // On the site at some point this month.
    const now = ads.filter((x) => (!x.from || x.from.slice(0, 7) <= month) && (!x.to || x.to.slice(0, 7) >= month));
    const past = ads.filter((x) => x.to?.slice(0, 7) === lastMonth);
    for (const x of now) if (x.to?.slice(0, 7) === month) ending.push({ advertiser: a.name, ad: x.name, on: x.to });
    for (const x of ads) if (x.from?.slice(0, 7) === month) started.push({ advertiser: a.name, ad: x.name, on: x.from });
    for (const x of past) finished.push({ advertiser: a.name, ad: x.name, on: x.to! });

    if (a.billing === 'Not invoiced') continue;
    if (!a.billing) {
      if (now.length || past.length) unset.push(a);
    } else if (a.billing === 'Every month') {
      if (a.lastInvoicedOn?.slice(0, 7) === month) continue;
      if (now.length) due.push(a);
      else if (Number(a.amount) > 0) noAd.push(a);
    } else if (!a.lastInvoicedOn && ads.some((x) => !x.from || x.from.slice(0, 7) <= month)) {
      due.push(a); // one-off: stays on the list until it is marked as invoiced
    }
  }
  return { month, due, unset, noAd, ending, started, finished };
}

export function reminderEmail(list: ReturnType<typeof invoiceList>, admin: string) {
  const monthName = new Date(`${list.month}-01T00:00:00Z`).toLocaleDateString('en-AU', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const td = 'padding:8px;border-bottom:1px solid #e5e5e5;vertical-align:top;';
  const h = (t: string) => `<h2 style="font-size:16px;margin:24px 0 6px;color:#00205E">${esc(t)}</h2>`;
  const link = (a: Advertiser) => `<a href="${esc(admin)}/content-manager/collection-types/${ADVERTISER}/${esc(a.documentId)}" style="color:#00205E"><b>${esc(a.name)}</b></a>`;
  const money = (a: Advertiser) => (a.amount == null || a.amount === '' ? 'Amount not set' : `${a.currency || ''} ${Number(a.amount).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim());
  const small = (s: string) => `<br><span style="color:#666;font-size:13px">${s}</span>`;
  const who = (a: Advertiser) => [a.contactName, a.contactEmail].filter(Boolean).map(esc).join(', ') || 'No billing contact yet';
  const dates = (rows: { advertiser: string; ad: string; on: string }[]) =>
    `<ul style="margin:0;padding-left:20px">${rows.map((r) => `<li>${esc(r.ad)}: ${esc(nice(r.on))}</li>`).join('')}</ul>`;

  const table = (rows: Advertiser[]) =>
    `<table style="border-collapse:collapse;width:100%">${rows
        .map(
          (a) =>
            `<tr><td style="${td}">${link(a)}${small(who(a))}${a.invoiceNotes ? small(esc(a.invoiceNotes)) : ''}</td><td style="${td}text-align:right;white-space:nowrap">${esc(money(a))}${small(
              `${esc(a.billing)}${a.lastInvoicedOn ? `, last invoiced ${esc(nice(a.lastInvoicedOn))}` : ''}`,
            )}</td></tr>`,
        )
        .join('')}</table>`;
  const due = list.due.length ? table(list.due) : '<p>No advertisers are marked for invoicing this month.</p>';

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:640px">
<p style="font-family:Georgia,serif;font-size:22px;color:#00205E;margin:0 0 12px">Harnesslink</p>
<p>Advertisers to invoice for <b>${esc(monthName)}</b>. When an invoice goes out, open the advertiser and fill in <b>Last invoiced</b>.</p>
${h('To invoice')}${due}
${list.noAd.length ? `${h('Billed monthly, but no ad running')}<p style="margin:0 0 6px">Check these before invoicing: nothing of theirs is showing on the site.</p>${table(list.noAd)}` : ''}
${list.unset.length ? `${h('Billing not set up')}<p style="margin:0 0 6px">These have ads running but no billing choice, so check them by hand:</p><p style="margin:0">${list.unset.map(link).join('<br>')}</p>` : ''}
${list.ending.length ? h('Ads finishing this month') + dates(list.ending) : ''}
${list.started.length ? h('Ads starting this month') + dates(list.started) : ''}
${list.finished.length ? h('Ads that finished last month') + dates(list.finished) : ''}
<p style="margin:28px 0 0;color:#777;font-size:13px">Sent to staff only on the 1st of each month. Advertisers are not emailed.</p></div>`;
  return { subject: `Invoices to send: ${monthName} (${list.due.length})`, html };
}

const store = (strapi: Core.Strapi) => strapi.store({ type: 'plugin', name: 'harnesslink' });

export async function sendInvoiceReminder(strapi: Core.Strapi, now = new Date()) {
  const today = day(now);
  if ((await store(strapi).get({ key: 'invoice_reminder_month' })) === today.slice(0, 7)) return { sent: false };
  const advertisers = (await strapi.documents(ADVERTISER).findMany({
    populate: { ads: { fields: ['name', 'active', 'startsAt', 'endsAt'] } },
    sort: 'name:asc',
    limit: 1000,
  } as any)) as unknown as Advertiser[];
  const admin = `${(process.env.PUBLIC_URL || '').replace(/\/$/, '')}/admin`;
  const { subject, html } = reminderEmail(invoiceList(advertisers, today), admin);
  const to = (process.env.INVOICE_REMINDER_TO || String(strapi.config.get('plugin::email.settings.defaultReplyTo') || 'office@harnesslink.com')).split(',').map((s) => s.trim()).filter(Boolean);
  await strapi.plugin('email').service('email').send({ to, subject, html });
  await store(strapi).set({ key: 'invoice_reminder_month', value: today.slice(0, 7) });
  strapi.log.info(`[invoices] ${today.slice(0, 7)} reminder sent to ${to.length} address(es)`);
  return { sent: true };
}

// Once: make an Advertiser for each name already used on the ads ("Meadowlands
// — box (home-rail)" -> Meadowlands) and link the ads. Billing is left empty.
export async function linkAdvertisers(strapi: Core.Strapi) {
  if (await store(strapi).get({ key: 'advertisers_linked' })) return;
  const ads = (await strapi.documents(AD).findMany({ fields: ['name'], populate: { advertiser: { fields: ['name'] } }, limit: 1000 } as any)) as any[];
  const ids = new Map<string, string>();
  for (const ad of ads) {
    if (ad.advertiser || !ad.name.includes(' — ')) continue;
    const name = ad.name.split(' — ')[0].trim();
    if (!ids.has(name)) {
      const found = await strapi.documents(ADVERTISER).findFirst({ filters: { name } as any });
      ids.set(name, (found || (await strapi.documents(ADVERTISER).create({ data: { name } as any }))).documentId);
    }
    await strapi.documents(AD).update({ documentId: ad.documentId, data: { advertiser: ids.get(name) } as any });
  }
  await store(strapi).set({ key: 'advertisers_linked', value: true });
  strapi.log.info(`[invoices] ${ids.size} advertiser(s) set up from the ads`);
}

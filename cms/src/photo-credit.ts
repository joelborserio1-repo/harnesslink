import type { Core } from '@strapi/strapi';
import { readFile } from 'node:fs/promises';

// Every photo keeps its credit:
//   - an upload without a caption gets the one stored in the file by the
//     photographer (IPTC, XMP, EXIF), or the credit in its file name. Read
//     before Strapi resizes the photo, which strips that information;
//   - a person can't publish a new story while one of its photos has no
//     caption, unless "No photo credit needed" is ticked (our own graphics).
//     Stories moved from WordPress are only checked for a newly uploaded photo;
//   - a person can't publish or schedule a story without an author.
// Also here: text pasted from another site loses that site's fonts and colours.

const ARTICLE = 'api::article.article';

/** A caption with something in it; '' for WordPress and camera filler ("NULL", "#image_title", "IMG_1234"). */
export function cleanCaption(raw?: string | null): string {
  const s = (raw || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/\p{L}{3}/u.test(s)) return '';
  if (/^(null|undefined|#?image_title|untitled.*|olympus digital camera|sony dsc|dcim.*|default|created with.*|screenshot.*|(img|dsc|dscn|image|photo)?[-_ 0-9]+(\.\w+)?|\S+\.(jpe?g|png|webp|gif))$/i.test(s)) return '';
  return s;
}

// ---------- what the file says ----------
type Meta = { caption: string; credit: string };

function exifStrings(b: Buffer): Record<number, string> {
  const at = b.indexOf('Exif\0\0', 0, 'latin1');
  const out: Record<number, string> = {};
  if (at < 0) return out;
  const t = b.subarray(at + 6);
  const le = t.toString('latin1', 0, 2) === 'II';
  const u16 = (o: number) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o: number) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  const ifd = u32(4);
  for (let i = 0, n = u16(ifd); i < n; i++) {
    const e = ifd + 2 + i * 12;
    const [tag, type, count] = [u16(e), u16(e + 2), u32(e + 4)];
    if (type !== 2 || count > 2000 || ![0x010e, 0x013b, 0x8298].includes(tag)) continue;
    const from = count <= 4 ? e + 8 : u32(e + 8);
    out[tag] = t.subarray(from, from + count).toString('utf8').replace(/\0[\s\S]*$/, '').trim();
  }
  return out;
}

export function metaFrom(b: Buffer): Meta {
  const iptc: Record<number, string> = {};
  const ps = b.indexOf('Photoshop 3.0\0', 0, 'latin1');
  if (ps >= 0) {
    for (let p = ps, end = Math.min(b.length - 5, ps + 65_000); p < end; p++) {
      if (b[p] !== 0x1c || b[p + 1] !== 2) continue;
      const [tag, len] = [b[p + 2], b.readUInt16BE(p + 3)];
      if (![80, 110, 116, 120].includes(tag) || len > 2000) continue;
      iptc[tag] ??= b.subarray(p + 5, p + 5 + len).toString('utf8').trim();
      p += 4 + len;
    }
  }
  const x0 = b.indexOf('<x:xmpmeta', 0, 'latin1');
  const x1 = x0 >= 0 ? b.indexOf('</x:xmpmeta>', x0, 'latin1') : -1;
  const xmp = x1 > 0 ? b.subarray(x0, x1).toString('utf8') : '';
  const li = (k: string) =>
    (new RegExp(`<${k}>[\\s\\S]{0,300}?<rdf:li[^>]*>([^<]+)`).exec(xmp)?.[1] ?? new RegExp(`${k}(?:="|>)([^"<]+)`).exec(xmp)?.[1] ?? '')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
  let exif: Record<number, string> = {};
  try { exif = exifStrings(b); } catch { /* damaged EXIF: the other two still count */ }
  const pick = (...v: (string | undefined)[]) => v.map((s) => cleanCaption(s)).find(Boolean) || '';
  return {
    caption: pick(iptc[120], li('dc:description'), exif[0x010e]),
    credit: pick(iptc[110], iptc[80], li('photoshop:Credit'), li('dc:creator'), exif[0x013b], iptc[116], li('dc:rights'), exif[0x8298]),
  };
}

/** "CITADEL-1-Copyright-Race-Images-Therese-Davis.jpg" → "Photo: Race Images Therese Davis". */
export function creditFromName(name?: string | null): string {
  const base = (name || '').replace(/\.\w{2,5}$/, '').replace(/(\s*\(\d+\))+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/\bno credit\b|\bfeatured? image\b|\bbanner\b/i.test(base)) return '';
  const m = /\b(?:courtesy(?: of)?|copyright|photo(?:graph)?s? by|credit)\s+(\S.{2,})$/i.exec(base);
  if (m) return `Photo: ${m[1].replace(/^(?:to|of)\s+/i, '')}`;
  return /\b(photo|photography)$/i.test(base) && base.split(' ').length >= 3 ? base : '';
}

export function captionFor(meta: Meta, name?: string | null): string {
  const { caption, credit } = meta;
  if (caption) return (credit && !caption.toLowerCase().includes(credit.toLowerCase()) ? `${caption} (${credit})` : caption).slice(0, 500);
  return credit ? `Photo: ${credit}`.slice(0, 500) : creditFromName(name);
}

/** Fill the caption on every upload that comes without one, whichever screen it's from. */
export function registerPhotoCredits(strapi: Core.Strapi) {
  const service = strapi.plugin('upload').service('upload') as any;
  const upload = service.upload;
  service.upload = async function (args: any, opts?: any) {
    try {
      const files = Array.isArray(args.files) ? args.files : [args.files];
      const data = args.data || {};
      const infos = Array.isArray(data.fileInfo) ? data.fileInfo : [data.fileInfo];
      const filled = await Promise.all(
        files.map(async (f: any, i: number) => {
          const info = infos[i] || {};
          const name = info.name || f?.originalFilename || '';
          // directory-…: listers' own photos, not the newsroom's.
          if (cleanCaption(info.caption) || !f?.filepath || !/^image\/(jpeg|png|webp|tiff)/.test(f.mimetype || '') || f.size > 60e6 || name.startsWith('directory-')) return info;
          const caption = captionFor(metaFrom(await readFile(f.filepath)), f.originalFilename || name);
          return caption ? { ...info, caption, alternativeText: info.alternativeText || caption } : info;
        }),
      );
      args = { ...args, data: { ...data, fileInfo: Array.isArray(data.fileInfo) || files.length > 1 ? filled : filled[0] } };
    } catch (e) {
      strapi.log.warn(`[photo-credit] could not read a photo's credit: ${(e as Error).message}`);
    }
    return upload.call(this, args, opts);
  };
}

// ---------- photos without a credit ----------
/** Photos in the text with no caption under them. Small pictures (silks, logos) and those in tables don't count. */
export function uncreditedInText(html?: string | null): number {
  const rest = (html || '')
    .replace(/<table[\s\S]*?<\/table>/gi, '')
    .replace(/<figure\b[^>]*>(?:(?!<figure\b)[\s\S])*?<\/figure>/gi, (f) => (cleanCaption(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i.exec(f)?.[1]) ? '' : f));
  return (rest.match(/<img\b[^>]*>/gi) || []).filter((t) => !(Number(/\bwidth="(\d+)/i.exec(t)?.[1] || 999) <= 150)).length;
}

type Story = { legacyWpId?: unknown; noPhotoCredit?: boolean | null; bodyHtml?: string | null; featuredImage?: any; legacyImage?: any; gallery?: any[] | null };
/** What to tell the person publishing; null when every photo has its credit. */
export function creditProblem(s: Story): string | null {
  if (s.noPhotoCredit) return null;
  const lead = s.featuredImage?.url ? s.featuredImage : null;
  const where: string[] = [];
  if (lead ? !cleanCaption(lead.caption) : s.legacyImage?.url && !s.legacyWpId && !cleanCaption(s.legacyImage.caption) && !cleanCaption(s.legacyImage.credit)) where.push('the lead photo');
  if (!s.legacyWpId) {
    const n = uncreditedInText(s.bodyHtml);
    if (n) where.push(n === 1 ? 'a photo in the story' : `${n} photos in the story`);
    const g = (s.gallery || []).filter((p) => /^image\//.test(p?.mime || 'image/') && !cleanCaption(p?.caption)).length;
    if (g) where.push(g === 1 ? 'a gallery photo' : `${g} gallery photos`);
  }
  if (!where.length) return null;
  return `Not published yet: ${where.join(' and ')} ${where.length === 1 && !/^\d/.test(where[0]) ? 'has' : 'have'} no caption or credit. Add who it shows and whose photo it is, or tick "No photo credit needed" if it is our own graphic.`;
}

/** Joel's wording (29 Dec 2026). */
export const NO_AUTHOR = 'Post must have an author before you publish';

const idOf = (v: any): number | null => {
  const x = v?.set?.[0] ?? v?.connect?.[0] ?? (Array.isArray(v) ? v[0] : v);
  const id = Number(typeof x === 'object' && x ? x.id : x);
  return id || null;
};

export function registerCreditCheck(strapi: Core.Strapi) {
  strapi.documents.use(async (ctx, next) => {
    const byPerson = !!(strapi.requestContext.get()?.state?.user as any)?.roles; // newsroom user, not a job or a reader
    const params = ctx.params as { documentId?: string; data?: Record<string, any> };
    const draft = async (documentId?: string) =>
      documentId
        ? ((await strapi.documents(ARTICLE).findOne({ documentId, status: 'draft', populate: { featuredImage: true, legacyImage: true, gallery: true, authors: { fields: ['name'] } } } as never)) as any)
        : null;
    // "Add a publish date" (the Publisher plugin) publishes later as a job, so ask when the date is set.
    if ((ctx.uid as string) === 'plugin::publisher.action' && byPerson && (ctx.action === 'create' || ctx.action === 'update')) {
      const d = params.data || {};
      if (d.mode === 'publish' && d.entitySlug === ARTICLE) {
        const s = await draft(d.entityId);
        const problem = s && (s.authors?.length ? creditProblem(s) : NO_AUTHOR);
        if (problem) throw invalid(problem.replace('Not published yet', 'Not scheduled yet'));
      }
      return next();
    }
    if (ctx.uid !== ARTICLE) return next();
    const stored = () => draft(params.documentId);
    let story: any = null;

    if ((ctx.action === 'create' || ctx.action === 'update') && params.data) {
      const data = params.data;
      if (typeof data.bodyHtml === 'string' && PASTED.test(data.bodyHtml)) {
        story = await stored();
        if (!story?.legacyWpId && !data.legacyWpId) data.bodyHtml = cleanPasted(data.bodyHtml);
      }
      // A scheduled story goes out with nobody there to add a credit, so ask now.
      if (byPerson && data.scheduledFor && new Date(data.scheduledFor) > new Date()) {
        story ??= await stored();
        const merged = { ...story, ...data };
        if ('featuredImage' in data) {
          const id = idOf(data.featuredImage);
          merged.featuredImage = id ? await strapi.db.query('plugin::upload.file').findOne({ where: { id } }) : null;
        }
        if ('gallery' in data) merged.gallery = story?.gallery; // checked again when published by hand
        const problem = creditProblem(merged);
        if (problem) throw invalid(problem.replace('Not published yet', 'Not scheduled yet'));
      }
    }
    if (ctx.action === 'publish' && byPerson) {
      let s = await stored();
      if (s && !s.authors?.length) throw invalid(NO_AUTHOR);
      let problem = s && creditProblem(s);
      // Leaving the caption box saves it; Publish pressed straight after can get here first.
      for (let i = 0; problem && i < 3; i++) {
        await new Promise((r) => setTimeout(r, 500));
        s = await stored();
        problem = s && creditProblem(s);
      }
      if (problem) throw invalid(problem);
    }
    return next();
  });
}

function invalid(message: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { errors } = require('@strapi/utils');
  return new errors.ValidationError(message);
}

// ---------- pasted text ----------
// Marks that only come with text copied from another page or from Word.
const MARKS = /font-family|-webkit-|orphans|widows|box-sizing|mso-/i;
const PASTED = /style="[^"]*(?:font-family|-webkit-|orphans|widows|box-sizing|mso-)|class="Mso|<font\b/i;
const KEEP_STYLE = /^(width|height|aspect-ratio|text-align)$/i;

/** The same words, links, bold and italics, without the other site's fonts, colours and spacing. */
export function cleanPasted(html: string): string {
  const open: { tag: string; as: string | null }[] = [];
  const inside = (...tags: string[]) => open.some((o) => o.as && tags.includes(o.as));
  return html.replace(/<(\/?)([a-z][a-z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi, (whole, slash: string, name: string, attrs: string) => {
    const tag = name.toLowerCase();
    const wrapper = tag === 'span' || tag === 'font';
    if (slash) {
      if (!wrapper) {
        const i = open.map((o) => o.tag).lastIndexOf(tag);
        if (i >= 0) open.splice(i, 1);
        return whole;
      }
      const i = open.map((o) => o.tag).lastIndexOf(tag);
      const o = i >= 0 ? open.splice(i, 1)[0] : null;
      return o ? (o.as ? `</${o.as}>` : '') : whole;
    }
    const style = /\sstyle="([^"]*)"/i.exec(attrs)?.[1] ?? '';
    let rest = attrs;
    let as: string | null = tag;
    if (MARKS.test(style) || tag === 'font') {
      const kept = style.split(';').map((d) => d.trim()).filter((d) => {
        const [k, v] = d.split(':').map((x) => x?.trim() ?? '');
        return KEEP_STYLE.test(k) && !/^(left|start|auto)$/i.test(v) && !(wrapper && k !== 'text-align');
      });
      rest = rest.replace(/\sstyle="[^"]*"/i, kept.length ? ` style="${kept.join(';')};"` : '');
      if (wrapper) {
        const bold = /font-weight:\s*(bold|[6-9]00)/i.test(style) && !inside('strong', 'b', 'h1', 'h2', 'h3', 'h4', 'th');
        const italic = /font-style:\s*italic/i.test(style) && !inside('em', 'i');
        as = bold ? 'strong' : italic ? 'em' : null;
      }
    }
    rest = rest.replace(/\sclass="Mso[^"]*"/i, '');
    if (wrapper && as === tag && !rest.trim()) as = null;
    if (!/^(br|img|hr|col|source|input|wbr)$/.test(tag)) open.push({ tag, as: wrapper ? as : tag });
    if (!wrapper) return `<${name}${rest}>`;
    return as === tag ? `<${name}${rest}>` : as ? `<${as}>` : '';
  });
}

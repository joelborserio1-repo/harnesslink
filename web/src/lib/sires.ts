import "server-only";

// Sires, from the Alytica admin API's read-only sires route:
//   GET {HARNESSLINK_API_URL}/v1/integrations/sires?limit=100&offset=…&q=…
// It lists sires found in the imported National-site horse records, so its
// progeny counts cover that dataset only, not full breeding statistics; the
// pages say so. Auth as for Expats: a bearer service key with racing:read
// (EXPATS_API_KEY, else HARNESSLINK_API_KEY). Until it answers, a short sample
// list (real sire names, no figures) stands in, marked and kept out of search.
// The route returns { rows, offset, limit, has_more, coverage }.

export type Sire = {
  name: string;
  slug: string;
  id: string | null;
  country: string | null; // where the sire was bred, when the feed says
  foaled: number | null;
  progeny: number | null; // imported records only
  starters: number | null;
  winners: number | null;
  wins: number | null;
  earnings: number | null;
};

export type SiresFeed = { sires: Sire[]; sample: boolean };

export const sireSlug = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const sireHref = (name: string) => `/racing/sire/${sireSlug(name)}/`;

// "bettors-delight" → "Bettors Delight", for a sire the feed doesn't list.
export const nameFromSlug = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const BASE = (process.env.HARNESSLINK_API_URL || "https://admin.harnesslink.com/api").replace(/\/$/, "");

type Raw = Record<string, unknown>;
const pick = (o: Raw, ...keys: string[]) => {
  for (const k of keys) {
    const v = k.split(".").reduce<unknown>((x, p) => (x && typeof x === "object" ? (x as Raw)[p] : undefined), o);
    if (v != null && v !== "") return v;
  }
  return null;
};
const num = (v: unknown) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);

// One sire row, as the route returns it (checked 10 Dec 2026): name
// (upper case), official_id, recorded_progeny_count, identity_status, source.
const title = (v: string) => v.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, p: string, c: string) => p + c.toUpperCase()).replace(/\(([a-z]{2,3})\)/g, (_, c: string) => `(${c.toUpperCase()})`);
function fromFeed(o: Raw): Sire | null {
  const name = str(pick(o, "name"));
  if (!name) return null;
  return {
    name: title(name),
    slug: sireSlug(name),
    id: str(pick(o, "official_id")),
    country: null,
    foaled: null,
    progeny: num(pick(o, "recorded_progeny_count")),
    starters: null,
    winners: null,
    wins: null,
    earnings: null,
  };
}

// One page of sires, A to Z, optionally narrowed by q.
async function sirePage(key: string, offset: number, limit: number, q?: string): Promise<{ rows: Sire[]; more: boolean } | null> {
  const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (q) qs.set("q", q);
  const res = await fetch(`${BASE}/v1/integrations/sires?${qs}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
    next: { revalidate: 21600 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const d = (await res.json()) as Raw;
  return { rows: ((d.rows as Raw[]) ?? []).map(fromFeed).filter((s): s is Sire => s !== null), more: Boolean(d.has_more) };
}

const key = () => process.env.EXPATS_API_KEY || process.env.HARNESSLINK_API_KEY;

// A page of the A–Z list (the route pages at most 100 at a time).
export async function getSires(q?: string, offset = 0, limit = 60): Promise<SiresFeed & { more: boolean }> {
  const k = key();
  if (k) {
    try {
      const p = await sirePage(k, offset, limit, q?.trim() || undefined);
      if (p) return { sires: p.rows, more: p.more, sample: false };
    } catch {
      // fall through to the sample
    }
  }
  const term = q?.trim().toLowerCase();
  return { sires: SAMPLE.filter((s) => !term || s.name.toLowerCase().includes(term)), more: false, sample: true };
}

// One sire by slug: search by the slug's words, then match the slug exactly
// (so "bettors-delight" finds "BETTOR'S DELIGHT"). Several records can share
// a name; the one with the most recorded progeny wins.
export async function getSire(slug: string): Promise<{ sire: Sire | null; sample: boolean }> {
  const words = slug.split("-");
  for (const q of [words.join(" "), words.sort((a, b) => b.length - a.length)[0]]) {
    const feed = await getSires(q, 0, 100);
    const hit = feed.sires.filter((s) => s.slug === slug).sort((a, b) => (b.progeny ?? 0) - (a.progeny ?? 0))[0];
    if (hit || feed.sample) return { sire: hit ?? null, sample: feed.sample };
  }
  return { sire: null, sample: false };
}

// Sample only: real sire names with no figures, to show the pages' shape.
const blank = (name: string, country: string): Sire => ({
  name, slug: sireSlug(name), id: null, country, foaled: null, progeny: null, starters: null, winners: null, wins: null, earnings: null,
});
const SAMPLE: Sire[] = [
  blank("Bettor's Delight", "USA"),
  blank("Captaintreacherous", "USA"),
  blank("Somebeachsomewhere", "CAN"),
  blank("Art Major", "USA"),
  blank("American Ideal", "USA"),
  blank("Sweet Lou", "USA"),
  blank("Muscle Hill", "USA"),
  blank("Rock N Roll Heaven", "USA"),
];

import "server-only";

// Sires, from the Alytica admin API's read-only sires route:
//   GET {HARNESSLINK_API_URL}/v1/integrations/sires?limit=100&offset=…&q=…
// It lists sires found in the imported National-site horse records, so its
// progeny counts cover that dataset only, not full breeding statistics; the
// pages say so. Auth as for Expats: a bearer service key with racing:read
// (EXPATS_API_KEY, else HARNESSLINK_API_KEY). Until it answers, a short sample
// list (real sire names, no figures) stands in, marked and kept out of search.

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

// Read defensively: the exact field names are confirmed when the key is issued.
function fromFeed(o: Raw): Sire | null {
  const name = str(pick(o, "name", "sire_name", "sire"));
  if (!name) return null;
  return {
    name,
    slug: sireSlug(name),
    id: str(pick(o, "id", "sire_id")),
    country: str(pick(o, "country", "origin", "bred")),
    foaled: num(pick(o, "foal_year", "foaled", "year_foaled")),
    progeny: num(pick(o, "progeny_count", "progeny", "horses", "horse_count")),
    starters: num(pick(o, "starters", "starter_count")),
    winners: num(pick(o, "winners", "winner_count")),
    wins: num(pick(o, "wins", "win_count")),
    earnings: num(pick(o, "earnings", "progeny_earnings", "total_earnings")),
  };
}

async function fromApi(key: string, q?: string): Promise<Sire[] | null> {
  const out: Sire[] = [];
  for (let offset = 0; offset < 2000; offset += 100) {
    const qs = new URLSearchParams({ limit: "100", offset: String(offset) });
    if (q) qs.set("q", q);
    const res = await fetch(`${BASE}/v1/integrations/sires?${qs}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return offset === 0 ? null : out;
    const d = (await res.json()) as Raw | Raw[];
    const list = (Array.isArray(d) ? d : (pick(d, "items", "results", "data", "sires") as Raw[] | null)) ?? [];
    for (const o of list) {
      const s = fromFeed(o);
      if (s) out.push(s);
    }
    if (list.length < 100) break;
  }
  return out;
}

export async function getSires(q?: string): Promise<SiresFeed> {
  const key = process.env.EXPATS_API_KEY || process.env.HARNESSLINK_API_KEY;
  if (key) {
    try {
      const sires = await fromApi(key, q?.trim() || undefined);
      if (sires) return { sires, sample: false };
    } catch {
      // fall through to the sample
    }
  }
  const term = q?.trim().toLowerCase();
  return { sires: SAMPLE.filter((s) => !term || s.name.toLowerCase().includes(term)), sample: true };
}

export async function getSire(slug: string): Promise<{ sire: Sire | null; sample: boolean }> {
  const feed = await getSires();
  return { sire: feed.sires.find((s) => s.slug === slug) ?? null, sample: feed.sample };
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

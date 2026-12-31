// 1st, 2nd and 3rd from a race in the racing API. No imports, so the tests can load it.

/** "Minstrel NZ", "Dynamite Dan" and "Dynamitedan" compare equal to themselves without spaces or country. */
export const horseKey = (s?: string | null) => (s || '').toLowerCase().replace(/\s*\(?\b(nz|usa|aus|us|im)\b\)?\s*$/, '').replace(/[^a-z0-9]/g, '');

/** The same horse as the feed's, which cuts a name at 18 letters ("Jacks Ultimate Fur"). */
export const sameHorse = (name?: string | null, feed?: string | null) => {
  const [a, b] = [horseKey(name), horseKey(feed)];
  return !!a && (a === b || ((feed || '').trim().length >= 18 && !!b && a.startsWith(b)));
};

// The feed gives some names in capitals or as initials.
const FULL: Record<string, string> = { 'g w dixon': 'Grant Dixon', 'g f j bond, s a bond': 'GJ Bond, Skye A Bond', 'dylan egerton-gree': 'Dylan Egerton-Green' };
export function personName(raw?: string | null): string {
  const s = (raw || '').trim();
  if (FULL[s.toLowerCase()]) return FULL[s.toLowerCase()];
  if (!s || s !== s.toUpperCase()) return s.replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`);
  return s.toLowerCase().replace(/(^|[\s'’&,-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase()).replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`);
}

/** Final fixed odds, or the tote's when there were none. */
export function oddsOf(e: any): string {
  const price = (t: string) => Number((e.latest_prices || []).find((p: any) => p.market_type === t)?.price);
  const odds = [price('win'), price('tote_win')].find((n) => Number.isFinite(n) && n > 1.01);
  return odds ? `$${odds.toFixed(2)}` : '';
}

/**
 * The runners given a place (two in a dead heat), each once. The feed can carry
 * a runner of another race here, with no prices: left out beside one that has them.
 */
export function placedAt(r: any, place: number): any[] {
  const seen = new Map<string, any>();
  for (const e of r?.entries || []) {
    const k = horseKey(e.horse_name);
    if (!e.scratched && Number(e.placing) === place && k && !(seen.get(k)?.latest_prices?.length)) seen.set(k, e);
  }
  const all = [...seen.values()];
  const priced = all.filter((e) => e.latest_prices?.length);
  return priced.length ? priced : all;
}

export type Placegetter = { horse: string; driver: string; trainer: string; breeding: string; odds: string; runners: { id: number; name: string; dam: string }[] };

/** Driver, trainer, odds and breeding ("Sire & Dam") of 1st, 2nd and 3rd. In a dead heat the horses keep their order, split by " / ". */
export function placegetters(r: any): Placegetter[] {
  const plain = (s: unknown) => String(s || '').replace(/\s*\([a-z]{2,3}\)\s*$|\s+(?:usa|nz)\s*$/i, '').replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`).trim();
  return [1, 2, 3].map((place) => {
    const list = placedAt(r, place);
    const each = (f: (e: any) => string) => { const all = list.map(f); return all.every(Boolean) ? all.join(' / ') : ''; };
    return {
      horse: list.map((e) => String(e.horse_name).trim()).join(' / '),
      driver: each((e) => personName(e.driver_name)), trainer: each((e) => personName(e.trainer_name)),
      breeding: each((e) => (plain(e.sire) && plain(e.dam) ? `${plain(e.sire)} & ${plain(e.dam)}` : '')),
      odds: each(oddsOf),
      runners: list.map((e) => ({ id: Number(e.horse_id), name: String(e.horse_name), dam: String(e.dam || '') })),
    };
  });
}

/** "7.9m x 16.5m": 1st to 2nd, then 2nd to 3rd. The feed gives metres behind the winner. */
export function marginsOf(r: any): string {
  const [second, third] = [2, 3].map((place) => {
    const n = placedAt(r, place).map((e) => Number(e.margin_lengths)).filter((m) => m > 0);
    return n.length ? n[0] : null;
  });
  const m = (n: number) => `${Number(n.toFixed(1))}m`;
  if (!second) return '';
  if (!placedAt(r, 3).length) return m(second); // a dead heat for second
  return third && third > second ? `${m(second)} x ${m(third - second)}` : '';
}

/**
 * "4m", "3f", "5g": age on the day, then colt, filly, gelding, horse or mare.
 * Horses turn a year older on 1 January; a foal of August to July belongs to one
 * season. `raceAge` is the age when the race is for one age only.
 */
export function ageSexOf(h: { sex?: string | null; foal_date?: string | null } | null, raceDate: string, raceAge: number | null = null): string {
  const [, y, m] = /^(\d{4})-(\d{2})/.exec(h?.foal_date || '') || [];
  const age = y ? Number(raceDate.slice(0, 4)) - (Number(m) >= 8 ? Number(y) : Number(y) - 1) - 1 : raceAge;
  const sex = (h?.sex || '').toLowerCase();
  if (!age || age < 2 || age > 20) return '';
  if (/^(geld|rig)/.test(sex)) return `${age}g`;
  if (/^(mare|filly)/.test(sex)) return `${age}${age > 3 ? 'm' : 'f'}`;
  if (/^(horse|colt|stallion|entire)/.test(sex)) return `${age}${age > 3 ? 'h' : 'c'}`;
  return '';
}

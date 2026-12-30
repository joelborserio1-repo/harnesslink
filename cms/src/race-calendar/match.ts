// Finds each calendar race on the night's card. The racing feed uses the day's
// sponsored name ("Hygain Edge Breeders Crown (3yo Trotting Colts & Geldings)
// Final"), and the same card can hold look-alikes ("WA Pacing Cup Consolation",
// or an ordinary pace named to advertise next week's cup). So the name, age,
// sex, gait and stakes must all fit, one race can belong to one calendar entry
// only, and anything still in doubt is left for a person.

export type Wanted = { race: string; raceClass?: string | null; age?: string | null; sex?: string | null; gait?: string | null; grade?: string | null; stakes?: number | null; distance?: number | null };
export type Carded = { id: number; no: number; name: string; stakes?: number | null; distance?: number | null; gait?: string | null };

// Words that say what kind of race it is, not which one.
const FILLER = new Set(['the', 'of', 'and', 'for', 'a', 'mixed', 'mix', 'sex', 'open', 'only', 'final', 'finals', 'grand', 'feature', 'series', 'race', 'trotters', 'trotter', 'trotting', 'trot', 'pacers', 'pacing', 'pace', 'colts', 'geldings', 'entires', 'fillies', 'mares', 'yo', 'nr', 'up', 'to', 'disc', 'discretionary', 'handicap', 'hcp', 'formerly']);
// Shared by many races: never enough on their own.
const COMMON = new Set(['cup', 'classic', 'stakes', 'championship', 'championships', 'derby', 'oaks', 'mile', 'sprint', 'memorial', 'plate', 'ffa', 'gift', 'gold', 'golden', 'sales', 'sale', 'yearling', 'nsw', 'vic', 'victoria', 'victorian', 'qld', 'queensland', 'wa', 'sa', 'tas', 'tasmania', 'tasmanian', 'australian', 'regional', 'state', 'breeders', 'club', 'park']);
const REGION = new Set(['nsw', 'vic', 'qld', 'wa', 'sa', 'tas']);
const NOT_THE_RACE = /consolation|\bheats?\b|\bht ?\d|prelude|qualif|semi[ -]?final|\btrial\b/i;

const tidy = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/\bfree for all\b/g, 'ffa')
    .replace(/\bchristmas\b/g, 'xmas')
    .replace(/\binter ?dominion\b|\bid ?\d\d\b/g, 'interdominion');
const split = (s: string) => tidy(s).split(/[^a-z0-9]+/).filter(Boolean);

/** The words that name the race: no filler, years, ages or initials. */
export function nameWords(race: string): string[] {
  const words = split(race.replace(/\((?:grand circuit|trotting masters|formerly[^)]*)\)/gi, ' ')).filter((w) => !FILLER.has(w) && !/^\d/.test(w) && (w.length > 2 || REGION.has(w)));
  return [...new Set(words)];
}

// One letter different in a long word is a spelling ("Cadeceus", "Caduceus").
function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 7 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return ra.slice(1) === rb.slice(1) || ra === rb.slice(1) || ra.slice(1) === rb;
}
const holds = (list: string[], w: string) => list.some((x) => near(w, x) || (w.length > 3 && x.startsWith(w)) || (x.length > 4 && w.startsWith(x)));

/** Ages the race is limited to; "3YO+" is not a limit. */
export function ages(s: string): number[] {
  const t = s.toLowerCase();
  if (/\dyo?\s*\+/.test(t)) return [];
  return [...new Set([...t.matchAll(/\b([2-5])\s?(?:yo|y\.o|years?[ -]olds?)/g)].map((m) => Number(m[1])))].sort();
}
export function sexOf(s: string): 'male' | 'female' | 'mixed' | null {
  const t = s.toLowerCase();
  if (/mixed? sex/.test(t)) return 'mixed';
  const f = /fill(?:y|ies)|mares?\b|f ?& ?m\b/.test(t);
  const m = /colts?|geldings?|entires?|\b[ce] ?& ?g\b/.test(t);
  return f && m ? 'mixed' : f ? 'female' : m ? 'male' : null;
}

/** How well a race on the card fits, or null when it can't be the one. */
export function score(w: Wanted, r: Carded): number | null {
  const want = nameWords(w.race);
  if (!want.length) return null;
  const has = split(r.name);
  const kind = (s: string) => NOT_THE_RACE.exec(s)?.[0].toLowerCase().slice(0, 5) ?? '';
  if (kind(r.name) !== kind(w.race)) return null;
  if (w.gait && r.gait && w.gait[0].toLowerCase() !== r.gait[0].toLowerCase()) return null;

  // State names are often dropped from the card, but only when the rest still names the race.
  const must = want.filter((x) => !REGION.has(x));
  const telling = must.filter((x) => !COMMON.has(x));
  const missing = (telling.length ? must : want).filter((x) => !holds(has, x));
  const group = /\bgroup ?([123])\b/i.exec(r.name)?.[1];
  // "The CJ Garrard Memorial" for "Chris Garrard Memorial": one word may differ
  // when the group and the money are both exactly right.
  const sureThing = !!group && w.grade === `G${group}` && !!w.stakes && !!r.stakes && Math.abs(r.stakes / w.stakes - 1) < 0.03;
  if (missing.length && !(missing.length === 1 && telling.length > 1 && telling.includes(missing[0]) && sureThing)) return null;

  const [wantAges, hasAges] = [ages(`${w.race} ${w.raceClass || ''} ${w.age || ''}`), ages(r.name)];
  if (wantAges.length && hasAges.length && !hasAges.every((a) => wantAges.includes(a))) return null;
  const [wantSex, hasSex] = [sexOf(`${w.race} ${w.raceClass || ''} ${w.sex || ''}`), sexOf(r.name)];
  if (wantSex && hasSex && hasSex !== wantSex) return null;

  // An ordinary pace named after the cup runs for ordinary money.
  const ratio = w.stakes && r.stakes ? r.stakes / w.stakes : null;
  if (ratio !== null && (ratio < 0.5 || ratio > 2.5)) return null;
  if (!telling.length && ratio === null) return null;

  let points = telling.length * 2 + want.filter((x) => holds(has, x)).length;
  if (wantAges.length && hasAges.length) points += 2;
  if (!wantAges.length && hasAges.length) points -= 2;
  if (wantSex && hasSex) points += 2;
  if (!wantSex && hasSex) points -= 2;
  if (ratio !== null && ratio > 0.9 && ratio < 1.1) points += 2;
  if (w.distance && r.distance && Math.abs(w.distance - r.distance) <= 40) points += 1;
  if (group && w.grade === `G${group}`) points += 1;
  return points;
}

/**
 * One card, all the calendar races listed for it. Returns the race for each
 * entry, in the same order, or null. Two entries wanting the same race both get
 * null, unless the entries are the same race run in divisions, in which case
 * they take the divisions in running order.
 */
export function matchCard(wanted: Wanted[], card: Carded[]): (Carded | null)[] {
  const best = wanted.map((w) => {
    const fits = card.map((r) => ({ r, s: score(w, r) })).filter((x): x is { r: Carded; s: number } => x.s !== null);
    const top = Math.max(...fits.map((x) => x.s));
    return fits.filter((x) => x.s === top).map((x) => x.r).sort((a, b) => a.no - b.no);
  });
  const same = (i: number) => {
    const id = (w: Wanted) => [w.race, w.raceClass, w.gait].join('|').toLowerCase();
    return wanted.map((w, j) => (id(w) === id(wanted[i]) ? j : -1)).filter((j) => j >= 0);
  };
  const picked = best.map((races, i) => {
    const twins = same(i);
    return races.length === twins.length ? races[twins.indexOf(i)] : null;
  });
  return picked.map((r, i) => (r && picked.every((o, j) => j === i || o?.id !== r.id) ? r : null));
}

/** The same race by name, for our own race pages: "Cranbourne Gold Cup" is the Cranbourne Pacing Cup, not the Trotters Cup. */
export function sameName(w: Wanted, name: string): boolean {
  const want = nameWords(w.race);
  const trot = /trot/i.test(name) && !/trotting cup/i.test(name);
  return want.length > 1 && (w.gait === 'Trot') === trot && want.every((x) => holds(split(name), x)) && !ages(`${w.race} ${w.raceClass || ''}`).length && !NOT_THE_RACE.test(w.race);
}

// One race from year to year: "2YO C & G" and "2YO C&G" are the same class.
const yearKey = (r: Wanted & { state?: string | null }) =>
  [nameWords(r.race).sort().join(' '), ages(`${r.race} ${r.raceClass || ''}`).join(), sexOf(`${r.race} ${r.raceClass || ''}`), r.gait, r.state].join('|');

/** Puts last year's winner on each race still to run, when exactly one race the year before is the same. */
export function withLastWinners(rows: any[]) {
  const byKey = new Map<string, any[]>();
  for (const r of rows) if (r.date) byKey.set(yearKey(r), [...(byKey.get(yearKey(r)) || []), r]);
  for (const list of byKey.values())
    for (const r of list) {
      if (r.winner) continue;
      const year = Number(String(r.date).slice(0, 4));
      const twins = list.filter((x) => String(x.date).startsWith(String(year)));
      const before = list.filter((x) => String(x.date).startsWith(String(year - 1)));
      if (twins.length === 1 && before.length === 1 && before[0].winner) Object.assign(r, { lastWinner: before[0].winner, lastYear: String(year - 1) });
    }
}

// Runner guide text written by rules from the racing data: no AI.
//
// For each runner the racing API gives the entry (barrier, driver, trainer,
// TAB form and prices when TAB has them) and the horse's record: career
// figures and every run it knows of, from TAB and RISE (placing, margin,
// barrier, starting price, mile rate, track condition, stewards' comment,
// Group level). From those this module builds:
//   - formFigures: the last five starts as form figures, oldest first ("4x841")
//   - lastFive: the last five starts, one line each, in form-guide style
//   - career: "91 starts: 9-12-11, $87,651"
//   - raceHistory: the horse's runs in this same feature race
//   - forCase / againstCase / comment: sentences built only from those facts
// Nothing is invented: every clause points at a number or a stewards' note in
// the data. Where the data is thin the text says less rather than guessing.

import type { Entry, Race } from './race-analysis';

export type Run = {
  meeting_date?: string;
  venue?: string;
  race_name?: string;
  race_number?: number;
  distance_m?: number;
  start_type?: string | null;
  class_short?: string | null;
  barrier?: string | null;
  driver_name?: string | null;
  placing?: string | number | null;
  position?: number | null;
  margin_lengths?: string | number | null;
  mile_rate?: string | null;
  tab_sp?: string | number | null;
  track_condition?: string | null;
  review_comment?: string | null;
  scratched?: boolean;
  group_level?: string | number | null;
  major_race_name?: string | null;
  stakes_won?: string | number | null;
};
export type HorseRecord = {
  sex: string | null;
  record?: { starts?: number; wins?: number; seconds?: number; thirds?: number; stakes?: string | number | null; win_pct?: number | null } | null;
  runs: Run[];
};

const day = (s?: string) => String(s || '').slice(0, 10);
const lc = (s: string | null | undefined) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ORD = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const words = (n: number) => WORD[n] || String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Names in capitals (TAB, some RISE rows) in normal case.
export const tidyName = (v: string | null | undefined) => {
  const t = String(v || '').trim();
  if (!t || t !== t.toUpperCase()) return t || null;
  return t.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\bMc([a-z])/g, (_m, c) => `Mc${c.toUpperCase()}`);
};
// The same race across years and sponsors: "Tabtouch Wa Pacing Cup Ms Pace (group 1)" -> "wapacingcup".
export const raceKey = (name?: string | null) =>
  String(name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(tabtouch|tab|ms|ss|mobile|standing|pace|trot|final|heat \d+)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
// "(group 2)", "(Gr1)", "Group 3" in a race name, or the run's group_level.
const groupOf = (r: { group_level?: unknown; race_name?: string | null }) => {
  const g = String(r.group_level ?? '').replace(/\D/g, '') || String(r.race_name || '').match(/\((?:group|gr)\.?\s*([123])\)/i)?.[1] || '';
  return /^[123]$/.test(g) ? g : null;
};
// A race name without its sponsor or gait tail: "James Brennan Memorial".
const cleanRaceName = (n?: string | null) =>
  String(n || '')
    .replace(/\s*\((?:group|gr)[^)]*\)/gi, '')
    .replace(/\s+(Ms|Ss)\s+(Pace|Trot)\b.*$/i, '')
    .replace(/\s+(Ms|Ss)$/i, '')
    .replace(/^(tabtouch|tab)\s+/i, '')
    .trim();
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// The same track under TAB's and RISE's names, e.g. "Gloucester Park" and "Glpark".
export function sameTrack(a?: string | null, b?: string | null) {
  const x = lc(a);
  const y = lc(b);
  if (!x || !y) return false;
  return x === y || (x.slice(0, 2) === y.slice(0, 2) && x.slice(-4) === y.slice(-4));
}

function placeOf(r: Run): number | null {
  const p = num(r.position) ?? num(r.placing);
  return p && p > 0 ? p : null;
}

// Finished runs before the race date, newest first. TAB and RISE can both list
// the same run; the copy with a result wins.
export function pastRuns(runs: Run[], before: string): Run[] {
  const done = runs.filter((r) => !r.scratched && day(r.meeting_date) < before && (placeOf(r) || String(r.placing || '').trim()));
  const seen = new Map<string, Run>();
  for (const r of done) {
    const key = `${day(r.meeting_date)}|${r.distance_m || ''}`;
    const had = seen.get(key);
    if (!had || (!placeOf(had) && placeOf(r)) || (!had.review_comment && r.review_comment && placeOf(r) === placeOf(had))) seen.set(key, r);
  }
  return [...seen.values()].sort((a, b) => day(b.meeting_date).localeCompare(day(a.meeting_date)));
}

// Whether the runs on file look like the horse's real recent history. Fewer
// than three runs, or a gap of eight weeks or more on fewer than ten runs,
// usually means its history has not synced yet (a horse racing in Perth this
// week showing only an NZ run from last year): say nothing rather than guess.
export function historyLooksComplete(runs: Run[], before: string) {
  const past = pastRuns(runs, before);
  if (past.length < 3) return false;
  const gap = (Date.parse(`${before}T12:00:00Z`) - Date.parse(`${day(past[0].meeting_date)}T12:00:00Z`)) / 86_400_000;
  return !(gap >= 56 && past.length < 10);
}

// One form figure: 1-9 as placed, 0 for 10th or worse, x for no placing (broke, DQ, pulled up).
const figure = (r: Run) => {
  const p = placeOf(r);
  return p ? (p >= 10 ? '0' : String(p)) : 'x';
};

const shortDate = (s?: string) => new Date(`${day(s)}T12:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });
const longDate = (s?: string) => new Date(`${day(s)}T12:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// RISE writes mile rates as "116.2": 1:56.2.
export const mileRate = (m?: string | null) => {
  const n = num(m);
  if (!n || n < 100) return null;
  const mins = Math.floor(n / 60);
  const secs = (n - mins * 60).toFixed(1).padStart(4, '0');
  return `${mins}:${secs}`;
};
const lengths = (m: unknown) => {
  const n = num(m);
  if (n == null) return null;
  return `${Number(n.toFixed(1))}L`;
};
const sp = (v: unknown) => {
  const n = num(v);
  return n ? `$${n >= 10 ? Number(n.toFixed(1)) : n.toFixed(2)}` : null;
};
const tidyClass = (c?: string | null) => (c ? String(c).replace(/\s+/g, ' ').trim() : null);
const initialled = (name?: string | null) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || null;
  return `${parts[0][0]} ${parts.slice(1).join(' ')}`;
};
// "Fr4" front row 4, "Sr1" second row 1 (RISE); TAB gives plain numbers.
export function barrierText(b?: string | null) {
  const s = String(b || '').trim();
  const m = s.match(/^(Fr|Sr)(\d+)$/i);
  if (m) return `${m[1].toLowerCase() === 'fr' ? 'barrier' : 'second row'} ${m[2]}`;
  if (/^(Fr|Sr)-$/i.test(s) || /^scr$/i.test(s)) return null;
  return s || null;
}

// "4th · 27 Nov 26 · Gloucester Park 1730m (Good) · M-CLASS · Fr1 · E Suvaljko · 11.2L · SP $16 · MR 1:56.2 · behind leader at bell"
export function formLine(r: Run) {
  const p = placeOf(r);
  const result = p ? ORD(p) : String(r.placing || 'Unplaced');
  const track = [r.venue, r.distance_m ? `${r.distance_m}m` : null].filter(Boolean).join(' ') + (r.track_condition ? ` (${r.track_condition})` : '');
  return [
    result,
    shortDate(r.meeting_date),
    track,
    tidyClass(r.class_short),
    r.barrier && !/^(scr|fr-|sr-)$/i.test(r.barrier) ? r.barrier : null,
    initialled(tidyName(r.driver_name)),
    p && p > 1 ? lengths(r.margin_lengths) : null,
    sp(r.tab_sp) ? `SP ${sp(r.tab_sp)}` : null,
    mileRate(r.mile_rate) ? `MR ${mileRate(r.mile_rate)}` : null,
    r.review_comment ? String(r.review_comment).trim() : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

// Only when the totals hold up against the runs on file: for some horses the
// racing API's totals cover just the runs it has synced (Minstrel: "2 starts").
export function careerText(h: HorseRecord | null) {
  const rec = h?.record;
  if (!rec || !rec.starts) return null;
  const onFile = pastRuns(h!.runs, '9999-12-31').length;
  if (rec.starts < Math.max(10, onFile)) return null;
  const stakes = num(rec.stakes);
  return `${rec.starts} starts: ${rec.wins ?? 0}-${rec.seconds ?? 0}-${rec.thirds ?? 0}${stakes ? `, $${Math.round(stakes).toLocaleString('en-AU')}` : ''}`;
}

// The horse's runs in this same feature race, e.g. "Won 2024, 2025".
export function raceHistoryText(runs: Run[], race: { majorRace?: string | null; name: string; date?: string }) {
  const want = race.majorRace ? lc(race.majorRace) : raceKey(race.name);
  if (!want) return null;
  const mine = runs.filter(
    (r) => (race.majorRace ? lc(r.major_race_name) === want : raceKey(r.race_name) === want) && placeOf(r) && (!race.date || day(r.meeting_date) < race.date)
  );
  if (!mine.length) return null;
  const by = new Map<string, string[]>();
  for (const r of [...mine].sort((a, b) => day(a.meeting_date).localeCompare(day(b.meeting_date)))) {
    const p = placeOf(r)!;
    const k = p === 1 ? 'Won' : `${ORD(p)}`;
    by.set(k, [...(by.get(k) || []), day(r.meeting_date).slice(0, 4)]);
  }
  return [...by.entries()].map(([k, ys]) => `${k} ${ys.join(', ')}`).join('; ');
}

// ---------- reading the facts ----------

type Facts = {
  thin: boolean; // fewer than three runs on file: not enough to write from
  onFile: number;
  name: string;
  noun: string; // "the gelding"
  last5: Run[];
  last: Run | null;
  daysSince: number | null;
  wins5: number;
  placed5: number;
  trackWins: number;
  trackRuns: number;
  distWins: number;
  distRuns: number;
  groupWin: { level: string; race: string | null; year: string; date: string } | null;
  winPct: number | null;
  barrier: { row: 'front' | 'second' | null; pos: number | null; text: string | null };
  handicap: number | null;
  standing: boolean;
  price: number | null;
  rank: number | null; // 1 = favourite
  fieldSize: number;
  driver: string | null;
  lastDriver: string | null;
  trainer: string | null;
  gearOn: string | null;
  excuse: string | null;
  fade: string | null;
  lastMargin: number | null;
};

const EXCUSE = /(held up|no clear run|checked|interfered|hampered|inconvenienced|galloped|broke|crowded|tightened|blocked|without cover|no cover|wide throughout|lost ground)/i;
const FADE = /(gave ground|faded|tired|weakened|over-?raced|hung|laboured|lame|distressed|bled)/i;

function noteFrom(text: string | null | undefined, re: RegExp) {
  const parts = String(text || '')
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.find((p) => re.test(p)) || null;
}

function read(e: Entry, h: HorseRecord | null, race: Race & { venue?: string; date: string }, field: Entry[]): Facts {
  const runs = pastRuns(h?.runs || [], race.date);
  const last5 = runs.slice(0, 5);
  const last = runs[0] || null;
  const sex = String(h?.sex || '').toLowerCase();
  const noun = sex ? `the ${sex}` : 'the horse';
  const near = (r: Run) => race.distance && r.distance_m && Math.abs(Number(r.distance_m) - race.distance) <= 100;
  const atTrack = runs.filter((r) => sameTrack(r.venue, race.venue));
  const atDist = runs.filter(near);
  const groupWins = runs
    .filter((r) => placeOf(r) === 1 && groupOf(r))
    .map((r) => ({ level: groupOf(r)!, race: r.major_race_name || cleanRaceName(r.race_name) || null, year: day(r.meeting_date).slice(0, 4), date: day(r.meeting_date) }))
    .sort((a, b) => Number(a.level) - Number(b.level) || b.year.localeCompare(a.year));
  const bm = String(e.barrier || '').match(/^(Fr|Sr)(\d+)$/i);
  const plainBarrier = num(e.barrier);
  const priced = field.filter((x) => !x.scratched && !x.emergency && x.win).sort((a, b) => (a.win || 0) - (b.win || 0));
  const rank = e.win ? priced.findIndex((x) => x.no === e.no) + 1 || null : null;
  const daysSince = last ? Math.round((Date.parse(`${race.date}T12:00:00Z`) - Date.parse(`${day(last.meeting_date)}T12:00:00Z`)) / 86_400_000) : null;
  return {
    thin: !historyLooksComplete(h?.runs || [], race.date),
    onFile: runs.length,
    name: e.horse,
    noun,
    last5,
    last,
    daysSince,
    wins5: last5.filter((r) => placeOf(r) === 1).length,
    placed5: last5.filter((r) => (placeOf(r) || 99) <= 3).length,
    trackWins: atTrack.filter((r) => placeOf(r) === 1).length,
    trackRuns: atTrack.length,
    distWins: atDist.filter((r) => placeOf(r) === 1).length,
    distRuns: atDist.length,
    groupWin: groupWins[0] || null,
    winPct: careerText(h) && h?.record?.starts ? Math.round(((h.record.wins || 0) / h.record.starts) * 100) : null,
    barrier: bm
      ? { row: bm[1].toLowerCase() === 'fr' ? 'front' : 'second', pos: Number(bm[2]), text: barrierText(e.barrier) }
      : { row: plainBarrier ? 'front' : null, pos: plainBarrier, text: barrierText(e.barrier) },
    handicap: e.handicap,
    standing: race.start === 'standing',
    price: e.win,
    rank,
    fieldSize: field.filter((x) => !x.scratched && !x.emergency).length,
    driver: tidyName(e.driver),
    lastDriver: tidyName(last?.driver_name),
    trainer: tidyName(e.trainer),
    gearOn: e.gearOn,
    excuse: last && (placeOf(last) || 99) > 1 ? noteFrom(last.review_comment, EXCUSE) : null,
    fade: last && (placeOf(last) || 99) > 3 ? noteFrom(last.review_comment, FADE) : null,
    lastMargin: last && (placeOf(last) || 99) > 1 ? num(last.margin_lengths) : null,
  };
}

// ---------- writing ----------

// Picks one phrasing per horse, the same one every time for the same horse.
const pick = (seed: string, options: string[]) => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return options[h % options.length];
};

const priceText = (n: number) => `$${n >= 10 ? Number(n.toFixed(1)) : n.toFixed(2)}`;
const lastRunWords = (f: Facts) => {
  const r = f.last!;
  const p = placeOf(r);
  const where = [r.venue, r.distance_m ? `${r.distance_m}m` : null].filter(Boolean).join(' ');
  return p === 1 ? `won at ${where} on ${longDate(r.meeting_date)}` : p ? `ran ${ORD(p)} at ${where} on ${longDate(r.meeting_date)}${f.lastMargin ? `, beaten ${Number(f.lastMargin.toFixed(1))} lengths` : ''}` : `was unplaced at ${where} on ${longDate(r.meeting_date)}`;
};

function forPoints(f: Facts) {
  const out: string[] = [];
  const groupLast = f.groupWin && f.last && f.groupWin.date === day(f.last.meeting_date);
  if (groupLast) out.push(`Won the Group ${f.groupWin!.level}${f.groupWin!.race ? ` ${f.groupWin!.race}` : ''} last start`);
  else if (f.groupWin) out.push(`Group ${f.groupWin.level} winner${f.groupWin.race ? ` (${f.groupWin.race}, ${f.groupWin.year})` : ''}`);
  if (groupLast) {
    // already said
  } else if (f.last && placeOf(f.last) === 1) out.push('Won last start');
  else if (f.last && (placeOf(f.last) || 99) <= 3) out.push(`Placed ${ORD(placeOf(f.last)!)} last start`);
  const lastN = f.last5.length === 5 ? 'last five' : `last ${words(f.last5.length)} starts on file`;
  if (f.wins5 >= 2) out.push(`${cap(words(f.wins5))} wins from the ${lastN}`);
  else if (f.placed5 >= 3) out.push(`Placed in ${words(f.placed5)} of the ${lastN}`);
  if (f.excuse) out.push(`Excuse last start (${f.excuse})`);
  if (f.rank === 1) out.push(`Favourite at ${priceText(f.price!)}`);
  else if (f.rank && f.rank <= 3) out.push(`Well backed at ${priceText(f.price!)}`);
  if (!f.standing && f.barrier.row === 'front' && f.barrier.pos && f.barrier.pos <= 3) out.push(`Good draw (${f.barrier.text})`);
  if (!f.standing && f.barrier.row === 'second' && f.barrier.pos === 1) out.push('Second row 1 should give it a trail');
  if (f.standing && f.handicap === 0) out.push('Off the front mark');
  if (f.trackWins >= 2) out.push(`${cap(words(f.trackWins))} wins at the track`);
  else if (f.trackWins === 1 && f.onFile >= 10) out.push('A winner at the track');
  if (f.distWins >= 1 && f.distWins >= f.trackWins) out.push(`${f.distWins > 1 ? `${cap(words(f.distWins))} wins` : 'Has won'} at around the distance`);
  if (f.winPct != null && f.winPct >= 25) out.push(`${f.winPct}% winning strike rate`);
  return out.slice(0, 3);
}

function againstPoints(f: Facts) {
  const out: string[] = [];
  if (!f.last) out.push('No recent form to go on');
  if (f.fade) out.push(`Stewards' report last start: ${f.fade}`);
  else if (f.last && (placeOf(f.last) || 99) > 3 && f.lastMargin && f.lastMargin >= 8) out.push(`Beaten ${Number(f.lastMargin.toFixed(1))} lengths last start`);
  if (f.last5.length >= 3 && f.placed5 === 0) out.push(`Unplaced at each of its last ${words(f.last5.length)} starts`);
  if (!f.standing && f.barrier.row === 'front' && f.barrier.pos && f.barrier.pos >= 7) out.push(`Wide draw (${f.barrier.text})`);
  if (!f.standing && f.barrier.row === 'second' && f.barrier.pos && f.barrier.pos >= 2) out.push(`Back row draw (${f.barrier.text})`);
  if (f.standing && f.handicap && f.handicap > 0) out.push(`Starts off a ${f.handicap}m handicap`);
  if (f.daysSince != null && f.daysSince >= 56) out.push(`First up after ${Math.round(f.daysSince / 7)} weeks`);
  if (f.rank && f.price && f.price >= 21) out.push(`Outsider at ${priceText(f.price)}`);
  if (f.last5.length >= 5 && f.distRuns === 0) out.push('No runs at around this distance on record');
  if (f.groupWin == null && f.last5.length === 5 && f.wins5 === 0 && f.placed5 > 0 && f.placed5 < 3 && out.length < 2) out.push('Yet to win in its last five');
  return out.slice(0, 3);
}

function verdict(f: Facts) {
  let s = 0;
  if (f.rank === 1) s += 3;
  else if (f.rank === 2) s += 2;
  else if (f.rank === 3) s += 1;
  else if (f.price && f.price >= 21) s -= 2;
  if (f.last && placeOf(f.last) === 1) s += 2;
  else if (f.last && (placeOf(f.last) || 99) <= 3) s += 1;
  if (f.wins5 >= 2) s += 1;
  if (f.groupWin) s += 1;
  if (!f.standing && f.barrier.row === 'front' && (f.barrier.pos || 99) <= 3) s += 1;
  if (!f.standing && ((f.barrier.row === 'front' && (f.barrier.pos || 0) >= 7) || (f.barrier.row === 'second' && (f.barrier.pos || 0) >= 2))) s -= 1;
  if (f.fade) s -= 1;
  if (f.last5.length >= 3 && f.placed5 === 0) s -= 2;
  if (s >= 5) return pick(f.name, ['Rates one of the main chances.', 'Hard to beat on this form.', 'Must be considered one of the main chances.']);
  if (s >= 3) return pick(f.name, ['Rates a winning chance.', 'Has every chance with the right run.', 'Firmly in the mix.']);
  if (s >= 1) return pick(f.name, ['Can run a place.', 'Capable of a placing.', 'Looks a place chance.']);
  return pick(f.name, ['Needs things to go its way.', 'Looks to need luck from here.', 'Others appeal more on this form.']);
}

function drawSentence(f: Facts) {
  if (f.standing) {
    if (f.handicap === 0) return `Off the front mark in a standing start, ${f.noun} should be able to find a good position.`;
    if (f.handicap) return `${cap(f.noun)} has ${f.handicap}m to make up from the handicap.`;
    return null;
  }
  const b = f.barrier;
  if (!b.text) return null;
  if (b.row === 'second') return b.pos === 1 ? `From ${b.text}, ${f.noun} should get a trail behind the leader.` : `From ${b.text}, ${f.noun} will need cover and luck in running.`;
  if (!b.pos) return null;
  if (b.pos <= 3) return `Drawn ${b.text}, ${f.noun} should be able to hold a forward position.`;
  if (b.pos <= 6) return `From ${b.text}, ${f.noun} will need some early speed to find a handy spot.`;
  return `The wide draw (${b.text}) means ${f.noun} is likely to settle back.`;
}

export type Written = { forCase: string; againstCase: string; comment: string } | null;

// "Won last start; two wins from the last five; good draw (barrier 2)".
const points = (list: string[]) =>
  list.map((p, i) => (i === 0 || /^(Group|Stewards)/.test(p) || /^[A-Z][a-z]+ [A-Z]/.test(p) ? p : p.charAt(0).toLowerCase() + p.slice(1))).join('; ');

export function writeRunner(e: Entry, h: HorseRecord | null, race: Race & { venue?: string; date: string }, field: Entry[]): Written {
  const f = read(e, h, race, field);
  // Too little form on file to say anything fair: the editor writes this one.
  if (f.thin) return null;
  const pros = forPoints(f);
  const cons = againstPoints(f);
  const sentences: string[] = [];
  if (f.last) {
    const figs = f.last5.map(figure).reverse().join('');
    sentences.push(`${f.name} ${lastRunWords(f)}${f.last5.length >= 3 ? ` (${f.last5.length === 5 ? 'last five' : `last ${words(f.last5.length)}`}: ${figs})` : ''}.`);
    if (f.excuse) sentences.push(`Stewards reported it ${/^(held|checked|interfered|hampered|inconvenienced|crowded|tightened|blocked)/i.test(f.excuse) ? `was ${f.excuse}` : `had this: ${f.excuse}`}, so the run can be marked up.`);
    else if (f.fade) sentences.push(`Stewards reported: ${f.fade}.`);
  }
  const draw = drawSentence(f);
  if (draw) sentences.push(draw);
  const people: string[] = [];
  if (f.driver && f.lastDriver && lc(f.driver) !== lc(f.lastDriver) && lc(initialled(f.driver)) !== lc(f.lastDriver)) people.push(`${f.driver} takes over the drive from ${f.lastDriver}`);
  else if (f.driver && f.trainer) people.push(`${f.driver} drives for trainer ${f.trainer}`);
  if (f.gearOn) people.push(`it adds ${String(f.gearOn).toLowerCase()}`);
  if (people.length) sentences.push(`${cap(people.join(', and '))}.`);
  sentences.push(verdict(f));
  return {
    forCase: pros.length ? points(pros) : 'Hard to make a strong case on the form available',
    againstCase: cons.length ? points(cons) : 'Hard to fault on recent form',
    comment: sentences.join(' '),
  };
}

// Form figures and lines for the card.
export function formFor(h: HorseRecord | null, before: string) {
  const runs = pastRuns(h?.runs || [], before).slice(0, 5);
  if (!runs.length) return { figures: null, lines: null, lastStart: null, onFile: 0, complete: false };
  const last = runs[0];
  const p = placeOf(last);
  const lastStart = [
    `${p ? ORD(p) : String(last.placing || 'Unplaced')}${last.race_name ? ` ${cleanRaceName(last.race_name)}` : ''}`,
    [last.venue, last.distance_m ? `${last.distance_m}m` : null].filter(Boolean).join(' '),
    longDate(last.meeting_date),
  ].join(', ');
  return { figures: runs.map(figure).reverse().join(''), lines: runs.map(formLine).join('\n'), lastStart, onFile: runs.length, complete: historyLooksComplete(h?.runs || [], before) };
}

// ---------- Race maps (src/race-map.ts) ----------
// What a new race map fills in by itself, beyond the field: each horse's
// record boxes, the text above the map and the footnote. Where a horse's
// history isn't all on file, the box is left empty rather than guessed.
// Barrier speeds are the analyst's own call.
export type MapHorse = HorseRecord & { sire?: string | null; dam?: string | null; bestMile?: string | null };

const isEmpty = (v: unknown) => v == null || String(v).trim() === '';
const counted = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

// RISE writes "Fr4" (front row 4) and "Sr1" (second row 1); TAB plain numbers.
// "Scr" and "Sr-" are not gates.
export const gateText = (b?: string | null) => (/^(scr|[fs]r-?)$/i.test(String(b || '').trim()) ? null : String(b || '').trim().replace(/^Fr(?=\d+$)/i, '') || null);
const noCountry = (s?: string | null) => String(s || '').replace(/\s*\([a-z]{2,3}\)\s*$/i, '').trim();

const recordLine = (label: string, runs: Run[]) => {
  const won = runs.filter((r) => placeOf(r) === 1).length;
  const placed = runs.filter((r) => [2, 3].includes(placeOf(r) ?? 0)).length;
  return `${label} | ${counted(runs.length, 'start')} | ${counted(won, 'win')}, ${counted(placed, 'placing')}`;
};

/** The runner's Career, Form, Best mile, About the horse and Records, filling only what is empty. */
export function fillMapRunner(r: Record<string, any>, h: MapHorse | null, race: { venue?: string | null; date: string; start?: string | null }) {
  if (!h) return;
  const set = (k: string, v: unknown) => {
    if (isEmpty(r[k]) && !isEmpty(v)) r[k] = v;
  };
  const breeding = h.sire && h.dam ? ` (${noCountry(h.sire)} – ${noCountry(h.dam)})` : '';
  if (h.sex) set('profile', `${h.sex.charAt(0).toUpperCase()}${h.sex.slice(1).toLowerCase()}${breeding}`);
  set('bestMile', mileRate(h.bestMile));
  const form = formFor(h, race.date);
  if (!form.complete) return;
  set('form', form.figures);
  if (!careerText(h)) return;
  const c = h.record!;
  const figures = `${c.starts}: ${c.wins ?? 0}-${c.seconds ?? 0}-${c.thirds ?? 0}`;
  set('career', figures);
  if (!isEmpty(r.records)) return;
  const stakes = Math.round(Number(String(c.stakes ?? '').replace(/[^\d.]/g, '')) || 0);
  const past = pastRuns(h.runs, race.date);
  const out = [`Overall | ${figures}${stakes ? ` | $${stakes.toLocaleString('en-AU')}` : ''}`];
  // Track and start-type figures only when every start is on file.
  if (past.length >= Number(c.starts)) {
    if (race.venue) out.push(recordLine(race.venue, past.filter((x) => sameTrack(x.venue, race.venue))));
    const kind = race.start === 'standing' ? 'Stand' : 'Mobile';
    const known = past.filter((x) => x.start_type);
    if (known.length === past.length) out.push(recordLine(`${kind} starts`, past.filter((x) => new RegExp(`^${kind}`, 'i').test(String(x.start_type)))));
  }
  const last = past[0];
  if (last) {
    const p = placeOf(last);
    const when = new Date(`${String(last.meeting_date).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    out.push(`Last start | ${p === 1 ? 'Won' : p ? ORD(p) : 'Unplaced'} | ${[last.venue, when].filter(Boolean).join(', ')}`);
  }
  r.records = out.join('\n');
}

const isNZ = (tz?: string | null) => /^Pacific\/Auckland$/.test(tz || '');
// "AEDT", "AEST", "ACDT", "AWST" on the day of the race.
const zoneName = (tz: string, at: string) => new Intl.DateTimeFormat('en-AU', { timeZone: tz, timeZoneName: 'short' }).formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')?.value || 'local time';

const SPEED_LINE = 'Barrier speeds are Harnesslink ratings.';

/** The text above a movable map and the footnote, for a new map. */
export function mapDefaults(map: Record<string, any>, race: { timezone?: string | null; startTime?: string | null; date: string }) {
  const tz = race.timezone || 'Australia/Sydney';
  if (map.interactive && !map.draftWithClaude && isEmpty(map.expectedIntro))
    map.expectedIntro = 'The map starts with where we expect the field to settle. Drag each runner to where you think it will be, using the outside line and three-wide line as needed.';
  if (isEmpty(map.footnote)) {
    const zone = isNZ(tz) ? 'NZ time' : zoneName(tz, race.startTime || `${race.date}T09:00:00Z`);
    map.footnote = `Race time is ${zone}.`;
  }
}

/** Keeps our own footnote up to date: when the odds came in, and whose ratings the barrier speeds are. A footnote the analyst wrote is left alone. */
export function footnoteLines(map: Record<string, any>, timezone?: string | null, now = new Date()) {
  const tz = timezone || 'Australia/Sydney';
  if (/^Race time is /.test(String(map.footnote || '')) && (map.runners || []).some((r: any) => !r.scratched && !isEmpty(r.odds))) {
    const today = now.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz });
    map.footnote = `${isNZ(tz) ? 'NZ TAB' : 'TAB'} fixed win odds as at ${today}. Odds are subject to change.\n${map.footnote}`;
  }
  const rated = (map.runners || []).filter((r: any) => !r.scratched && !isEmpty(r.speed)).length;
  const note = String(map.footnote || '');
  if (rated > 1 && /Race time is [^.\n]+\.$/.test(note.trim())) map.footnote = `${note.trim()} ${SPEED_LINE}`;
}

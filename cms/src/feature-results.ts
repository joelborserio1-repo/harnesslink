import type { Core } from '@strapi/strapi';
import { api } from './race-analysis';

// Feature race pages fill themselves in after the race. Every 30 minutes
// (cron-tasks.ts) each published event page is checked: once its race (or a
// carnival's race night) is official in the racing API, the result goes on the
// page and is published:
//   - a row in Previous winners: placings, driver, trainer, odds, mile rate, replay;
//   - "Last winner" and the win counts in the About text ("3 – Emma Stewart: …");
//   - a carnival night's winner, and the bonus contenders' wins;
//   - our own report, linked once it is published.
// The Feature Races pages (web/src/lib/featureHub.ts) take placings from here.
// Only blanks are filled: nothing a person typed is changed. A page with
// unpublished edits is left alone until those are published.

const UID = 'api::event-page.event-page';
const DAY = 86_400_000;
const LOOKBACK = 45; // days
const SETTLE = 60 * 60_000; // an hour after the start, so protests are dealt with

export type Result = {
  winner: string; driver: string; trainer: string; barrier: string; odds: string; time: string; mileRate: string;
  second: string; third: string; replayUrl: string; startsAt: number;
};
export type Row = { id?: number; year?: string | null; race?: string | null; winner?: string | null } & Partial<Record<Field, string | null>>;
type Field = 'driver' | 'trainer' | 'prizeMoney' | 'slotHolder' | 'barrier' | 'odds' | 'time' | 'mileRate' | 'second' | 'third' | 'storyUrl' | 'replayUrl';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const words = (s: string) => s.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
/** "Minstrel NZ", "Dynamite Dan" and "Dynamitedan" compare equal to themselves without spaces or country. */
export const horseKey = (s?: string | null) => (s || '').toLowerCase().replace(/\s*\(?\b(nz|usa|aus|us|im)\b\)?\s*$/, '').replace(/[^a-z0-9]/g, '');

// The feed gives some names in capitals or as initials.
const FULL: Record<string, string> = { 'g w dixon': 'Grant Dixon', 'g f j bond, s a bond': 'GJ Bond, Skye A Bond', 'dylan egerton-gree': 'Dylan Egerton-Green' };
export function personName(raw?: string | null): string {
  const s = (raw || '').trim();
  if (FULL[s.toLowerCase()]) return FULL[s.toLowerCase()];
  if (!s || s !== s.toUpperCase()) return s.replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`);
  return s.toLowerCase().replace(/(^|[\s'’&,-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase()).replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`);
}
/** Seconds ("118.7") as a clock ("1:58.7"). */
export const clock = (v: unknown) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '';
  const tenths = Math.round(n * 10);
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;
};

// ---------- finding the race ----------
const LOOSE = new Set(['the', 'a', 'g', 'of', 'nz', 'pacing', 'gold', 'trotting', 'group', 'final']);
export function pickRace<T extends { name: string; stakes?: number | null }>(title: string, races: T[]): T | null {
  const want = words(title).filter((w) => !LOOSE.has(w));
  const all = words(title);
  const trot = /trot/i.test(title);
  const has = (name: string, list: string[]) => list.every((w) => words(name).some((n) => (w.length > 3 ? n.startsWith(w) : n === w)));
  return (
    races
      .filter((r) => want.length && has(r.name, want))
      .filter((r) => !/consolation|\bheat\b|\bht ?\d|prelude|qualif|trial/i.test(r.name) && (trot || !/trot/i.test(r.name)))
      .sort((a, b) => Number(has(b.name, all)) - Number(has(a.name, all)) || (Number(b.stakes) || 0) - (Number(a.stakes) || 0))[0] ?? null
  );
}
export const venueKey = (s?: string | null) => words(s || '').filter((w) => !['club', 'park', 'raceway', 'tabcorp', 'paceway', 'the'].includes(w)).join('');

async function officialResult(title: string, venue: string, date: string, tz: string): Promise<Result | null> {
  const country = tz === 'Pacific/Auckland' ? 'NZ' : 'AU';
  const meetings: any[] = (await api(`/meetings?country=${country}&on=${date}`)) || [];
  const v = venueKey(venue);
  const m = meetings.find((x) => { const k = venueKey(x.venue); return !!v && !!k && (k.includes(v) || v.includes(k)); });
  if (!m) return null;
  const card = await api(`/meetings/${m.id}`);
  const race = pickRace(title, (card?.races || []).map((r: any) => ({ id: r.id, name: r.name || '', stakes: Number(r.stakes_total) || null })));
  return race ? readResult(await api(`/races/${(race as any).id}`)) : null;
}

/** The runners given a place (two in a dead heat), each once. */
function placedAt(r: any, place: number): any[] {
  const seen = new Map<string, any>();
  for (const e of r?.entries || []) {
    const k = horseKey(e.horse_name);
    if (!e.scratched && Number(e.placing) === place && k && !(seen.get(k)?.latest_prices?.length)) seen.set(k, e);
  }
  return [...seen.values()];
}

/** Driver, trainer and breeding ("Sire & Dam") of 1st, 2nd and 3rd. In a dead heat the horses keep their order, split by " / ". */
export function placegetters(r: any): { horse: string; driver: string; trainer: string; breeding: string }[] {
  const plain = (s: unknown) => String(s || '').replace(/\s*\([a-z]{2,3}\)\s*$|\s+(?:usa|nz)\s*$/i, '').replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`).trim();
  return [1, 2, 3].map((place) => {
    const list = placedAt(r, place);
    const each = (f: (e: any) => string) => { const all = list.map(f); return all.every(Boolean) ? all.join(' / ') : ''; };
    return {
      horse: list.map((e) => String(e.horse_name).trim()).join(' / '),
      driver: each((e) => personName(e.driver_name)), trainer: each((e) => personName(e.trainer_name)),
      breeding: each((e) => (plain(e.sire) && plain(e.dam) ? `${plain(e.sire)} & ${plain(e.dam)}` : '')),
    };
  });
}

export function readResult(r: any, now = Date.now()): Result | null {
  const startsAt = Date.parse(r?.start_time || '');
  if (!/^result/.test(r?.status || '') || !(startsAt + SETTLE < now)) return null;
  const [first, second, third] = [placedAt(r, 1), placedAt(r, 2), placedAt(r, 3)];
  // A dead heat for first is for a person to write up. One for second has no third.
  if (first.length !== 1 || !second.length || (!third.length && second.length < 2)) return null;
  const w = first[0];
  const price = (t: string) => Number((w.latest_prices || []).find((p: any) => p.market_type === t)?.price);
  const odds = [price('win'), price('tote_win')].find((n) => Number.isFinite(n) && n > 1.01);
  const names = (list: any[]) => list.map((e) => String(e.horse_name).trim()).join(' / ');
  return {
    winner: names(first), driver: personName(w.driver_name), trainer: personName(w.trainer_name),
    barrier: String(w.barrier || '').replace(/^Fr(?=\d)/, ''), odds: odds ? `$${odds.toFixed(2)}` : '',
    time: clock(r.win_time), mileRate: clock(r.mile_rate), second: names(second), third: names(third),
    replayUrl: /^https:\/\//.test(r.replay_video || '') ? r.replay_video : '', startsAt,
  };
}

// ---------- the page's date ----------
export function raceDate(e: { eventStart?: string | null; subtitle?: string | null }, tz: string): string | null {
  if (e.eventStart) return new Date(e.eventStart).toLocaleDateString('en-CA', { timeZone: tz });
  const m = /\b(\d{1,2}) ([A-Za-z]+) (\d{4})\b/.exec(e.subtitle || '');
  const month = m ? MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) : -1;
  return m && month >= 0 ? `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

// ---------- Previous winners ----------
/** The rows with this result added or its blanks filled; null when nothing changes. */
export function withResult(rows: Row[], r: Result, date: string, extra: { prizeMoney?: string | null; slotHolder?: string | null; storyUrl?: string | null }): { rows: Row[]; added: boolean } | null {
  const year = date.slice(0, 4);
  const month = MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3);
  const same = rows.filter((x) => (x.year || '').startsWith(year));
  // Only the columns this page already uses, so a new one doesn't appear full of dashes.
  const uses = (f: Field) => !rows.length || rows.some((x) => String(x[f] ?? '').trim());
  const value: Partial<Record<Field, string>> = {
    driver: r.driver, trainer: r.trainer, second: r.second, third: r.third, replayUrl: r.replayUrl, storyUrl: extra.storyUrl || '',
    ...(uses('odds') && { odds: r.odds }), ...(uses('mileRate') && { mileRate: r.mileRate }), ...(uses('barrier') && { barrier: r.barrier }),
    ...(rows.length && uses('time') && { time: r.time }), ...(uses('prizeMoney') && { prizeMoney: extra.prizeMoney || '' }),
    ...(uses('slotHolder') && { slotHolder: extra.slotHolder || '' }),
  };
  const row = same.find((x) => horseKey(x.winner) === horseKey(r.winner) && !(/\((\w+)\)/.exec(x.year || '')?.[1] ?? month).localeCompare(month));
  if (row) {
    const blanks = Object.fromEntries(Object.entries(value).filter(([k, v]) => v && !String(row[k as Field] ?? '').trim()));
    return Object.keys(blanks).length ? { rows: rows.map((x) => (x === row ? { ...x, ...blanks } : x)), added: false } : null;
  }
  // This edition already has a different winner typed in: leave it to the newsroom.
  if (same.some((x) => new RegExp(`\\(${month}\\)`).test(x.year || ''))) return null;
  const filled = Object.fromEntries(Object.entries(value).filter(([, v]) => v));
  return { rows: [{ year: same.length ? `${year} (${month})` : year, winner: r.winner, ...filled }, ...rows], added: true };
}

// ---------- the About text ----------
const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const more = (n: string): string | null => {
  if (/^\d+$/.test(n)) return String(Number(n) + 1);
  const i = COUNT.indexOf(n.toLowerCase());
  if (i < 1) return null;
  const next = COUNT[i + 1] ?? String(i + 1);
  return /^[A-Z]/.test(n) ? next[0].toUpperCase() + next.slice(1) : next;
};
/** "Last winner" and the win counts, for a result just added. Other text is the newsroom's. */
export function updateAbout(html: string, r: Result, date: string): string {
  const year = date.slice(0, 4);
  const when = `${MONTHS[Number(date.slice(5, 7)) - 1]} ${year}`;
  const who = (kind: string) => (/trainer/i.test(kind) ? r.trainer : /driver/i.test(kind) ? r.driver : '');
  const same = (a: string, b: string) => !!b && a.replace(/\s+/g, ' ').trim().toLowerCase() === esc(b).toLowerCase();
  let out = html
    .replace(/(<strong>Last winner:<\/strong>\s*)[^<]*/g, (_m, a: string) => `${a}${esc(r.winner)} (${when}), driven by ${esc(r.driver)}`)
    .replace(/(<small>Last winner<\/small>\s*<strong>)[^<]*(<\/strong>\s*<span>)[^<]*/g, (_m, a: string, b: string) => `${a}${esc(r.winner)}${b}${when}, driven by ${esc(r.driver)}`)
    // "Most wins, trainer since 2000: three, Emma Stewart"
    .replace(/(<strong>Most wins, ([^<:]*):<\/strong>\s*)([A-Za-z]+|\d+), ([^<]+)/g, (m, a: string, kind: string, n: string, name: string) => (same(name, who(kind)) && more(n) ? `${a}${more(n)}, ${name}` : m))
    .replace(/(<small>Most wins, ([^<]*)<\/small>\s*<strong>)([A-Za-z]+|\d+)(<\/strong>\s*<span>)([^<]+)/g, (m, a: string, kind: string, n: string, b: string, name: string) => (same(name, who(kind)) && more(n) ? `${a}${more(n)}${b}${name}` : m));
  // "3 – Emma Stewart (since 2000): Manawarra Goforgold (2007), …" under "Most wins as a trainer".
  out = out
    .split(/(?=<h[2-6]\b)/)
    .map((part) => {
      const kind = /^<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/.exec(part)?.[1].replace(/<[^>]+>/g, '') || '';
      if (!/most wins/i.test(kind) || !who(kind)) return part;
      return part.replace(/(<li\b[^>]*>\s*<strong>)(\d+)( – )([^<(:]+?)((?:\s*\([^)]*\))?:?<\/strong>)([^<]*)/g, (m, a: string, n: string, dash: string, name: string, end: string, list: string) =>
        same(name, who(kind)) ? `${a}${Number(n) + 1}${dash}${name}${end}${/\(\d{4}/.test(list) ? `${list.trimEnd()}, ${esc(r.winner)} (${year})` : list}` : m);
    })
    .join('');
  return out;
}

// ---------- our report ----------
export function pickStory(raceTitle: string, winner: string, stories: { slug: string; title: string }[]): string | null {
  const race = words(raceTitle).filter((w) => !LOOSE.has(w) && w !== 'cup');
  const hit = stories.find((s) => {
    const t = words(s.title);
    return t.join('').includes(horseKey(winner)) && race.length > 0 && race.every((w) => t.some((x) => (w.length > 3 ? x.startsWith(w) : x === w)));
  });
  return hit ? `/${hit.slug}/` : null;
}
export async function findStory(strapi: Core.Strapi, raceTitle: string, r: Pick<Result, 'winner' | 'startsAt'>): Promise<string | null> {
  const list = await strapi.db.query('api::article.article').findMany({
    where: { publishedAt: { $notNull: true }, publishDate: { $gt: new Date(r.startsAt).toISOString(), $lt: new Date(r.startsAt + 5 * DAY).toISOString() } },
    select: ['slug', 'title'], orderBy: { publishDate: 'asc' }, limit: 500,
  });
  return pickStory(raceTitle, r.winner, list as { slug: string; title: string }[]);
}

// ---------- the job ----------
let first = true;
let running = false;

export async function fillFeatureResults(strapi: Core.Strapi, { all = false, now = new Date() } = {}) {
  if (running || !process.env.HARNESSLINK_API_KEY) return;
  running = true;
  // Races over 3 days old only wait for a report or replay: checked at start-up and once a day.
  const deep = all || first || (now.getUTCHours() === 19 && now.getUTCMinutes() < 30);
  first = false;
  try {
    const populate = { results: true, rounds: true, contenders: true, slotHolders: true };
    const live = (await strapi.documents(UID).findMany({ status: 'published', fields: ['updatedAt'], limit: 200 } as never)) as any[];
    for (const page of live) {
      try {
        const e = (await strapi.documents(UID).findOne({ documentId: page.documentId, status: 'draft', populate } as never)) as any;
        if (!e) continue;
        const tz = e.timezone || 'Australia/Sydney';
        const today = now.toLocaleDateString('en-CA', { timeZone: tz });
        const due = (date?: string | null) => {
          const age = date ? Math.round((Date.parse(today) - Date.parse(date)) / DAY) : -1;
          return age >= 0 && age <= (deep ? LOOKBACK : 3);
        };
        const data = e.format === 'carnival' ? await carnival(strapi, e, tz, due) : await single(strapi, e, tz, due);
        if (!data) continue;
        if (Date.parse(e.updatedAt) - Date.parse(page.updatedAt) > 5000) {
          strapi.log.warn(`[feature-results] "${e.title}" has unpublished edits: its result waits until they are published`);
          continue;
        }
        await strapi.documents(UID).update({ documentId: e.documentId, data: data as never });
        await strapi.documents(UID).publish({ documentId: e.documentId });
        strapi.log.info(`[feature-results] filled in "${e.title}": ${Object.keys(data).join(', ')}`);
      } catch (err) {
        strapi.log.warn(`[feature-results] ${page.documentId}: ${(err as Error).message}`);
      }
    }
  } finally {
    running = false;
  }
}

type Due = (date?: string | null) => boolean;
async function single(strapi: Core.Strapi, e: any, tz: string, due: Due) {
  const date = raceDate(e, tz);
  if (!date || !due(date)) return null;
  const rows: Row[] = e.results || [];
  const r = await officialResult(e.title, e.venue || e.location || '', date, tz);
  if (!r) return null;
  const slotHolder = (e.slotHolders || []).find((s: any) => s.runner && horseKey(s.runner) === horseKey(r.winner))?.name;
  const next = withResult(rows, r, date, { prizeMoney: e.prizeMoney, slotHolder, storyUrl: await findStory(strapi, e.title, r) });
  if (!next) return null;
  const about = next.added && e.aboutHtml ? updateAbout(e.aboutHtml, r, date) : e.aboutHtml;
  return { results: changed(rows, next.rows), ...(about !== e.aboutHtml && { aboutHtml: about }) };
}

// Rows already there go back by id with only what changed, so photos and silks stay.
function changed(before: any[], after: any[]) {
  return after.map((x) => {
    const old = before.find((b) => b.id && b.id === x.id);
    return old ? { id: x.id, ...Object.fromEntries(Object.entries(x).filter(([k, v]) => old[k] !== v)) } : x;
  });
}

async function carnival(strapi: Core.Strapi, e: any, tz: string, due: Due) {
  const rounds: any[] = e.rounds || [];
  const contenders: any[] = e.contenders || [];
  const nextRounds = rounds.map((x) => ({ ...x }));
  const nextContenders = contenders.map((x) => ({ ...x }));
  let touched = false;
  for (const n of nextRounds) {
    if (!due(n.date) || (n.winner && n.storyUrl && n.replayUrl)) continue;
    const r = await officialResult(n.raceName, n.venue, n.date, tz);
    if (!r || (n.winner && horseKey(n.winner) !== horseKey(r.winner))) continue;
    const isNew = !n.winner;
    const fill = { winner: r.winner, winnerDriver: r.driver, winnerTrainer: r.trainer, replayUrl: r.replayUrl, storyUrl: await findStory(strapi, n.raceName, r) };
    for (const [k, v] of Object.entries(fill)) if (v && !n[k]) { n[k] = v; touched = true; }
    if (isNew && n.qualifier !== false && !n.isFinal && e.showBonus) {
      const race = [n.sponsor, n.raceName].filter(Boolean).join(' ');
      const c = nextContenders.find((x) => horseKey(x.horse) === horseKey(r.winner));
      if (c) Object.assign(c, { wins: (c.wins || 0) + 1, racesWon: [c.racesWon, race].filter(Boolean).join(', ') });
      else nextContenders.push({ horse: r.winner, wins: 1, racesWon: race, trainer: r.trainer, driver: r.driver, status: 'alive' });
    }
  }
  if (!touched) return null;
  return { rounds: changed(rounds, nextRounds), ...(JSON.stringify(contenders) !== JSON.stringify(nextContenders) && { contenders: changed(contenders, nextContenders) }) };
}

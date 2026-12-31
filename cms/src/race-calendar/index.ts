import type { Core } from '@strapi/strapi';
import { api } from '../race-analysis';
import { findStory, readResult, venueKey } from '../feature-results';
import { ageSexOf, horseKey, marginsOf, placegetters, sameHorse } from '../placings';
import { matchCard, sameName, withLastWinners } from './match';
import seedRows from './australia.json';

// The feature race calendar (newsroom: "Race calendar"). Each race is an entry
// the newsroom can edit, and the public calendar page is drawn from it.
//
//  - The Australian races are loaded once from ./australia.json (the same file
//    the website carries as its fallback). Entries changed or deleted in the
//    newsroom are never put back.
//  - Every 30 minutes (cron-tasks.ts) races due are looked up in the racing API:
//    an hour after the start, 1st, 2nd and 3rd go in by themselves, each with
//    age and sex, breeding, trainer, driver and odds, and the margins, mile rate and replay. ./match.ts decides which race it is.
//  - An entry with a winner typed in is left alone. One we can't be sure of stays
//    blank: type the result, or the Race ID and the rest is filled in.
//  - "Write the result story" on an entry starts a draft (src/story-builder.ts);
//    once a report is published the calendar links to it.

export const FEATURE_RACE = 'api::feature-race.feature-race';
const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const sydney = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' });
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type Seed = (typeof seedRows)[number];

/** Every seed race with its lasting key; twins on one card get "-2". */
export function seedEntries(rows: Seed[] = seedRows) {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = [r.date || 'tbc', slug(r.race), slug(r.class || ''), slug(r.track), slug(r.gait)].filter(Boolean).join('-');
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return {
      calendarKey: n > 1 ? `${base}-${n}` : base,
      race: r.race, date: r.date || null, track: r.track, state: r.state, country: 'AU', raceClass: r.class || null,
      age: r.age || null, sex: r.sex || null, gait: r.gait, grade: r.status || null, stakes: Number(r.stakes) || null,
      stakesNote: r.stakeNote || (r.stakes && !Number(r.stakes) ? String(r.stakes) : null), distance: Number(r.distance) || null,
    };
  });
}

const store = (strapi: Core.Strapi) => strapi.store({ type: 'plugin', name: 'harnesslink' });
let loaded = false;

/** Runs behind the start-up, so the newsroom opens at once. */
export async function seedRaceCalendar(strapi: Core.Strapi) {
  const done = new Set(((await store(strapi).get({ key: 'race_calendar_keys' })) as string[] | null) ?? []);
  const wanted = seedEntries().filter((r) => !done.has(r.calendarKey));
  if (wanted.length) {
    // A load cut short by a restart carries on where it stopped.
    const there = new Set((await strapi.db.query(FEATURE_RACE).findMany({ select: ['calendarKey'] })).map((r: any) => r.calendarKey));
    for (const data of wanted) if (!there.has(data.calendarKey)) await strapi.documents(FEATURE_RACE as any).create({ data } as any);
    await store(strapi).set({ key: 'race_calendar_keys', value: [...done, ...wanted.map((r) => r.calendarKey)] });
    strapi.log.info(`[race-calendar] ${wanted.length} races loaded`);
  }
  loaded = true;
  // Once: the races already run. The racing API starts in mid-October 2026;
  // earlier winners come from our own race pages. Tried again if the API was down.
  if (process.env.HARNESSLINK_API_KEY && !(await store(strapi).get({ key: 'race_calendar_backfilled' }))) {
    const r = await fillCalendarResults(strapi, { days: 80 });
    if (r.ok) await store(strapi).set({ key: 'race_calendar_backfilled', value: true });
    strapi.log.info(`[race-calendar] past results: ${r.filled} filled in${r.ok ? '' : ' (the racing API was not answering: tried again at the next start)'}`);
  }
  await fillPastDetails(strapi);
}

/** Winners typed on our own race pages (Previous winners) for races on the calendar without a result. */
async function fromRacePages(strapi: Core.Strapi, today: string) {
  const pages = (await strapi.documents('api::event-page.event-page').findMany({ status: 'published', fields: ['title', 'format'], populate: { results: true }, limit: 200 } as any)) as any[];
  const wins = pages.flatMap((p) => (p.results || []).filter((r: any) => r.winner && (r.race || p.format !== 'carnival')).map((r: any) => ({ ...r, name: r.race || p.title })));
  const rows: any[] = await strapi.db.query(FEATURE_RACE).findMany({ where: { country: 'AU', winner: { $null: true }, date: { $lt: today } } });
  let filled = 0;
  for (const r of rows) {
    const month = new Date(`${r.date}T12:00:00Z`).toLocaleDateString('en-AU', { month: 'short', timeZone: 'UTC' }).slice(0, 3);
    const hits = wins.filter((w) => {
      const [, year, when] = /^(\d{4})(?:\s*\((\w{3})\w*\))?/.exec(w.year || '') || [];
      return year === String(r.date).slice(0, 4) && (!when || when === month) && sameName(r, w.name);
    });
    if (hits.length !== 1) continue;
    const w = hits[0];
    await strapi.documents(FEATURE_RACE as any).update({ documentId: r.documentId, data: { winner: w.winner, second: w.second || null, third: w.third || null, driver: w.driver || null, trainer: w.trainer || null, mileRate: w.mileRate || null, odds: w.odds || null, replayUrl: w.replayUrl || null, storyUrl: w.storyUrl || null, resultSource: 'our race page' } } as any);
    filled++;
  }
  return filled;
}

// Added 31 Dec 2026, beside the winner's driver, trainer and odds.
const DETAILS = ['ageSex', 'breeding', 'secondDriver', 'secondTrainer', 'secondBreeding', 'secondAgeSex', 'secondOdds', 'thirdDriver', 'thirdTrainer', 'thirdBreeding', 'thirdAgeSex', 'thirdOdds', 'margins'];
const PAUSE = 300;
const pause = () => new Promise((ok) => setTimeout(ok, PAUSE));

/**
 * Age and sex, from the horse's own record. Horses known only from TAB have no
 * foaling date, so another record of the same name and dam is tried, then the
 * race's own age when it is for one age only. Placegetters only, one at a time.
 */
async function ageAndSex(runner: { id: number; name: string; dam: string }, r: any): Promise<string> {
  const raceAge = Number(/^(\d)YO$/i.exec(r.age || '')?.[1]) || null;
  if (!runner.id) return '';
  await pause();
  const own = await api(`/horses/${runner.id}`);
  if (!own.foal_date && runner.dam) {
    await pause();
    const found = await api(`/search?q=${encodeURIComponent(runner.name)}`);
    const twins = (found?.horses || []).filter((h: any) => h.id !== runner.id && sameHorse(h.name, runner.name) && horseKey(h.dam) === horseKey(runner.dam));
    for (const t of twins.slice(0, 2)) {
      await pause();
      const h = await api(`/horses/${t.id}`);
      if (h.foal_date) return ageSexOf({ sex: own.sex || h.sex, foal_date: h.foal_date }, r.date, raceAge);
    }
  }
  return ageSexOf(own, r.date, raceAge);
}

/** What is still blank on a result, for each place where the horse is the one we show. */
async function missingDetails(r: any, raw: any): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const got = placegetters(raw);
  const shown = [r.winner, r.second, r.third];
  const same = got.map((p, i) => sameHorse(shown[i], p.horse));
  const put = (field: string, v: string) => { if (v && !r[field]) out[field] = v; };
  for (const [i, p] of got.entries()) {
    if (!same[i]) continue;
    const name = (k: string) => (i ? `${['', 'second', 'third'][i]}${k[0].toUpperCase()}${k.slice(1)}` : k);
    for (const k of ['driver', 'trainer', 'breeding', 'odds'] as const) put(name(k), p[k]);
    if (r[name('ageSex')]) continue;
    const each: string[] = [];
    for (const h of p.runners) each.push(await ageAndSex(h, r));
    if (each.every(Boolean)) put(name('ageSex'), each.join(' / '));
  }
  if (same.every((ok, i) => ok || (i === 2 && !shown[2] && !got[2].horse))) put('margins', marginsOf(raw));
  return out;
}

/** Once: these details for results that were in before we kept them. One race at a time. */
async function fillPastDetails(strapi: Core.Strapi) {
  if (!process.env.HARNESSLINK_API_KEY || (await store(strapi).get({ key: 'race_calendar_details_2' }))) return;
  const rows: any[] = await strapi.db.query(FEATURE_RACE).findMany({ where: { winner: { $notNull: true }, raceId: { $notNull: true }, ageSex: { $null: true } } });
  let filled = 0;
  let failures = 0;
  for (const r of rows) {
    if (failures >= 3) break;
    try {
      const data = await missingDetails(r, await api(`/races/${r.raceId}`));
      if (Object.keys(data).length) {
        await strapi.documents(FEATURE_RACE as any).update({ documentId: r.documentId, data } as any);
        filled++;
      }
    } catch (e) {
      if ((e as any).status !== 404) failures++;
    }
    await pause();
  }
  if (!failures && (filled || !rows.length)) await store(strapi).set({ key: 'race_calendar_details_2', value: true });
  strapi.log.info(`[race-calendar] age, sex, odds and margins: ${filled} past results filled in${failures ? ' (the racing API was not answering: tried again at the next start)' : ''}`);
}

const PUBLIC = ['race', 'date', 'track', 'state', 'country', 'raceClass', 'age', 'sex', 'gait', 'grade', 'stakes', 'stakesNote', 'distance', 'summary', 'winner', 'second', 'third', 'driver', 'trainer', ...DETAILS, 'mileRate', 'odds', 'replayUrl', 'storyUrl', 'raceId'];

export async function publicCalendar(strapi: Core.Strapi) {
  if (!loaded) return null;
  const rows = await strapi.db.query(FEATURE_RACE).findMany({ select: PUBLIC, orderBy: [{ date: 'asc' }, { race: 'asc' }], limit: 5000 });
  withLastWinners(rows);
  // Empty fields are left out: most races have no result yet.
  return rows.map((r: any) => Object.fromEntries([...PUBLIC, 'lastWinner', 'lastYear'].filter((k) => r[k] !== null && r[k] !== undefined && r[k] !== '').map((k) => [k, r[k]])));
}

/** Newsroom editors get the calendar too (Strapi gives a new type to Super Admins only). Once, so it can be unticked. */
export async function grantRaceCalendar(strapi: Core.Strapi) {
  if (await store(strapi).get({ key: 'race_calendar_granted' })) return grantDetails(strapi);
  const role = await strapi.db.query('admin::role').findOne({ where: { code: 'strapi-editor' } });
  const model = strapi.contentTypes[FEATURE_RACE as keyof typeof strapi.contentTypes] as any;
  if (!role || !model) return;
  const fields = Object.keys(model.attributes).filter((k) => !['createdAt', 'updatedAt', 'publishedAt', 'createdBy', 'updatedBy', 'locale', 'localizations', 'documentId', 'id'].includes(k));
  for (const what of ['create', 'read', 'update', 'delete']) {
    const action = `plugin::content-manager.explorer.${what}`;
    if (await strapi.db.query('admin::permission').findOne({ where: { action, subject: FEATURE_RACE, role: role.id } })) continue;
    await strapi.db.query('admin::permission').create({ data: { action, actionParameters: {}, subject: FEATURE_RACE, properties: what === 'delete' ? {} : { fields }, conditions: [], role: role.id } });
  }
  await store(strapi).set({ key: 'race_calendar_granted', value: true });
  await store(strapi).set({ key: 'race_calendar_granted_details_2', value: true });
}

/** The boxes added later, for editors who already had the calendar. Once. */
async function grantDetails(strapi: Core.Strapi) {
  if (await store(strapi).get({ key: 'race_calendar_granted_details_2' })) return;
  const role = await strapi.db.query('admin::role').findOne({ where: { code: 'strapi-editor' } });
  if (!role) return;
  for (const p of await strapi.db.query('admin::permission').findMany({ where: { subject: FEATURE_RACE, role: role.id } }))
    if (p.properties?.fields?.includes('trainer')) await strapi.db.query('admin::permission').update({ where: { id: p.id }, data: { properties: { ...p.properties, fields: [...new Set([...p.properties.fields, ...DETAILS])] } } });
  await store(strapi).set({ key: 'race_calendar_granted_details_2', value: true });
}

// ---------- results ----------

let first = true;
let running = false;

/**
 * Fill in the races that are due. `days` looks further back than usual (a
 * one-off catch-up). Few calls: one list a day, one card a meeting, one race
 * each, never two at once, and it gives up for this round if the API is down.
 */
export async function fillCalendarResults(strapi: Core.Strapi, { days = 0, now = new Date() } = {}) {
  if (running || !loaded || !process.env.HARNESSLINK_API_KEY) return { filled: 0, looked: 0, ok: false };
  running = true;
  // Once a day (and at start-up): races of the last 10 days that had no match or
  // no result, and the next two days' races, so the calendar can link to the field.
  const daily = first || days > 0 || (now.getUTCHours() === 19 && now.getUTCMinutes() < 30);
  const today = sydney(now);
  const from = addDays(today, -Math.max(days, daily ? 10 : 2));
  const to = daily ? addDays(today, 2) : today;
  let filled = 0;
  let looked = 0;
  let failures = 0;
  const ask = async (path: string) => {
    if (failures >= 3) return null;
    try {
      return await api(path);
    } catch (e) {
      if ((e as any).status !== 404) failures++;
      strapi.log.warn(`[race-calendar] ${path}: ${(e as Error).message}`);
      return null;
    }
  };
  const save = (r: any, data: Record<string, unknown>) => {
    Object.assign(r, data);
    return strapi.documents(FEATURE_RACE as any).update({ documentId: r.documentId, data } as any);
  };
  try {
    const rows: any[] = await strapi.db.query(FEATURE_RACE).findMany({ where: { country: 'AU', $or: [{ date: { $gte: from, $lte: to } }, { raceId: { $notNull: true }, winner: { $null: true }, date: { $lte: today } }] }, orderBy: { date: 'asc' } });

    // 1. Which race on the card is it? Asked on the day until known; otherwise once a day.
    const unknown = rows.filter((r) => !r.winner && !r.raceId && (daily || r.date === today));
    for (const date of [...new Set(unknown.map((r) => String(r.date)))]) {
      const meetings: any[] = (await ask(`/meetings?country=AU&on=${date}`)) || [];
      for (const track of [...new Set(unknown.filter((r) => r.date === date).map((r) => r.track))]) {
        const v = venueKey(track);
        const exact = meetings.filter((m) => venueKey(m.venue) === v);
        const close = exact.length ? exact : meetings.filter((m) => { const k = venueKey(m.venue); return !!v && !!k && (k.includes(v) || v.includes(k)); });
        if (close.length !== 1) continue;
        const card = await ask(`/meetings/${close[0].id}`);
        const races = (card?.races || []).map((r: any) => ({ id: Number(r.id), no: Number(r.race_number), name: String(r.name || ''), stakes: Number(r.stakes_total) || null, distance: Number(r.distance_m) || null, gait: r.gait || null, start: r.start_time || null }));
        // All of the day's entries for the track, also those already filled, so none is given twice.
        const mine = rows.filter((r) => r.date === date && r.track === track);
        const found = matchCard(mine, races);
        for (const [i, r] of mine.entries()) {
          const hit = found[i] as any;
          if (!hit || r.winner || r.raceId || mine.some((o) => o.raceId === hit.id)) continue;
          await save(r, { raceId: hit.id, raceStart: hit.start });
        }
      }
    }

    // 2. Run, and an hour ago: the result.
    for (const r of rows) {
      if (r.winner || !r.raceId || r.date > today) continue;
      if (r.raceStart && Date.parse(r.raceStart) + 3_600_000 > now.getTime()) continue;
      looked++;
      const raw = await ask(`/races/${r.raceId}`);
      if (raw && !r.raceStart && raw.start_time) await save(r, { raceStart: raw.start_time });
      const res = raw && readResult(raw, now.getTime());
      if (!res) continue;
      // The result goes in even if a horse's record can't be read; the rest is tried again below.
      const details = await missingDetails({ ...r, winner: res.winner, second: res.second, third: res.third }, raw).catch(() => ({}));
      await save(r, { ...details, winner: res.winner, second: res.second, third: res.third, driver: res.driver, trainer: res.trainer, mileRate: res.mileRate, odds: res.odds, replayUrl: res.replayUrl || null, resultSource: 'automatic' });
      filled++;
      strapi.log.info(`[race-calendar] ${r.date} ${r.race}: ${res.winner}, ${res.second}, ${res.third}`);
    }

    // Once a day: details that weren't there yet for the last few days' results.
    if (daily) {
      for (const r of rows.filter((x) => x.winner && x.raceId && x.date >= addDays(today, -3) && (!x.ageSex || !x.secondAgeSex || !x.thirdAgeSex || !x.margins))) {
        const raw = await ask(`/races/${r.raceId}`);
        const more = raw ? await missingDetails(r, raw).catch(() => ({})) : {};
        if (Object.keys(more).length) await save(r, more);
      }
    }

    // 3. Our report, once it is published.
    for (const r of rows.filter((x) => x.winner && !x.storyUrl && x.date >= addDays(today, -Math.max(days, 7)))) {
      const started = r.storyId && (await strapi.db.query('api::article.article').findOne({ where: { documentId: r.storyId, publishedAt: { $notNull: true } }, select: ['slug'] }));
      const startsAt = Date.parse(r.raceStart || `${r.date}T08:00:00Z`);
      const url = started ? `/${started.slug}/` : await findStory(strapi, r.race.replace(/\s*\((?:grand circuit|trotting masters)\)/i, ''), { winner: r.winner, startsAt });
      if (url) await save(r, { storyUrl: url });
    }
    if (days > 0) filled += await fromRacePages(strapi, today);
    first = false;
  } finally {
    running = false;
  }
  return { filled, looked, ok: failures === 0 };
}

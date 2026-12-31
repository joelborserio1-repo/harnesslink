import type { Core } from '@strapi/strapi';
import { api, normRace, type Entry, type Race } from '../race-analysis';
import { clock } from '../feature-results';
import { personName } from '../placings';
import { FEATURE_RACE } from '.';

// The start of a race report, from a race calendar entry with a result
// (Story Builder: "Feature race result"). Plain facts from the entry and the
// racing API, in our words; the journalist adds the story of the race.

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const bred = (s: string) => s.replace(/\((\w{2,3})\)/g, (m) => m.toUpperCase());
const classWords = (c: string) =>
  c.replace(/\bC ?& ?G\b/i, 'colts and geldings').replace(/\bE ?& ?G\b/i, 'entires and geldings').replace(/\bF ?& ?M\b/i, 'fillies and mares').replace(/\b(Fillies|Mares|Colts|Entires|Geldings|Trotters|Trotting|Trot)\b/g, (w) => w.toLowerCase()).replace(/\s+Open$/i, 's').replace(/^((?:\dYO)(?: & \dYO)?)$/i, '$1s').replace(/(trotters)s$/, '$1').replace(/\s*&\s*/g, ' and ');
const GROUP: Record<string, string> = { G1: 'Group 1', G2: 'Group 2', G3: 'Group 3', Listed: 'Listed' };
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
/** "Miracle Mile (Grand Circuit)" is the Miracle Mile. */
export const plainName = (race: string) => race.replace(/\s*\((?:grand circuit|trotting masters|formerly[^)]*)\)/gi, '').trim();
const withThe = (name: string) => (/^the\s/i.test(name) ? `the ${name.slice(4)}` : `the ${name}`);

type Row = { race: string; raceClass?: string | null; date: string; track: string; grade?: string | null; stakes?: number | null; distance?: number | null; winner: string; second?: string | null; third?: string | null; driver?: string | null; trainer?: string | null; mileRate?: string | null; odds?: string | null };
type Extra = { sire?: string | null; dam?: string | null };

/** Headline and text. `race` is the full field from the racing API, when it answered. */
export function reportFrom(row: Row, race?: Race | null, winner: Extra = {}): { title: string; html: string } {
  const name = plainName(row.race);
  const parts: string[] = [];
  // The card on the night has the last word on the group and the money.
  const official = /\((group ?([123])|listed)/i.exec(race?.name || '');
  const grade = official ? (official[2] ? `Group ${official[2]}` : 'Listed') : GROUP[row.grade || ''];
  const stakes = race?.stakes || row.stakes;
  // Series finals share one name: say which.
  const which = row.raceClass && /\d ?yo/i.test(row.raceClass) && !/\d ?yo/i.test(name) && !/\+/.test(row.raceClass) ? ` for ${classWords(row.raceClass)}` : '';
  const people = [row.driver && `driver ${esc(row.driver)}`, row.trainer && `trainer ${esc(row.trainer)}`].filter(Boolean).join(' and ');
  const worth = [grade, stakes && `$${Math.round(stakes).toLocaleString('en-AU')}`].filter(Boolean).join(', ');
  parts.push(`<p><strong>${esc(row.winner)}</strong> has won ${esc(withThe(name))}${esc(which)}${worth ? ` (${esc(worth)})` : ''} at ${esc(row.track)} on ${esc(longDate(row.date))}${people ? ` for ${people}` : ''}.</p>`);

  const at = (p: number) => (race?.entries ?? []).filter((e) => !e.scratched && Number(e.placing) === p);
  const metres = Number(at(2)[0]?.margin);
  const place = (p: number, typed?: string | null) => (at(p).length ? at(p).map((e) => `${esc(e.horse)}${e.driver ? ` (${esc(e.driver)})` : ''}`).join(' and ') : esc(typed));
  const [second, third] = [place(2, row.second), place(3, row.third)];
  if (second) parts.push(`<p>${second} ${at(2).length > 1 || (!at(2).length && /\s\/\s/.test(row.second || '')) ? 'dead-heated for second' : 'was second'}${metres > 0 ? `, beaten ${metres.toFixed(1)}m` : ''}${third ? `, with ${third} third` : ''}.</p>`);

  const time = clock(race?.winTime);
  const distance = race?.distance || row.distance;
  const facts = [
    row.mileRate && `The winner rated ${esc(row.mileRate)}${distance ? ` over the ${distance}m` : ''}${time ? `, in ${time} overall` : ''}${row.odds ? `, and started at ${esc(row.odds)}` : ''}.`,
    winner.sire && winner.dam && `${esc(row.winner)} is by ${esc(bred(winner.sire))} out of ${esc(bred(winner.dam))}.`,
  ].filter(Boolean);
  if (facts.length) parts.push(`<p>${facts.join(' ')}</p>`);

  const finished = (race?.entries ?? []).filter((e) => !e.scratched && (Number(e.placing) > 0 || !e.emergency)).sort((a, b) => (Number(a.placing) || 99) - (Number(b.placing) || 99) || a.no - b.no);
  if (finished.some((e) => Number(e.placing))) {
    const cell = (v: unknown) => `<td>${esc(v || '–')}</td>`;
    const line = (e: Entry) => `<tr>${[Number(e.placing) ? ordinal(Number(e.placing)) : '–', e.no, e.horse, personName(e.driver), personName(e.trainer), e.win ? `$${e.win.toFixed(2)}` : null].map(cell).join('')}</tr>`;
    parts.push('<h3>Full result</h3>');
    parts.push(`<table class="hl-data"><thead><tr>${['Place', 'No.', 'Horse', 'Driver', 'Trainer', 'Odds'].map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${finished.map(line).join('')}</tbody></table>`);
  }
  if (race?.dividends) parts.push(`<p><em>Dividends: ${esc(race.dividends)}</em></p>`);
  return { title: `${row.winner} wins ${/^the\s/i.test(name) ? name : `the ${name}`}`, html: parts.join('\n') };
}

/** Everything for one calendar entry: what the builder shows, and the draft. */
export async function featureResult(strapi: Core.Strapi, documentId: string) {
  const row: any = documentId ? await strapi.db.query(FEATURE_RACE).findOne({ where: { documentId } }) : null;
  if (!row) throw Object.assign(new Error('That race is not on the calendar.'), { status: 404 });
  if (!row.winner) throw Object.assign(new Error(`No result yet for the ${plainName(row.race)}.`), { status: 404 });
  const raw = row.raceId ? await api(`/races/${row.raceId}`).catch(() => null) : null;
  const race = raw ? normRace(raw) : null;
  const w = (raw?.entries || []).find((e: any) => Number(e.placing) === 1 && !e.scratched);
  const built = reportFrom(row, race, { sire: w?.sire, dam: w?.dam });
  return {
    documentId: row.documentId as string,
    ...built,
    summary: { race: null, name: plainName(row.race), date: row.date, venue: row.track, winner: row.winner, second: row.second, third: row.third, driver: row.driver, trainer: row.trainer, mileRate: row.mileRate, storyId: row.storyId || null },
    available: ['Winner, placegetters, driver and trainer', ...(row.mileRate ? ['Mile rate'] : []), ...(race ? ['The full finishing order', ...(race.dividends ? ['Dividends'] : [])] : [])],
    missing: [...(race ? [] : ['The full finishing order: the racing data has no match for this race, or is not answering']), 'How the race was run, and quotes: for you to add'],
  };
}

/** Feature races run in the last 60 days, newest first. */
export async function recentFeatures(strapi: Core.Strapi) {
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  return strapi.db.query(FEATURE_RACE).findMany({
    select: ['documentId', 'race', 'raceClass', 'date', 'track', 'grade', 'winner', 'storyId', 'storyUrl'],
    where: { winner: { $notNull: true, $ne: '' }, date: { $gte: since } }, orderBy: [{ date: 'desc' }, { race: 'asc' }], limit: 200,
  });
}

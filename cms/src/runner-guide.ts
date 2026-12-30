import { api, normRace, type Entry, type Race } from './race-analysis';
import { careerText, formFor, raceHistoryText, tidyName, writeRunner, type HorseRecord, type Run } from './runner-writer';

// Runner guides: "the case for and against every runner" cards in a story
// (article.runnerGuide → story.runner-guide → story.runner-card). The site
// draws them under the story text (web/src/components/article/RunnerGuide.tsx).
//
// On every save of a story with a runner guide:
//   - A pasted TAB race link (or venue + race date + race number) finds the
//     race in the racing API; a new link brings in the whole field.
//   - "Add every runner" adds a card for each runner not already there.
//   - Each card (matched by saddlecloth number, or else horse name) gets its
//     empty facts filled: number, barrier, driver, trainer, TAB fixed odds,
//     silks. Anything the editor typed is kept; clear a field to refill it.
//   - Each card also gets its career figures, last five starts (form figures
//     and one line per start) and its record in this race, from the horse's
//     TAB and RISE runs. Used when TAB has no form yet (RISE fields come first).
//   - "Write from the racing data" (the `draftWithClaude` switch, kept under
//     its old name) writes For / Against / Comment for cards that have none,
//     by rules in runner-writer.ts: no AI, done on the same save. Turns itself
//     off. The story stays a draft until an editor publishes.

type Card = Record<string, any> & {
  horse?: string | null;
  saddlecloth?: number | null;
  barrier?: string | null;
  odds?: string | null;
  driver?: string | null;
  trainer?: string | null;
  silk?: string | null;
  colours?: string | null;
  forCase?: string | null;
  againstCase?: string | null;
  comment?: string | null;
  formFigures?: string | null;
  lastFive?: string | null;
};
type Guide = Record<string, any> & {
  tabLink?: string | null;
  venue?: string | null;
  raceDate?: string | null;
  raceNumber?: number | null;
  addWholeField?: boolean;
  draftWithClaude?: boolean;
  cards?: Card[];
  raceId?: number | null;
  status?: string | null;
  emergencies?: string | null;
  race?: Record<string, unknown> | null;
};

// A horse's record (colour, sex, career figures and every run on file, from
// TAB and RISE), from the racing API. Cached for ten minutes: runs fill in as
// results come through.
type HorseInfo = HorseRecord & { colour: string | null; sire: string | null; dam: string | null; bestMile: string | null };
const horseCache = new Map<number, { at: number; v: HorseInfo }>();
export async function horseInfo(id: number | null | undefined) {
  if (!id) return null;
  const hit = horseCache.get(id);
  if (hit && Date.now() - hit.at < 600_000) return hit.v;
  try {
    const h = await api(`/horses/${id}`);
    const v = {
      colour: h.colour ? String(h.colour).toUpperCase() : null,
      sex: h.sex ? String(h.sex).toLowerCase() : null,
      record: h.record || null,
      sire: tidyName(h.sire),
      dam: tidyName(h.dam),
      bestMile: h.best_mile_rate ? String(h.best_mile_rate) : null,
      runs: (Array.isArray(h.runs) ? h.runs : []) as Run[],
    };
    horseCache.set(id, { at: Date.now(), v });
    return v;
  } catch {
    return null;
  }
}
// TAB colour codes to the coats the race map draws.
export function coatFromTab(code: string | null | undefined) {
  const c = String(code || '').toUpperCase().replace(/\s/g, '');
  if (!c) return null;
  if (c.startsWith('CH')) return 'chestnut';
  if (c.startsWith('GR') || c.startsWith('RO') || c === 'W') return 'grey';
  if (c.startsWith('BL')) return 'black';
  if (c === 'BR' || c.startsWith('BR')) return 'brown';
  if (c.includes('BR') || c.includes('/')) return 'baybrown';
  if (c.startsWith('B')) return 'bay';
  return null;
}

export const blank = (v: unknown) => v == null || String(v).trim() === '';
export const norm = (s: string | null | undefined) => String(s || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '');

// The race, from venue + date (+ race number). Without a date: the next
// meeting at that venue, else the latest one.
export async function findRace(g: Guide): Promise<{ race: Race; venue: string; date: string; timezone: string | null } | string> {
  if (blank(g.venue) || !g.raceNumber) return 'Add the venue and race number to fill the cards from the racing data.';
  const all: any[] = await api('/meetings?when=all&limit=300');
  const want = norm(g.venue);
  const atVenue = all.filter((m) => norm(m.venue) === want || norm(m.venue).startsWith(want) || want.startsWith(norm(m.venue)));
  if (!atVenue.length) return `No meeting at "${g.venue}" in the racing data (Australia and New Zealand only).`;
  let meeting: any;
  if (g.raceDate) {
    meeting = atVenue.find((m) => String(m.meeting_date).slice(0, 10) === String(g.raceDate).slice(0, 10));
    if (!meeting) return `No ${atVenue[0].venue} meeting on ${g.raceDate} in the racing data yet. Fields usually appear once the barrier draw is done.`;
  } else {
    const today = new Date().toISOString().slice(0, 10);
    const sorted = [...atVenue].sort((a, b) => String(a.meeting_date).localeCompare(String(b.meeting_date)));
    meeting = sorted.find((m) => String(m.meeting_date) >= today) || sorted[sorted.length - 1];
  }
  const detail = await api(`/meetings/${meeting.id}`);
  const r = (detail.races || []).find((x: any) => Number(x.race_number) === Number(g.raceNumber));
  if (!r) return `${meeting.venue} on ${meeting.meeting_date} has no race ${g.raceNumber}.`;
  return { race: normRace(await api(`/races/${r.id}`)), venue: meeting.venue, date: String(meeting.meeting_date).slice(0, 10), timezone: meeting.timezone || null };
}

export const money = (n: number | null) => (n ? `$${n >= 10 ? n.toFixed(n % 1 ? 1 : 0) : n.toFixed(2)}` : null);

export function match(card: Card, entries: Entry[]) {
  if (card.saddlecloth) {
    const byNo = entries.find((e) => e.no === Number(card.saddlecloth));
    if (byNo && (blank(card.horse) || norm(byNo.horse) === norm(card.horse))) return byNo;
  }
  if (!blank(card.horse)) return entries.find((e) => norm(e.horse) === norm(card.horse)) || null;
  return null;
}

export function fillCard(card: Card, e: Entry) {
  const set = (k: keyof Card, v: unknown) => {
    if (blank(card[k]) && !blank(v)) (card as any)[k] = v;
  };
  set('horse', e.horse);
  set('saddlecloth', e.no);
  set('barrier', e.handicap ? `${e.barrier || ''} (${e.handicap}m)`.trim() : e.barrier);
  set('driver', e.driver);
  set('trainer', e.trainer);
  set('odds', money(e.win));
  // Silks always follow the racing data (TAB changes them on a driver change).
  if (e.silk) card.silk = e.silk;
  if (e.colours) card.colours = e.colours;
}

// A pasted TAB race link, e.g.
//   https://www.tab.com.au/racing/2026-11-21/MENANGLE/MEN/H/R/7
//   https://www.tab.co.nz/racing/2026-11-20/addington/race/7
// gives the date and race number; the venue is whichever of that day's
// meetings is named in the link.
export async function fromTabLink(link: string): Promise<{ venue: string; date: string; race: number } | string> {
  const url = link.trim();
  const date = url.match(/(20\d\d-\d\d-\d\d)/)?.[1];
  const race =
    url.match(/\/R\/(\d{1,2})(?:\/|$|\?|#)/i)?.[1] ||
    url.match(/(?:race|races)[\/-](\d{1,2})(?:\/|$|\?|#|-)/i)?.[1] ||
    url.match(/\/R(\d{1,2})(?:\/|$|\?|#)/i)?.[1];
  if (!race) return 'That TAB link has no race number in it. Open the race itself on TAB (the page for one race) and copy that link.';
  const all: any[] = await api('/meetings?when=all&limit=300');
  const plain = norm(decodeURIComponent(url));
  // No date in the link: the next meeting (today or later) it names.
  const today = new Date().toISOString().slice(0, 10);
  const sameDay = date
    ? all.filter((m) => String(m.meeting_date).slice(0, 10) === date)
    : all.filter((m) => String(m.meeting_date).slice(0, 10) >= today).sort((a, b) => String(a.meeting_date).localeCompare(String(b.meeting_date)));
  const meeting = sameDay
    .filter((m) => norm(m.venue) && plain.includes(norm(m.venue)))
    .sort((a, b) => norm(b.venue).length - norm(a.venue).length || String(a.meeting_date).localeCompare(String(b.meeting_date)))[0];
  if (!meeting) {
    return sameDay.length
      ? `None of the ${date || 'upcoming'} meetings in the racing data (${[...new Set(sameDay.map((m) => m.venue))].join(', ')}) is named in that TAB link.`
      : `The racing data has no meetings${date ? ` on ${date}` : ' coming up'} yet. Fields usually appear once the barrier draw is done.`;
  }
  return { venue: meeting.venue, date: String(meeting.meeting_date).slice(0, 10), race: Number(race) };
}

const emptyCard = (c: Card) =>
  blank(c.horse) && !c.saddlecloth && blank(c.forCase) && blank(c.againstCase) && blank(c.comment) && blank(c.ageSex) && blank(c.slotHolder);

// Fills the guide in place. Never throws: problems go in guide.status.
export async function fillRunnerGuide(guide: Guide | null | undefined) {
  if (!guide || typeof guide !== 'object') return;
  guide.cards = Array.isArray(guide.cards) ? guide.cards : [];
  try {
    if (!blank(guide.tabLink)) {
      const t = await fromTabLink(String(guide.tabLink));
      if (typeof t === 'string') {
        guide.status = t;
        return;
      }
      const changed = norm(guide.venue) !== norm(t.venue) || String(guide.raceDate || '').slice(0, 10) !== t.date || Number(guide.raceNumber) !== t.race;
      guide.venue = t.venue;
      guide.raceDate = t.date;
      guide.raceNumber = t.race;
      // A new link with no runners typed yet brings in the whole field.
      if (changed && !guide.cards.some((c) => !blank(c.horse) || c.saddlecloth)) guide.addWholeField = true;
    }
    if (guide.addWholeField) guide.cards = guide.cards.filter((c) => !emptyCard(c));
    const found = await findRace(guide);
    if (typeof found === 'string') {
      guide.status = found;
      guide.raceId = null;
      return;
    }
    const { race } = found;
    guide.raceId = race.id;
    const running = race.entries.filter((e) => !e.scratched && !e.emergency);
    // The race's details, for the header strip on the site.
    guide.race = {
      venue: found.venue,
      date: found.date,
      timezone: found.timezone,
      no: race.no,
      name: race.name,
      distance: race.distance,
      stakes: race.stakes,
      startTime: race.startTime,
      start: race.start,
      runners: running.length,
    };
    const emg = race.entries.filter((e) => e.emergency && !e.scratched);
    if (blank(guide.emergencies) && emg.length) {
      guide.emergencies = emg.map((e) => `${e.horse} (No. ${e.no}${e.driver ? `, ${e.driver}` : ''})`).join(', ') + '.';
    }
    if (guide.addWholeField) {
      for (const e of race.entries) {
        if (e.scratched || e.emergency) continue;
        if (!guide.cards.some((c) => match(c, [e]))) guide.cards.push({ horse: e.horse, saddlecloth: e.no });
      }
      guide.cards.sort((a, b) => (Number(a.saddlecloth) || 99) - (Number(b.saddlecloth) || 99));
      guide.addWholeField = false;
    }
    let filled = 0;
    let written = 0;
    const missing: string[] = [];
    const thin: string[] = [];
    const write = !!guide.draftWithClaude;
    const commentOnly = !!guide.commentOnly; // Runner analysis: the HL comment, no For / Against
    const raceFacts = { ...race, venue: found.venue, date: found.date };
    for (const card of guide.cards) {
      const e = match(card, race.entries);
      if (e) {
        fillCard(card, e);
        const h = await horseInfo(e.horseId);
        const form = h ? formFor(h, found.date) : null;
        if (h && blank(card.ageSex) && h.sex) card.ageSex = h.sex;
        // A short or stale history on file usually means it has not synced
        // yet (historyLooksComplete): the form fields stay empty rather than
        // show a stale last start.
        if (h && form && form.complete) {
          if (blank(card.lastStart) && form.lastStart) card.lastStart = form.lastStart;
          if (blank(card.formFigures) && form.figures) card.formFigures = form.figures;
          if (blank(card.lastFive) && form.lines) card.lastFive = form.lines;
          if (blank(card.career)) card.career = careerText(h);
          if (blank(card.raceHistory)) card.raceHistory = raceHistoryText(h.runs, { majorRace: race.majorRace, name: race.name, date: found.date });
        } else thin.push(e.horse);
        if (write && (commentOnly ? blank(card.comment) : blank(card.forCase) || blank(card.againstCase) || blank(card.comment))) {
          const w = writeRunner(e, h, raceFacts, race.entries);
          if (w) {
            if (!commentOnly && blank(card.forCase)) card.forCase = w.forCase;
            if (!commentOnly && blank(card.againstCase)) card.againstCase = w.againstCase;
            if (blank(card.comment)) card.comment = w.comment;
            written++;
          }
        }
        filled++;
      } else if (!blank(card.horse)) missing.push(String(card.horse));
    }
    if (write) guide.draftWithClaude = false;
    guide.status =
      `${found.venue} race ${race.no}, ${found.date}: ${race.name}. ${filled} of ${guide.cards.length} card(s) matched to the field` +
      (missing.length ? `; not in the field: ${missing.join(', ')}` : '') +
      `. Checked ${new Date().toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland', dateStyle: 'medium', timeStyle: 'short' })} NZ time.` +
      (write ? ` Wrote ${commentOnly ? 'the comment' : 'For / Against / Comment'} for ${written} runner(s) from the racing data; check them before publishing.` : '') +
      (thin.length ? ` Too little form on file to fill or write (type these yourself): ${thin.join(', ')}.` : '');
  } catch (err) {
    guide.status = `Could not reach the racing data: ${(err as Error).message}`;
  }
}

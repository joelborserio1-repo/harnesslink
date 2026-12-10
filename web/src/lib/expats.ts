import "server-only";

// Expats: Australian- and New Zealand-bred horses racing in the United States
// and Canada, from the Alytica admin API's read-only overseas feed:
//   GET {HARNESSLINK_API_URL}/v1/integrations/overseas-runners
//       ?limit=100&offset=…  (max 100 a page; also meeting_date, country=US|CA, origin=AU|NZ, q)
// It covers TAB-listed US and Canadian races (not Europe, not every North
// American meeting). Origin flags and identity matches are candidates still to
// be verified, so the page labels them that way.
// Auth: a bearer service key with the racing:read scope, EXPATS_API_KEY (falls
// back to HARNESSLINK_API_KEY). Until the feed answers, the page shows the
// sample below, clearly marked and kept out of search.

export type Bred = "AU" | "NZ";

export type ExpatRun = {
  horse: string;
  bred: Bred;
  verified: boolean; // origin and identity confirmed (else a candidate match)
  sire: string | null;
  dam: string | null;
  horse_id: number | null; // our racing id when the horse raced at home
  home_trainer: string | null; // last trainer in Australia or New Zealand
  country: string; // USA, CAN
  track: string;
  date: string; // YYYY-MM-DD, track local
  post_time: string | null; // "7:15 pm", track local
  race_number: number;
  race_name: string | null;
  purse: number | null;
  currency: string; // USD, CAD, SEK, EUR
  gait: "pace" | "trot";
  post: number | null; // barrier
  driver: string | null;
  trainer: string | null;
  odds: string | null; // morning line, e.g. "5-2"
  result: { position: number; time: string | null; earnings: number | null } | null;
  start_time?: string | null; // UTC ISO, from the feed
  race_status?: string | null;
  betting_status?: string | null; // e.g. scratched
};

export type ExpatsFeed = { updated: string; runs: ExpatRun[]; sample: boolean };

const BASE = (process.env.HARNESSLINK_API_URL || "https://admin.harnesslink.com/api").replace(/\/$/, "");

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const num = (v: unknown) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const pick = (o: Raw | undefined, ...keys: string[]) => {
  for (const k of keys) {
    const v = k.split(".").reduce<unknown>((x, p) => (x && typeof x === "object" ? (x as Raw)[p] : undefined), o);
    if (v != null && v !== "") return v;
  }
  return null;
};

// One runner row from the feed. Field names as the route returns them
// (checked against the live route 10 Dec 2026): race_key, country (US|CA),
// track, race_number, race_name, start_time (UTC ISO), race_status,
// runner_key, runner_number, horse_name (with an " A"/" N" suffix),
// origin_candidate (AU|NZ), match_status, identity_match {verified},
// driver_name, trainer_name, barrier, win_odds + odds_source,
// finish_position, last5, tab_form {sire, dam, …}, silk_url.
const FINAL = /paying|final|result|closed|interim/i;
function fromFeed(o: Raw): (ExpatRun & { key: string }) | null {
  const origin = String(pick(o, "origin_candidate") ?? "").toUpperCase();
  const bred: Bred | null = origin === "NZ" ? "NZ" : origin === "AU" ? "AU" : null;
  const horse = str(pick(o, "horse_name"))?.replace(/\s+(A|N|AUS|NZ)$/i, "");
  const start = str(pick(o, "start_time"));
  if (!bred || !horse || !start) return null;
  const ca = String(pick(o, "country") ?? "US").toUpperCase().startsWith("CA");
  const when = new Date(start);
  // The feed dates races by Sydney day (source_date); times are shown in Sydney time too.
  const date = str(pick(o, "source_date"))?.slice(0, 10) ?? when.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
  const pos = num(pick(o, "finish_position"));
  const settled = FINAL.test(String(pick(o, "race_status") ?? ""));
  const barrier = num(pick(o, "barrier"));
  const odds = num(pick(o, "win_odds"));
  const title = (v: string | null) => v && v.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, p: string, c: string) => p + c.toUpperCase()).replace(/\(([a-z]{2,3})\)/g, (_, c: string) => `(${c.toUpperCase()})`);
  return {
    key: String(pick(o, "runner_key") ?? `${pick(o, "race_key")}-${horse}`),
    horse,
    bred,
    verified: pick(o, "origin_verified") === true || Boolean(pick(o, "identity_match.verified")) || pick(o, "match_status") === "verified",
    sire: title(str(pick(o, "tab_form.sire"))),
    dam: title(str(pick(o, "tab_form.dam"))),
    horse_id: null,
    home_trainer: null,
    country: ca ? "CAN" : "USA",
    track: title(str(pick(o, "track"))) ?? "–",
    date,
    post_time: when.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" }).toLowerCase(),
    start_time: start,
    race_status: str(pick(o, "race_status")),
    betting_status: str(pick(o, "betting_status")),
    race_number: num(pick(o, "race_number")) ?? 0,
    race_name: title(str(pick(o, "race_name"))),
    purse: null,
    currency: ca ? "CAD" : "USD",
    gait: /trot/i.test(String(pick(o, "race_name") ?? "")) ? "trot" : "pace",
    post: barrier && barrier > 0 ? barrier : num(pick(o, "runner_number")),
    driver: title(str(pick(o, "driver_name"))),
    trainer: title(str(pick(o, "trainer_name"))),
    odds: odds && odds > 0 ? `$${odds.toFixed(2)}` : null,
    result: settled && pos && pos > 0 ? { position: pos, time: null, earnings: null } : null,
  };
}

// Still to run in the next week (Sydney days), not scratched or abandoned.
export function isUpcoming(x: ExpatRun, now = Date.now()): boolean {
  const today = sydneyDay(0, now), end = sydneyDay(7, now);
  if (x.result || x.date < today || x.date > end) return false;
  if (x.start_time && new Date(x.start_time).getTime() <= now) return false;
  return !/scratch|reserve|abandon|cancel/i.test(`${x.race_status ?? ""} ${x.betting_status ?? ""}`);
}

// On the card this week: today (Sydney) and the next seven days, already run
// or not, minus scratchings. Today's runners stay up all day with their
// placing once the race is in.
export function isThisWeek(x: ExpatRun, now = Date.now()): boolean {
  if (x.date < sydneyDay(0, now) || x.date > sydneyDay(7, now)) return false;
  return !/scratch|reserve|abandon|cancel/i.test(`${x.race_status ?? ""} ${x.betting_status ?? ""}`);
}

// A result from the last seven days.
export function isRecent(x: ExpatRun, now = Date.now()): boolean {
  return Boolean(x.result) && x.date >= sydneyDay(-7, now) && x.date <= sydneyDay(0, now);
}

// Sydney calendar dates, offset by days.
const sydneyDay = (by: number, now = Date.now()) => new Date(now + by * 86400000).toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });

async function page(key: string, date: string, offset: number): Promise<{ rows: Raw[]; more: boolean } | null> {
  const res = await fetch(`${BASE}/v1/integrations/overseas-runners?limit=100&offset=${offset}&meeting_date=${date}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
    next: { revalidate: 1800 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const d = (await res.json()) as Raw;
  return { rows: (d.rows as Raw[]) ?? [], more: Boolean(d.has_more) };
}

export async function getExpats(): Promise<ExpatsFeed> {
  const key = process.env.EXPATS_API_KEY || process.env.HARNESSLINK_API_KEY;
  if (key) {
    try {
      // The last week of results and the next few days of entries, one
      // meeting date (Sydney) at a time.
      const dates = Array.from({ length: 10 }, (_, i) => sydneyDay(i - 7));
      const pages = await Promise.all(
        dates.map(async (date) => {
          const rows: Raw[] = [];
          for (let offset = 0; offset < 500; offset += 100) {
            const p = await page(key, date, offset);
            if (!p) return offset === 0 ? null : rows;
            rows.push(...p.rows);
            if (!p.more) break;
          }
          return rows;
        }),
      );
      if (pages.some((p) => p !== null)) {
        const seen = new Map<string, ExpatRun>();
        let updated = "";
        for (const o of pages.flat()) {
          const fetched = o && str(o.fetched_at);
          if (fetched && fetched > updated) updated = fetched;
          const r = o && fromFeed(o);
          if (r && !seen.has(r.key)) {
            const { key: k, ...run } = r;
            seen.set(k, run);
          }
        }
        return { updated: updated || new Date().toISOString(), runs: [...seen.values()], sample: false };
      }
    } catch {
      // fall through to the sample
    }
  }
  return { updated: "2026-12-10T06:00:00Z", runs: SAMPLE, sample: true };
}

// Sample only: invented horses (real sires), to show the page's shape.
const r = (o: Partial<ExpatRun> & Pick<ExpatRun, "horse" | "bred" | "sire" | "country" | "track" | "date" | "race_number">): ExpatRun => ({
  verified: false, dam: null, horse_id: null, home_trainer: null, post_time: null, race_name: null, purse: null, currency: "USD",
  gait: "pace", post: null, driver: null, trainer: null, odds: null, result: null, ...o,
});
const SAMPLE: ExpatRun[] = [
  r({ horse: "Sample Southern Star", bred: "NZ", sire: "Bettor's Delight", dam: "Sample Mare", home_trainer: "Sample Stable (Canterbury)", country: "USA", track: "Meadowlands", date: "2026-12-11", post_time: "7:40 pm", race_number: 6, race_name: "Open Handicap Pace", purse: 30000, post: 3, driver: "Sample Driver", trainer: "Sample Trainer", odds: "5-2" }),
  r({ horse: "Sample Harbour Light", bred: "AU", sire: "Captaintreacherous", home_trainer: "Sample Stable (Menangle)", country: "USA", track: "Yonkers", date: "2026-12-11", post_time: "8:12 pm", race_number: 8, race_name: "Preferred Handicap", purse: 44000, post: 5, driver: "Sample Driver", trainer: "Sample Trainer", odds: "3-1" }),
  r({ horse: "Sample Kiwi Express", bred: "NZ", sire: "Art Major", country: "USA", track: "Dover Downs", date: "2026-12-12", post_time: "4:55 pm", race_number: 4, race_name: "Conditioned Pace", purse: 18500, post: 1, driver: "Sample Driver", trainer: "Sample Trainer", odds: "9-5" }),
  r({ horse: "Sample Gum Tree", bred: "AU", sire: "Somebeachsomewhere", country: "CAN", track: "Woodbine Mohawk", date: "2026-12-12", post_time: "7:30 pm", race_number: 9, race_name: "Preferred Pace", purse: 34000, currency: "CAD", post: 6, driver: "Sample Driver", trainer: "Sample Trainer", odds: "8-1" }),
  r({ horse: "Sample Outback Jack", bred: "AU", sire: "Bettor's Delight", country: "USA", track: "Meadowlands", date: "2026-12-05", race_number: 10, race_name: "Open Handicap Pace", purse: 30000, driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 1, time: "1:49.4", earnings: 15000 } }),
  r({ horse: "Sample Tasman Flyer", bred: "NZ", sire: "Art Major", country: "USA", track: "Yonkers", date: "2026-12-07", race_number: 7, race_name: "Conditioned Pace", purse: 26000, driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 1, time: "1:52.1", earnings: 13000 } }),
  r({ horse: "Sample Waikato Wind", bred: "NZ", sire: "Bettor's Delight", country: "USA", track: "Pocono", date: "2026-12-06", race_number: 3, race_name: "Claiming Pace", purse: 15000, driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 2, time: "1:51.0", earnings: 3750 } }),
  r({ horse: "Sample Coral Coast", bred: "AU", sire: "Captaintreacherous", country: "CAN", track: "Woodbine Mohawk", date: "2026-12-08", race_number: 6, race_name: "Conditioned Pace", purse: 22000, currency: "CAD", driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 3, time: "1:52.3", earnings: 2640 } }),
];

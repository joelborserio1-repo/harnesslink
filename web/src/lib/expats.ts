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

// One runner from the feed, read defensively: the exact field names are
// confirmed when the key is issued, so each value tries the likely names.
function fromFeed(o: Raw): ExpatRun | null {
  const origin = String(pick(o, "origin", "origin_flag", "bred", "suffix", "horse.origin") ?? "").toUpperCase();
  const bred: Bred | null = origin.startsWith("NZ") || origin === "N" ? "NZ" : origin.startsWith("AU") || origin === "A" ? "AU" : null;
  const horse = str(pick(o, "horse_name", "horse.name", "name"));
  const date = str(pick(o, "meeting_date", "race.meeting_date", "date"));
  if (!bred || !horse || !date) return null;
  const country = String(pick(o, "country", "race.country", "meeting.country") ?? "US").toUpperCase();
  const pos = num(pick(o, "result.position", "position", "finish_position", "placing"));
  const start = str(pick(o, "start_time", "race.start_time", "post_time"));
  const tz = str(pick(o, "timezone", "race.timezone", "meeting.timezone")) ?? (country.startsWith("CA") ? "America/Toronto" : "America/New_York");
  return {
    horse,
    bred,
    verified: Boolean(pick(o, "verified", "match_verified", "identity_verified")),
    sire: str(pick(o, "sire", "sire_name", "horse.sire")),
    dam: str(pick(o, "dam", "dam_name", "horse.dam")),
    horse_id: num(pick(o, "national_horse_id", "matched_horse_id", "horse_id")),
    home_trainer: str(pick(o, "home_trainer", "national.trainer", "last_home_trainer")),
    country: country.startsWith("CA") ? "CAN" : "USA",
    track: str(pick(o, "venue", "track", "race.venue", "meeting.venue")) ?? "–",
    date: date.slice(0, 10),
    post_time: start && start.includes("T") ? new Date(start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).toLowerCase() : start,
    race_number: num(pick(o, "race_number", "race.race_number", "race.number")) ?? 0,
    race_name: str(pick(o, "race_name", "race.name")),
    purse: num(pick(o, "purse", "stakes", "race.purse", "race.stakes_total")),
    currency: country.startsWith("CA") ? "CAD" : "USD",
    gait: /trot/i.test(String(pick(o, "gait", "race.gait") ?? "")) ? "trot" : "pace",
    post: num(pick(o, "barrier", "post", "post_position", "saddlecloth")),
    driver: str(pick(o, "driver", "driver_name")),
    trainer: str(pick(o, "trainer", "trainer_name")),
    odds: str(pick(o, "morning_line", "odds", "win_price")),
    result: pos ? { position: pos, time: str(pick(o, "result.time", "horse_time", "time")), earnings: num(pick(o, "result.earnings", "stakes_won", "earnings")) } : null,
  };
}

export async function getExpats(): Promise<ExpatsFeed> {
  const key = process.env.EXPATS_API_KEY || process.env.HARNESSLINK_API_KEY;
  if (key) {
    try {
      const runs: ExpatRun[] = [];
      for (let offset = 0; offset < 500; offset += 100) {
        const res = await fetch(`${BASE}/v1/integrations/overseas-runners?limit=100&offset=${offset}`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
          next: { revalidate: 1800 },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) break;
        const d = (await res.json()) as Raw | Raw[];
        const list = (Array.isArray(d) ? d : (pick(d, "items", "results", "data", "runners") as Raw[] | null)) ?? [];
        for (const o of list) { const r = fromFeed(o); if (r) runs.push(r); }
        if (list.length < 100) break;
      }
      if (runs.length) return { updated: new Date().toISOString(), runs, sample: false };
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

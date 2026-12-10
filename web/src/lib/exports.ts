import "server-only";

// Southern Exports: Australian- and New Zealand-bred horses racing overseas
// (mostly North America, some Europe). Filled once a day from the overseas
// racing feed (Alytica or the HarnessLink admin API) into one JSON document:
// set EXPORTS_FEED_URL to it. Until a feed is set, the page shows the sample
// below, clearly marked as sample data and kept out of search.

export type Bred = "AU" | "NZ";

export type ExportRun = {
  horse: string;
  bred: Bred;
  sire: string | null;
  dam: string | null;
  horse_id: number | null; // our racing id when the horse raced at home
  home_trainer: string | null; // last trainer in Australia or New Zealand
  country: string; // USA, CAN, SWE, FRA …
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

export type ExportsFeed = { updated: string; runs: ExportRun[]; sample: boolean };

export async function getExports(): Promise<ExportsFeed> {
  const url = process.env.EXPORTS_FEED_URL;
  if (url) {
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (process.env.HARNESSLINK_API_KEY && url.includes("harnesslink.com")) headers.Authorization = `Bearer ${process.env.HARNESSLINK_API_KEY}`;
      const res = await fetch(url, { headers, next: { revalidate: 1800 }, signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const d = (await res.json()) as { updated?: string; runs?: ExportRun[] };
        if (Array.isArray(d.runs)) return { updated: d.updated ?? new Date().toISOString(), runs: d.runs, sample: false };
      }
    } catch {
      // fall through to the sample
    }
  }
  return { updated: "2026-12-10T06:00:00Z", runs: SAMPLE, sample: true };
}

// Sample only: invented horses (real sires), to show the page's shape.
const r = (o: Partial<ExportRun> & Pick<ExportRun, "horse" | "bred" | "sire" | "country" | "track" | "date" | "race_number">): ExportRun => ({
  dam: null, horse_id: null, home_trainer: null, post_time: null, race_name: null, purse: null, currency: "USD",
  gait: "pace", post: null, driver: null, trainer: null, odds: null, result: null, ...o,
});
const SAMPLE: ExportRun[] = [
  r({ horse: "Sample Southern Star", bred: "NZ", sire: "Bettor's Delight", dam: "Sample Mare", home_trainer: "Sample Stable (Canterbury)", country: "USA", track: "Meadowlands", date: "2026-12-11", post_time: "7:40 pm", race_number: 6, race_name: "Open Handicap Pace", purse: 30000, post: 3, driver: "Sample Driver", trainer: "Sample Trainer", odds: "5-2" }),
  r({ horse: "Sample Harbour Light", bred: "AU", sire: "Captaintreacherous", home_trainer: "Sample Stable (Menangle)", country: "USA", track: "Yonkers", date: "2026-12-11", post_time: "8:12 pm", race_number: 8, race_name: "Preferred Handicap", purse: 44000, post: 5, driver: "Sample Driver", trainer: "Sample Trainer", odds: "3-1" }),
  r({ horse: "Sample Kiwi Express", bred: "NZ", sire: "Art Major", country: "USA", track: "Dover Downs", date: "2026-12-12", post_time: "4:55 pm", race_number: 4, race_name: "Conditioned Pace", purse: 18500, post: 1, driver: "Sample Driver", trainer: "Sample Trainer", odds: "9-5" }),
  r({ horse: "Sample Gum Tree", bred: "AU", sire: "Somebeachsomewhere", country: "CAN", track: "Woodbine Mohawk", date: "2026-12-12", post_time: "7:30 pm", race_number: 9, race_name: "Preferred Pace", purse: 34000, currency: "CAD", post: 6, driver: "Sample Driver", trainer: "Sample Trainer", odds: "8-1" }),
  r({ horse: "Sample Fiordland", bred: "NZ", sire: "Muscle Hill", gait: "trot", country: "SWE", track: "Solvalla", date: "2026-12-13", post_time: "8:20 pm", race_number: 5, race_name: "Silverdivisionen", purse: 200000, currency: "SEK", post: 2, driver: "Sample Driver", trainer: "Sample Trainer" }),
  r({ horse: "Sample Outback Jack", bred: "AU", sire: "Bettor's Delight", country: "USA", track: "Meadowlands", date: "2026-12-05", race_number: 10, race_name: "Open Handicap Pace", purse: 30000, driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 1, time: "1:49.4", earnings: 15000 } }),
  r({ horse: "Sample Tasman Flyer", bred: "NZ", sire: "Art Major", country: "USA", track: "Yonkers", date: "2026-12-07", race_number: 7, race_name: "Conditioned Pace", purse: 26000, driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 1, time: "1:52.1", earnings: 13000 } }),
  r({ horse: "Sample Waikato Wind", bred: "NZ", sire: "Bettor's Delight", country: "USA", track: "Pocono", date: "2026-12-06", race_number: 3, race_name: "Claiming Pace", purse: 15000, driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 2, time: "1:51.0", earnings: 3750 } }),
  r({ horse: "Sample Coral Coast", bred: "AU", sire: "Captaintreacherous", country: "CAN", track: "Woodbine Mohawk", date: "2026-12-08", race_number: 6, race_name: "Conditioned Pace", purse: 22000, currency: "CAD", driver: "Sample Driver", trainer: "Sample Trainer", result: { position: 3, time: "1:52.3", earnings: 2640 } }),
];

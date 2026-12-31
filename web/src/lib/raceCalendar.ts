// Feature race calendar data + filtering. Replaces the WordPress
// "Harnesslink Feature Race Calendar" plugin (shortcode
// [harnesslink_race_calendar country="AU|NZ|ALL|US|CA|INTL"]).
//
// The rows are Harnesslink's own published calendar data, carried over as
// JSON. Filtering runs on the server from the URL's query string, so every
// filtered view is a plain, shareable, crawlable page and the browser ships
// no calendar JavaScript.
//
// The Australian races live in the newsroom ("Race calendar", cms/src/race-calendar),
// where dates can be changed and results fill themselves in. australia.json is
// the copy used when the newsroom doesn't answer; the newsroom started from the same file.
import australia from "@/data/race-calendar/australia.json";
import newZealand from "@/data/race-calendar/new-zealand.json";
import northAmerica from "@/data/race-calendar/north-america.json";

export type CountryCode = "AU" | "NZ" | "US" | "CA";
export type Scope = CountryCode | "INTL";

export type Race = {
  date: string; // ISO yyyy-mm-dd, or "" when the date is to be confirmed
  race: string;
  track: string;
  region: string; // state / province code, or "NZ"
  regionName: string;
  country: CountryCode;
  klass: string;
  age: string;
  sex: string;
  gait: string;
  grade: string;
  stakes: number | null;
  stakeNote: string;
  distance: string;
  rescheduled: boolean;
  summary: string; // the newsroom's line about the race
  raceId: number | null; // the race page, once the field is known
  result: Result | null;
  last: { year: string; winner: string } | null; // last year's winner, for a race still to run
};
export type Placed = { horse: string; trainer: string; driver: string; ageSex: string; breeding: string; odds: string }; // ageSex: "4m"; breeding: "Sire x Dam"
export type Result = { winner: string; placed: Placed[]; mileRate: string; margins: string; storyUrl: string };

type Raw = Record<string, unknown>;
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

const cross = (v: unknown) => str(v).replace(/ & /g, " x "); // the newsroom keeps "Sire & Dam"

function normalise(raw: Raw, fallback: CountryCode): Race {
  const country = (str(raw.country) as CountryCode) || fallback;
  const state = str(raw.state);
  return {
    date: str(raw.date),
    race: str(raw.race),
    track: str(raw.track),
    region: country === "NZ" ? "NZ" : state,
    regionName: str(raw.regionName) || state,
    country,
    klass: str(raw.class),
    age: str(raw.age),
    sex: str(raw.sex),
    gait: str(raw.gait),
    grade: str(raw.grade) || str(raw.status),
    stakes: typeof raw.stakes === "number" && raw.stakes > 0 ? raw.stakes : null,
    stakeNote: str(raw.stakeNote),
    distance: str(raw.distance),
    rescheduled: raw.rescheduled === true,
    summary: str(raw.summary),
    raceId: typeof raw.raceId === "number" ? raw.raceId : null,
    result: raw.winner
      ? {
          winner: str(raw.winner),
          placed: [
            { horse: str(raw.winner), trainer: str(raw.trainer), driver: str(raw.driver), ageSex: str(raw.ageSex), breeding: cross(raw.breeding), odds: str(raw.odds) },
            { horse: str(raw.second), trainer: str(raw.secondTrainer), driver: str(raw.secondDriver), ageSex: str(raw.secondAgeSex), breeding: cross(raw.secondBreeding), odds: str(raw.secondOdds) },
            { horse: str(raw.third), trainer: str(raw.thirdTrainer), driver: str(raw.thirdDriver), ageSex: str(raw.thirdAgeSex), breeding: cross(raw.thirdBreeding), odds: str(raw.thirdOdds) },
          ],
          mileRate: str(raw.mileRate), margins: str(raw.margins),
          storyUrl: /^(\/(?!\/)|https:\/\/)/.test(str(raw.storyUrl)) ? str(raw.storyUrl) : "",
        }
      : null,
    last: raw.lastWinner ? { year: str(raw.lastYear), winner: str(raw.lastWinner) } : null,
  };
}

/** Rows from the newsroom (GET /api/feature-races/calendar) as calendar races. */
export function fromNewsroom(rows: Raw[]): Race[] {
  return rows.map((r) => normalise({ ...r, class: r.raceClass, stakeNote: r.stakesNote }, "AU"));
}

const byDate = (a: Race, b: Race) => (a.date || "9999").localeCompare(b.date || "9999") || a.race.localeCompare(b.race);
const ALL: Race[] = [
  ...(australia as Raw[]).map((r) => normalise(r, "AU")),
  ...(newZealand as Raw[]).map((r) => normalise(r, "NZ")),
  ...(northAmerica as Raw[]).map((r) => normalise(r, "US")),
].sort(byDate);

export const SCOPES: { scope: Scope; label: string; title: string; path: string; currency: string }[] = [
  { scope: "INTL", label: "International", title: "International Race Calendar", path: "/international-race-calendar/", currency: "local currency" },
  { scope: "AU", label: "Australia", title: "Australia Feature Race Calendar", path: "/feature-race-calendar-au/", currency: "Australian dollars" },
  { scope: "NZ", label: "New Zealand", title: "New Zealand Feature Race Calendar", path: "/feature-race-calendar-nz/", currency: "New Zealand dollars" },
  { scope: "US", label: "United States", title: "United States Race Calendar", path: "/united-states-race-calendar/", currency: "US dollars" },
  { scope: "CA", label: "Canada", title: "Canada Race Calendar", path: "/canada-race-calendar/", currency: "Canadian dollars" },
];

export const COUNTRY_NAMES: Record<CountryCode, string> = {
  AU: "Australia",
  NZ: "New Zealand",
  US: "United States",
  CA: "Canada",
};

export type Filters = {
  view: "upcoming" | "results" | "all";
  country: string;
  region: string;
  gait: string;
  grade: string;
  month: string; // yyyy-mm
  q: string;
};

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  return {
    view: one("view") === "all" ? "all" : one("view") === "results" ? "results" : "upcoming",
    country: one("country"),
    region: one("region"),
    gait: one("gait"),
    grade: one("grade"),
    month: one("month"),
    q: one("q").slice(0, 80),
  };
}

/** `newsroom` (lib/api.ts getNewsroomRaces) takes the place of the built-in Australian races. */
export function racesFor(scope: Scope, newsroom: Race[] | null = null): Race[] {
  const all = newsroom ? [...ALL.filter((r) => r.country !== "AU"), ...newsroom].sort(byDate) : ALL;
  return scope === "INTL" ? all : all.filter((r) => r.country === scope);
}

/** The latest feature races with a result: newest day first, the biggest first on each day. */
export function latestResults(rows: Race[], now: string, limit = 4): Race[] {
  const grade = (r: Race) => ({ G1: 0, G2: 1, G3: 2, Listed: 3 })[r.grade] ?? 4;
  return rows
    .filter((r) => r.result && r.date && r.date <= now)
    .sort((a, b) => b.date.localeCompare(a.date) || grade(a) - grade(b) || (b.stakes ?? 0) - (a.stakes ?? 0))
    .slice(0, limit);
}

// Today in the site's own timezone, as yyyy-mm-dd, so "upcoming" flips at
// midnight for the newsroom rather than at UTC midnight.
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Auckland" }).format(new Date());
}

export function applyFilters(rows: Race[], f: Filters, now: string): Race[] {
  const q = f.q.toLowerCase();
  return rows.filter((r) => {
    if (f.view === "upcoming" && r.date && r.date < now) return false;
    if (f.view === "results" && !r.result) return false;
    if (f.country && r.country !== f.country) return false;
    if (f.region && r.region !== f.region) return false;
    if (f.gait && r.gait !== f.gait) return false;
    if (f.grade && r.grade !== f.grade) return false;
    if (f.month && !r.date.startsWith(f.month)) return false;
    if (q && !`${r.race} ${r.track} ${r.klass} ${r.result ? r.result.placed.flatMap((p) => [p.horse, p.trainer, p.driver]).join(" ") : ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

const GRADE_ORDER = ["G1", "G2", "G3", "Listed", "R1", "R2", "R3", "SSH", "Semi", "Prelude", "Feature", "NG"];

export function options(rows: Race[]) {
  const uniq = (vals: string[]) => [...new Set(vals.filter(Boolean))];
  return {
    countries: uniq(rows.map((r) => r.country)) as CountryCode[],
    regions: uniq(rows.map((r) => r.region)).sort(),
    gaits: uniq(rows.map((r) => r.gait)).sort(),
    grades: uniq(rows.map((r) => r.grade)).sort(
      (a, b) => (GRADE_ORDER.indexOf(a) + 1 || 99) - (GRADE_ORDER.indexOf(b) + 1 || 99)
    ),
    months: uniq(rows.map((r) => r.date.slice(0, 7))).sort(),
  };
}

export function formatRaceDate(iso: string): string {
  if (!iso) return "TBC";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function formatStakes(r: Race): string {
  if (r.stakes === null) return r.stakeNote || "—";
  return `$${Math.round(r.stakes).toLocaleString("en-AU")}`;
}

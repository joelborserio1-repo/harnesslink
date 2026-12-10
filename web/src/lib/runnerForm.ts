// Small per-runner summaries for the Fields and Results pages: a horse's
// breeding, last 14 starts and last start (with the stewards' comment), and a
// driver's or trainer's last 7 and 14 days. Each is worked out from the full
// profile and only the summary is cached (a busy driver's history is too big
// for the fetch cache).
import "server-only";
import { unstable_cache } from "next/cache";
import { getUncached, shortVenue, type HorseProfile, type PersonProfile, type RunLine } from "@/lib/harnesslink";

export type Tally = { starts: number; wins: number; places: number };
export type HorseForm = {
  sire: string | null;
  dam: string | null;
  last14: Tally;
  last: { date: string; venue: string; placing: string | null; position: number | null; distance: number | null; comment: string | null } | null;
  daysSince: number | null;
};
export type PersonForm = { d7: Tally; d14: Tally };

const DAY = 86_400_000;
// "Rock N Roll Heaven (usa)" → "Rock N Roll Heaven (USA)".
const up = (n: string | null) => n && n.replace(/\(([a-z]{2,3})\)/gi, (_, c: string) => `(${c.toUpperCase()})`);
const ran = (r: RunLine) => !r.scratched && (r.position != null || (r.placing != null && r.placing !== ""));
const tally = (rs: RunLine[]): Tally => ({
  starts: rs.length,
  wins: rs.filter((r) => r.position === 1).length,
  places: rs.filter((r) => r.position != null && r.position <= 3).length,
});
const newestFirst = (rs: RunLine[]) => [...rs].sort((a, b) => b.meeting_date.localeCompare(a.meeting_date) || b.race_number - a.race_number);

export const horseForm = unstable_cache(
  async (id: number, today: string): Promise<HorseForm | null> => {
    const h = await getUncached<HorseProfile>(`/v1/racing/horses/${id}`);
    if (!h) return null;
    const runs = newestFirst(h.runs.filter((r) => r.meeting_date < today && ran(r)));
    const l = runs[0];
    return {
      sire: up(h.sire),
      dam: up(h.dam),
      last14: tally(runs.slice(0, 14)),
      last: l ? { date: l.meeting_date, venue: shortVenue(l.venue), placing: l.placing, position: l.position, distance: l.distance_m, comment: l.review_comment } : null,
      daysSince: l ? Math.round((Date.parse(today) - Date.parse(l.meeting_date)) / DAY) : null,
    };
  },
  ["hl-horse-form-v2"],
  { revalidate: 21600 },
);

export const personForm = unstable_cache(
  async (id: number, role: "D" | "T", today: string): Promise<PersonForm | null> => {
    const p = await getUncached<PersonProfile>(`/v1/racing/people/${id}`);
    if (!p) return null;
    const mine = p.runs.filter((r) => (role === "D" ? r.driver_id : r.trainer_id) === id && ran(r) && r.meeting_date <= today);
    const since = (n: number) => mine.filter((r) => Date.parse(today) - Date.parse(r.meeting_date) < n * DAY);
    return { d7: tally(since(7)), d14: tally(since(14)) };
  },
  ["hl-person-form-v1"],
  { revalidate: 21600 },
);

/** Run tasks a few at a time. */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

export type FormBook = { horses: Map<number, HorseForm>; drivers: Map<number, PersonForm>; trainers: Map<number, PersonForm> };

/** Summaries for every horse, driver and trainer in these runners. Fail-soft: missing ones are left out. */
// Kept gentle on the racing API: a few requests at a time; people (whose
// records carry their whole history) only where the caller asks.
export async function formBook(entries: { horse_id: number; driver_id: number | null; trainer_id: number | null; scratched?: boolean }[], today: string, people = false): Promise<FormBook> {
  const live = entries.filter((e) => !e.scratched);
  const horseIds = [...new Set(live.map((e) => e.horse_id))];
  const driverIds = people ? [...new Set(live.map((e) => e.driver_id).filter((x): x is number => !!x))] : [];
  const trainerIds = people ? [...new Set(live.map((e) => e.trainer_id).filter((x): x is number => !!x))] : [];
  const safe = <R,>(p: Promise<R>) => p.catch(() => null);
  const [h, d, t] = await Promise.all([
    pool(horseIds, 4, (id) => safe(horseForm(id, today))),
    pool(driverIds, 3, (id) => safe(personForm(id, "D", today))),
    pool(trainerIds, 3, (id) => safe(personForm(id, "T", today))),
  ]);
  const map = <R,>(ids: number[], rs: (R | null)[]) => new Map(ids.flatMap((id, i) => (rs[i] ? [[id, rs[i]!] as [number, R]] : [])));
  return { horses: map(horseIds, h), drivers: map(driverIds, d), trainers: map(trainerIds, t) };
}

export const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "–");

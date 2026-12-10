// Form for the Fields and Results pages, from the racing API's meeting-form
// route (GET /v1/racing/meetings/{id}/form): every horse's breeding, last 14
// starts and last start (with its recorded run comment), and every driver's
// and trainer's last 7 and 14 days, in one request per meeting.
//
// Kept gentle on the racing API (Alytica asked for this after the 10 Dec
// overload): one meeting-form request at a time from this server, cached for
// 6 hours, and a pause after a 429 or 503.
import "server-only";
import { unstable_cache } from "next/cache";
import { getUncached, shortVenue } from "@/lib/harnesslink";

/** Places are top-three finishes, wins included. */
export type Tally = { starts: number; wins: number; places: number };
export type HorseForm = {
  sire: string | null;
  dam: string | null;
  last14: Tally;
  last: { date: string; venue: string; placing: string | null; position: number | null; distance: number | null; comment: string | null } | null;
  daysSince: number | null;
};
export type PersonForm = { d7: Tally; d14: Tally };
export type FormBook = { horses: Map<number, HorseForm>; drivers: Map<number, PersonForm>; trainers: Map<number, PersonForm> };

type ApiTally = { starts?: number; wins?: number; places?: number } | null;
type MeetingForm = {
  meeting_id: number;
  entries: {
    horse_id: number;
    sire: string | null;
    dam: string | null;
    last14: ApiTally;
    last_start: { meeting_date: string; venue: string | null; position: number | null; placing: string | null; distance_m: number | null; review_comment: string | null } | null;
    days_since_last_start: number | null;
  }[];
  people: { id: number; role: "driver" | "trainer"; d7: ApiTally; d14: ApiTally }[];
};

// "Rock N Roll Heaven (usa)" → "Rock N Roll Heaven (USA)".
export const up = (n: string | null | undefined) => (n ? n.replace(/\(([a-z]{2,3})\)/gi, (_, c: string) => `(${c.toUpperCase()})`) : null);
const tally = (t: ApiTally): Tally => ({ starts: t?.starts ?? 0, wins: t?.wins ?? 0, places: t?.places ?? 0 });

// One request in flight at a time; after a 429/503 (seen as a failed read) hold off for a minute.
let queue: Promise<unknown> = Promise.resolve();
let pausedUntil = 0;
function oneAtATime<T>(fn: () => Promise<T | null>): Promise<T | null> {
  const run = queue.then(async () => (Date.now() < pausedUntil ? null : fn()));
  queue = run.catch(() => null);
  return run;
}

// Cached as the compact book (plain arrays), not the raw response.
type Packed = { h: [number, HorseForm][]; d: [number, PersonForm][]; t: [number, PersonForm][] };

const packedForm = unstable_cache(
  async (meetingId: number): Promise<Packed | null> => {
    const f = await oneAtATime(() => getUncached<MeetingForm>(`/v1/racing/meetings/${meetingId}/form`));
    if (!f) {
      pausedUntil = Date.now() + 60_000;
      // Throw so a failure is not cached for 6 hours; callers treat it as "no form".
      throw new Error("meeting form unavailable");
    }
    return {
      h: (f.entries ?? []).map((e) => {
        const l = e.last_start;
        return [
          e.horse_id,
          {
            sire: up(e.sire),
            dam: up(e.dam),
            last14: tally(e.last14),
            last: l ? { date: l.meeting_date, venue: shortVenue(l.venue ?? ""), placing: l.placing, position: l.position, distance: l.distance_m, comment: l.review_comment } : null,
            daysSince: e.days_since_last_start,
          },
        ];
      }),
      d: (f.people ?? []).filter((p) => p.role === "driver").map((p) => [p.id, { d7: tally(p.d7), d14: tally(p.d14) }]),
      t: (f.people ?? []).filter((p) => p.role === "trainer").map((p) => [p.id, { d7: tally(p.d7), d14: tally(p.d14) }]),
    };
  },
  ["hl-meeting-form-v1"],
  { revalidate: 21600 },
);

/** Form for every runner, driver and trainer at a meeting. Fail-soft: undefined when the API can't answer. */
export async function formBook(meetingId: number): Promise<FormBook | undefined> {
  const p = await packedForm(meetingId).catch(() => null);
  if (!p) return undefined;
  return { horses: new Map(p.h), drivers: new Map(p.d), trainers: new Map(p.t) };
}

export const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "–");

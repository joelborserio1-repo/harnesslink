// Small helpers shared by the Fields and Results day board and meeting pages.
import type { Entry, Meeting, RaceDetail, RaceSummary } from "@/lib/harnesslink";
import type { RacingView } from "@/lib/racingLinks";

export const isResult = (r: Pick<RaceSummary, "status">) => r.status.startsWith("result");

/** /fields/meeting/123/ or /results/meeting/123/, optionally at a race (#r4). */
export const meetingHref = (view: RacingView, id: number, race?: number) => `/${view}/meeting/${id}/${race ? `#r${race}` : ""}`;

/** "8,4,2": the saddlecloth numbers of the first three home. */
export function placings(d: RaceDetail | undefined): string | null {
  const top = (d?.entries ?? []).filter((e) => e.position && e.position <= 3).sort((a, b) => a.position! - b.position!);
  return top.length ? top.map((e) => e.saddlecloth ?? "?").join(",") : null;
}

/** The next race to start across these meetings (pages render per request). */
export function firstToRun(meetings: Meeting[]) {
  const now = Date.now();
  return meetings
    .flatMap((m) => m.races)
    .filter((r) => !isResult(r) && r.start_time && Date.parse(r.start_time) > now)
    .sort((a, b) => Date.parse(a.start_time!) - Date.parse(b.start_time!))[0];
}

/** Finishers in order, then runners with no position; scratchings are listed separately. */
export function finishOrder(entries: Entry[]) {
  const ran = entries.filter((e) => !e.scratched);
  return [...ran].sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || (a.saddlecloth ?? 99) - (b.saddlecloth ?? 99));
}

export const byNumber = (entries: Entry[]) => [...entries].sort((a, b) => (a.saddlecloth ?? 99) - (b.saddlecloth ?? 99));

/** Margin behind the horse in front: metres in Australia (as HRA shows them), lengths in New Zealand;
 * text margins ("HD") as they come. */
export function margin(v: string | number | null | undefined, unit: "m" | "L"): string | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? (n === 0 ? null : `${unit === "m" ? n.toFixed(1) : n}${unit}`) : String(v);
}

/** "CLAYTON HARMEY" -> "Clayton Harmey"; names already in mixed case are left alone. */
export function nameCase(name: string | null): string | null {
  if (!name || name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/(^|[\s'(-])(mc)?([a-z])/g, (_, pre: string, mc: string | undefined, c: string) => pre + (mc ? "Mc" : "") + c.toUpperCase());
}

export const raceMeta = (r: RaceSummary) =>
  [r.distance_m && `${r.distance_m}m`, r.gait, r.start_type, r.class_short].filter(Boolean).join(" · ");

/** "NSW", "VIC"… from a meeting's time zone; "NZ" for New Zealand. */
const STATE: Record<string, string> = { "Australia/Sydney": "NSW", "Australia/Melbourne": "VIC", "Australia/Brisbane": "QLD", "Australia/Adelaide": "SA", "Australia/Perth": "WA", "Australia/Hobart": "TAS", "Australia/Darwin": "NT", "Australia/Canberra": "ACT" };
export const stateOf = (m: Meeting) => (m.country === "NZ" ? "NZ" : (STATE[m.timezone] ?? ""));

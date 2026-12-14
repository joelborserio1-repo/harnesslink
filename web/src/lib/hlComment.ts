// The HL view on every runner: a short comment written from the form data, and
// the HL Favourite in each race, the runner with the best score on the
// parameters below. Change WEIGHTS to change what the favourite is based on;
// each factor is scored 0–1 before weighting.
import type { Entry } from "@/lib/harnesslink";
import type { FormBook, HorseForm, PersonForm, Tally } from "@/lib/runnerForm";
import { nameCase } from "@/components/racing/board";
import { winPrice } from "@/lib/harnesslink";

export const WEIGHTS = {
  market: 0.3, // TAB fixed odds, against the shortest in the race
  form: 0.22, // wins and placings in the last 14 starts
  lastStart: 0.15, // where it finished last time
  draw: 0.13, // barrier (mobile) or handicap (standing)
  driver: 0.1, // driver's winners in the last 14 days
  trainer: 0.05, // trainer's winners in the last 14 days
  freshness: 0.05, // days since its last run
};

export type HLView = { score: number; comment: string };

const rate = (t: Tally | undefined, w = 1, p = 0.4) => (t && t.starts ? Math.min(1, (t.wins * w + (t.places - t.wins) * p) / Math.max(t.starts, 4)) : 0.15);
const strike = (f: PersonForm | undefined) => (f && f.d14.starts ? Math.min(1, f.d14.wins / f.d14.starts / 0.25) : 0.2);
const posScore = (p: number | null | undefined) => (p == null ? 0.2 : p === 1 ? 1 : p === 2 ? 0.75 : p === 3 ? 0.6 : p <= 5 ? 0.35 : 0.1);
const barrierNo = (e: Entry) => {
  const m = String(e.barrier ?? "").match(/\d+/);
  return m ? Number(m[0]) : null;
};
const secondRow = (e: Entry) => /^sr/i.test(String(e.barrier ?? ""));
function drawScore(e: Entry, standing: boolean) {
  if (standing) return e.handicap_m ? Math.max(0.1, 1 - e.handicap_m / 40) : 1;
  if (secondRow(e)) return 0.2;
  const b = barrierNo(e);
  return b == null ? 0.4 : b <= 3 ? 1 : b <= 5 ? 0.7 : b <= 7 ? 0.45 : 0.2;
}
const freshScore = (d: number | null | undefined) => (d == null ? 0.3 : d < 7 ? 0.8 : d <= 28 ? 1 : d <= 60 ? 0.6 : 0.3);

const ORD = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen"];
const n = (x: number) => NUM[x] ?? String(x);

/** True when the form line shows more runs than we hold results for, so a record from ours would mislead. */
export const thinForm = (e: Entry, h: HorseForm | undefined) => (e.form ?? "").replace(/[^0-9a-wyz]/gi, "").length > (h?.last14.starts ?? 0);

function formLine(e: Entry, h: HorseForm | undefined): string | null {
  if (!h || thinForm(e, h)) return null;
  const t = h?.last14;
  if (!t || !t.starts) return "Has no starts in the form we hold.";
  if (t.starts <= 3) return `Lightly raced with ${n(t.starts)} ${t.starts === 1 ? "start" : "starts"}${t.wins ? ` for ${n(t.wins)} ${t.wins === 1 ? "win" : "wins"}` : t.places ? `, placed ${n(t.places)}` : ""}.`;
  const of = `of its last ${t.starts}`;
  if (t.wins >= 3) return `In great order: ${n(t.wins)} wins ${of}.`;
  if (t.wins) return `${t.wins === 1 ? "One win" : `${n(t.wins)[0].toUpperCase()}${n(t.wins).slice(1)} wins`} and ${n(t.places - t.wins)} other placings ${of}.`;
  if (t.places >= 3) return `Yet to win ${of} but placed ${n(t.places)} times.`;
  return `No wins ${of}.`;
}

function lastLine(h: HorseForm | undefined): string | null {
  const l = h?.last;
  if (!l) return null;
  const when = h!.daysSince != null && h!.daysSince > 45 ? ` and returns after ${h!.daysSince} days` : "";
  if (l.position === 1) return `Won at ${l.venue} last start${when}.`;
  if (l.position && l.position <= 3) return `Ran ${ORD(l.position)} at ${l.venue} last start${when}.`;
  if (when) return `Returns after ${h!.daysSince} days.`;
  return null;
}

function drawLine(e: Entry, standing: boolean): string | null {
  if (standing) return e.handicap_m ? `Gives a ${e.handicap_m}m start.` : null;
  const b = barrierNo(e);
  if (b == null) return null;
  if (secondRow(e)) return "Starts from the second row.";
  if (b === 1) return "Drawn the pole.";
  if (b <= 3) return `Well drawn in ${b}.`;
  if (b >= 8) return `Back row from ${b}: needs luck.`;
  if (b >= 6) return `Drawn wide in ${b}.`;
  return null;
}

function peopleLine(e: Entry, d: PersonForm | undefined, t: PersonForm | undefined): string | null {
  if (d && d.d7.wins >= 2 && e.driver_name) return `${nameCase(e.driver_name)} has driven ${n(d.d7.wins)} winners in the last 7 days.`;
  if (t && t.d14.wins >= 2) return `Stable in form: ${n(t.d14.wins)} winners in the last fortnight.`;
  if (d && d.d14.starts >= 8 && d.d14.wins === 0) return `Driver yet to win in the last fortnight.`;
  return null;
}

/** Scores and comments for one race's runners, plus the HL Favourite. */
export function hlViews(entries: Entry[], book: FormBook | undefined, standing: boolean): { views: Map<number, HLView>; pick: number | null } {
  const live = entries.filter((e) => !e.scratched);
  const prices = live.map((e) => winPrice(e));
  const best = Math.min(...prices.filter((p): p is number => p != null));
  const views = new Map<number, HLView>();
  for (const e of live) {
    const h = book?.horses.get(e.horse_id);
    const d = e.driver_id ? book?.drivers.get(e.driver_id) : undefined;
    const t = e.trainer_id ? book?.trainers.get(e.trainer_id) : undefined;
    const p = winPrice(e);
    const market = p && Number.isFinite(best) ? best / p : 0.25;
    const score =
      WEIGHTS.market * market +
      WEIGHTS.form * rate(h?.last14) +
      WEIGHTS.lastStart * posScore(h?.last?.position) +
      WEIGHTS.draw * drawScore(e, standing) +
      WEIGHTS.driver * strike(d) +
      WEIGHTS.trainer * strike(t) +
      WEIGHTS.freshness * freshScore(h?.daysSince);
    const priceLine = p && p === best ? `Heads the market at $${p.toFixed(2)}.` : p && p >= 21 ? `Rough at $${p.toFixed(0)}.` : null;
    const parts = [formLine(e, h), lastLine(h), drawLine(e, standing), peopleLine(e, d, t)].filter(Boolean) as string[];
    views.set(e.horse_id, { score, comment: [...parts.slice(0, priceLine ? 2 : 3), ...(priceLine ? [priceLine] : [])].join(" ") });
  }
  const top = [...views].sort((a, b) => b[1].score - a[1].score)[0];
  return { views, pick: top ? top[0] : null };
}

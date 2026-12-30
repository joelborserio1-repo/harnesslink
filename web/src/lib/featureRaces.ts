// What's coming up in feature racing, worked out from the race calendar
// (lib/raceCalendar.ts): the next Group 1s by date, plus the big Grand
// Circuit races. When a big race's next date isn't in the calendar yet, it's
// expected around the same time as last year and shown as "date TBC".
import { racesFor, type Race } from "@/lib/raceCalendar";

// TAB (tab.com.au) futures markets for the big races, with the race date TAB
// lists. A market stops showing once its date has passed; add next year's when
// TAB opens it (tab.com.au → Racing → Futures → Harness Futures). The newsroom
// can also set one on the Track's Main events, which takes precedence.
const TAB = "https://www.tab.com.au/racing";
const FUTURES: Record<string, { date: string; url: string }> = {
  "Hunter Cup": { date: "2027-02-13", url: `${TAB}/2027-02-13/H/Harness%20Futures/Hunter%20Cup%20(Pre%20Nom)?futures=true` },
  "Chariots of Fire": { date: "2027-03-06", url: `${TAB}/2027-03-06/H/Harness%20Futures/Chariots%20of%20Fire%20(Pre%20Nom)?futures=true` },
  "Miracle Mile": { date: "2027-03-13", url: `${TAB}/2027-03-13/H/Harness%20Futures/Miracle%20Mile%20(Pre%20Nom)?futures=true` },
};

const MARQUEE: { name: string; match: RegExp; news: string }[] = [
  { name: "Miracle Mile", match: /^miracle mile/i, news: "/tag/miracle-mile/" },
  { name: "Hunter Cup", match: /^a\.? ?g\.? hunter cup/i, news: "/tag/hunter-cup/" },
  { name: "Chariots of Fire", match: /^chariots of fire/i, news: "/tag/chariots-of-fire/" },
  { name: "Inter Dominion", match: /inter ?dominion (pacing )?final|^ID\d\d pacing championship grand final/i, news: "/tag/inter-dominion/" },
  { name: "WA Pacing Cup", match: /^wa pacing cup/i, news: "/racing/australia/australian-feature-races/wa-pacing-cup/" },
  { name: "Tasmania Cup", match: /^tasmania cup/i, news: "/racing/australia/australian-feature-races/tasmania-cup/" },
  { name: "Auckland Cup", match: /^auckland (trotting )?cup/i, news: "/racing/new-zealand/new-zealand-feature-races/auckland-cup/" },
  { name: "The Eureka", match: /^the eureka/i, news: "/the-eureka/" },
  { name: "Victoria Cup", match: /^victoria cup/i, news: "/tag/victoria-cup/" },
  { name: "NZ Trotting Cup", match: /^new zealand trotting cup/i, news: "/tag/new-zealand-trotting-cup/" },
];

export type Upcoming = Race & { name: string; expected: boolean; news: string | null; days: number; futures: string | null; tabDate: boolean };

const DAY = 86_400_000;
const nextYear = (iso: string) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;
const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/^the\s+/, "").replace(/[^a-z]/g, "");

/** The next feature races in Australia and New Zealand, soonest first. */
export function upcomingFeatures(today: string, limit = 6, newsroom: Race[] | null = null): Upcoming[] {
  const rows = [...racesFor("AU", newsroom), ...racesFor("NZ")].filter((r) => r.date);
  const days = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today)) / DAY);
  const out = new Map<string, Upcoming>();

  for (const m of MARQUEE) {
    const all = rows.filter((r) => m.match.test(r.race)).sort((a, b) => a.date.localeCompare(b.date));
    const next = all.find((r) => r.date >= today);
    const last = all.at(-1);
    let r = next ?? (last && { ...last, date: nextYear(last.date) });
    if (!r || days(r.date) < 0) continue;
    const f = FUTURES[m.name];
    const live = f && f.date >= today ? f : null;
    // Not in the calendar yet but TAB has the date (within ~2 months of our guess): use TAB's.
    const fromTab = !next && !!live && Math.abs(Date.parse(live.date) - Date.parse(r.date)) < 60 * DAY;
    if (fromTab) r = { ...r, date: live!.date };
    out.set(norm(m.name), { ...r, name: m.name, expected: !next && !fromTab, news: m.news, days: days(r.date), futures: live?.url ?? null, tabDate: fromTab });
  }
  // Group 1s in the next four months.
  for (const r of rows.filter((r) => r.grade === "G1" && r.date >= today && days(r.date) <= 120)) {
    const k = norm(r.race);
    if (MARQUEE.some((m) => m.match.test(r.race) && out.get(norm(m.name))?.date === r.date)) continue;
    if ([...out.keys()].some((x) => k.includes(x) || x.includes(k))) continue;
    out.set(k, { ...r, name: r.race.replace(/\s*\(Grand Circuit\)/i, ""), expected: false, news: null, days: days(r.date), futures: null, tabDate: false });
  }
  // The big races always show (soonest first); the other Group 1s fill the rest by date.
  const all = [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
  const big = all.filter((u) => u.news !== null).slice(0, Math.ceil(limit * 0.6));
  const rest = all.filter((u) => u.news === null).slice(0, limit - big.length);
  return [...big, ...rest].sort((a, b) => a.date.localeCompare(b.date));
}

/** "Today", "Tomorrow", "In 9 days", "In 3 weeks", "Expected Mar 2027". */
export function countdown(u: Upcoming): string {
  if (u.expected) return `Expected ${new Date(`${u.date}T00:00:00Z`).toLocaleDateString("en-AU", { month: "short", year: "numeric", timeZone: "UTC" })} · date TBC`;
  if (u.days === 0) return "Today";
  if (u.days === 1) return "Tomorrow";
  if (u.days < 21) return `In ${u.days} days`;
  if (u.days < 70) return `In ${Math.round(u.days / 7)} weeks`;
  return `In ${Math.round(u.days / 30)} months`;
}

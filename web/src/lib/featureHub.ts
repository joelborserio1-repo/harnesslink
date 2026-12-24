// The Australian and New Zealand Feature Races pages are written by hand in
// Strapi (data-hl-page="full"). This keeps "Upcoming races" honest between
// edits: once a race's day is over its card moves to "<year> feature race
// results", and an empty "Upcoming races" isn't shown. The stored page is never
// changed, and a page laid out any other way comes back as it was. The placings,
// mile rate, report link and "Last winner" come from the race's own page, which
// fills itself in after the race (cms/src/feature-results.ts). Once a race has a
// results card typed in by the newsroom, the old upcoming card is dropped.
export type RaceResult = { year: string; winner: string; second: string; third: string; mileRate: string; storyUrl: string | null };
/** Results by race page address ("/racing/…/tasmania-cup/"), newest first. */
export type RaceResults = Record<string, RaceResult[]>;

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const CARDS = String.raw`((?:\s*<article\b[\s\S]*?<\/article>)*)`;
const UPCOMING = new RegExp(String.raw`<h2\b[^>]*>\s*Upcoming races\s*<\/h2>\s*<div\b[^>]*>${CARDS}\s*<\/div>\s*`, "i");
const resultsSection = (year: string) => new RegExp(String.raw`(<h2\b[^>]*>\s*${year} feature race results\s*<\/h2>\s*<div\b[^>]*>${CARDS})(\s*<\/div>)`, "i");
const ANY_RESULTS = /<h2\b[^>]*>\s*\d{4} feature race results\s*<\/h2>/i;

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const cardsIn = (html: string) => html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
const nameOf = (card: string) => text(card.match(/<h3\b[\s\S]*?<\/h3>/i)?.[0] ?? "");
const key = (name: string) => name.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");

/** The race day on a card ("Saturday 19 December 2026") as yyyy-mm-dd. */
function dateOf(card: string): string | null {
  const m = text(card).match(/\b(\d{1,2}) ([A-Za-z]+) (\d{4})\b/);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  return m && month >= 0 ? `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/** Today in Perth, the last of our tracks to finish, so a race never moves before it's run. */
export function hubToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(now);
}

const hrefOf = (card: string) => card.match(/<a\b[^>]*\bhref="([^"]+)"/)?.[1];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The result for a card's race day: "2026", or "2026 (Dec)" when a race was run twice that year. */
function resultFor(rows: RaceResult[] | undefined, date: string): RaceResult | undefined {
  const month = MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3);
  const year = (rows ?? []).filter((r) => r.winner && r.year.startsWith(date.slice(0, 4)));
  return year.find((r) => r.year.toLowerCase().includes(`(${month})`)) ?? year.find((r) => !r.year.includes("("));
}

// "Last winner: …" on a card still to run, from the race page's newest result.
function withLastWinner(card: string, results: RaceResults): string {
  const last = results[hrefOf(card) ?? ""]?.[0]?.winner;
  return last ? card.replace(/(<p\b[^>]*>\s*Last winner:\s*)[^<]*/i, (_m, a: string) => a + esc(last)) : card;
}

// An upcoming card in the style of the results cards: no banner, last winner or weekday.
function finishedCard(card: string, results: RaceResults): string {
  const [label = "", ...rest] = card.match(/<p\b[\s\S]*?<\/p>/g) ?? [];
  const details = rest.filter((p) => /<svg/.test(p)).map((p) => p.replace(/(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day (?=\d)/, ""));
  const href = hrefOf(card);
  const name = nameOf(card);
  const r = resultFor(results[href ?? ""], dateOf(card)!);
  const lines = r ? [["1st", r.winner], ["2nd", r.second], ["3rd", r.third], ["Mile rate", r.mileRate]].filter(([, v]) => v) : [];
  const link = r?.storyUrl ? [r.storyUrl, "Read the Harnesslink report →"] : href ? [href, "Explore Harnesslink Coverage →"] : null;
  return (
    `<article style="flex:1 1 300px;min-width:0;border:1px solid #dce4ed;border-radius:4px;background:#fff;padding:18px;display:flex;flex-direction:column;">${label}` +
    `<h3 style="font-size:19px;color:#092858;margin:0 0 10px;">${href ? `<a style="color:#092858;" href="${href}">${name}</a>` : name}</h3>` +
    `<div style="font-size:13px;color:#637185;">${details.join("")}</div>` +
    (lines.length ? `<p style="font-size:14px;margin:0 0 14px;line-height:1.7;">${lines.map(([k, v]) => `<strong>${k}</strong> ${esc(v)}`).join("<br>")}</p>` : "") +
    (link ? `<a style="margin-top:auto;color:#135aaf;font-weight:700;font-size:14px;" href="${esc(link[0])}">${link[1]}</a>` : "") +
    `</article>`
  );
}

export function archivePastRaces(html: string, results: RaceResults = {}, today = hubToday()): string {
  const up = html.match(UPCOMING);
  if (!up) return html;
  const cards = cardsIn(up[1]);
  const past = cards.filter((c) => (dateOf(c) ?? today) < today);
  const left = cards.filter((c) => !past.includes(c)).map((c) => withLastWinner(c, results));
  if (cards.length && !past.length) return left.some((c, i) => c !== cards[i]) ? html.replace(UPCOMING, () => up[0].replace(up[1], () => `\n${left.join("\n")}`)) : html;

  let out = html.replace(UPCOMING, () => (left.length ? up[0].replace(up[1], () => `\n${left.join("\n")}`) : ""));
  for (const card of past) {
    const year = dateOf(card)!.slice(0, 4);
    const section = out.match(resultsSection(year));
    if (section) {
      if (cardsIn(section[2]).some((c) => key(nameOf(c)) === key(nameOf(card)))) continue;
      out = out.replace(resultsSection(year), (_all, body: string, _cards: string, end: string) => `${body}\n${finishedCard(card, results)}${end}`);
      continue;
    }
    // The first finished race of a new year starts that year's results, above the older ones.
    const block =
      `<h2 style="font-size:25px;color:#092858;border-bottom:3px solid #0b3a7a;padding-bottom:12px;margin:40px 0 20px;">${year} feature race results</h2>` +
      `<div style="display:flex;flex-wrap:wrap;gap:16px;">\n${finishedCard(card, results)}\n</div>\n`;
    const older = out.search(ANY_RESULTS);
    const at = older >= 0 ? older : up.index! + (left.length ? out.match(UPCOMING)![0].length : 0);
    out = out.slice(0, at) + block + out.slice(at);
  }
  return out;
}

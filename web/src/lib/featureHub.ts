// The Australian and New Zealand Feature Races pages are written by hand in
// Strapi (data-hl-page="full"). This keeps "Upcoming races" honest between
// edits: once a race's day is over its card moves to "<year> feature race
// results", and an empty "Upcoming races" isn't shown. The stored page is never
// changed, and a page laid out any other way comes back as it was. Placings are
// still added by the newsroom; once a race has its own results card, the old
// upcoming card is simply dropped.
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const CARDS = String.raw`((?:\s*<article\b[\s\S]*?<\/article>)*)`;
const UPCOMING = new RegExp(String.raw`<h2\b[^>]*>\s*Upcoming races\s*<\/h2>\s*<div\b[^>]*>${CARDS}\s*<\/div>\s*`, "i");
const results = (year: string) => new RegExp(String.raw`(<h2\b[^>]*>\s*${year} feature race results\s*<\/h2>\s*<div\b[^>]*>${CARDS})(\s*<\/div>)`, "i");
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

// An upcoming card in the style of the results cards: no banner, last winner or weekday.
function finishedCard(card: string): string {
  const [label = "", ...rest] = card.match(/<p\b[\s\S]*?<\/p>/g) ?? [];
  const details = rest.filter((p) => /<svg/.test(p)).map((p) => p.replace(/(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day (?=\d)/, ""));
  const href = card.match(/<a\b[^>]*\bhref="([^"]+)"/)?.[1];
  const name = nameOf(card);
  return (
    `<article style="flex:1 1 300px;min-width:0;border:1px solid #dce4ed;border-radius:4px;background:#fff;padding:18px;display:flex;flex-direction:column;">${label}` +
    `<h3 style="font-size:19px;color:#092858;margin:0 0 10px;">${href ? `<a style="color:#092858;" href="${href}">${name}</a>` : name}</h3>` +
    `<div style="font-size:13px;color:#637185;">${details.join("")}</div>` +
    (href ? `<a style="margin-top:auto;color:#135aaf;font-weight:700;font-size:14px;" href="${href}">Explore Harnesslink Coverage →</a>` : "") +
    `</article>`
  );
}

export function archivePastRaces(html: string, today = hubToday()): string {
  const up = html.match(UPCOMING);
  if (!up) return html;
  const cards = cardsIn(up[1]);
  const past = cards.filter((c) => (dateOf(c) ?? today) < today);
  if (cards.length && !past.length) return html;

  const left = cards.filter((c) => !past.includes(c));
  let out = html.replace(UPCOMING, () => (left.length ? up[0].replace(up[1], () => `\n${left.join("\n")}`) : ""));
  for (const card of past) {
    const year = dateOf(card)!.slice(0, 4);
    const section = out.match(results(year));
    if (section) {
      if (cardsIn(section[2]).some((c) => key(nameOf(c)) === key(nameOf(card)))) continue;
      out = out.replace(results(year), (_all, body: string, _cards: string, end: string) => `${body}\n${finishedCard(card)}${end}`);
      continue;
    }
    // The first finished race of a new year starts that year's results, above the older ones.
    const block =
      `<h2 style="font-size:25px;color:#092858;border-bottom:3px solid #0b3a7a;padding-bottom:12px;margin:40px 0 20px;">${year} feature race results</h2>` +
      `<div style="display:flex;flex-wrap:wrap;gap:16px;">\n${finishedCard(card)}\n</div>\n`;
    const older = out.search(ANY_RESULTS);
    const at = older >= 0 ? older : up.index! + (left.length ? out.match(UPCOMING)![0].length : 0);
    out = out.slice(0, at) + block + out.slice(at);
  }
  return out;
}

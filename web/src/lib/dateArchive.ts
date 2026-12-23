// WordPress's date archives group stories by day in the site's own time zone.
const ZONE = "Pacific/Auckland";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Midnight at the start of a day in the site's time zone, as a UTC instant.
function startOf(y: number, m: number, d: number): string {
  const utc = Date.UTC(y, m - 1, d);
  const hour = (t: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(t).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t;
  };
  const guess = utc - hour(utc);
  return new Date(utc - hour(guess)).toISOString();
}

export type DateArchive = { label: string; base: string; from: string; to: string };

/** ["2026"], ["2026","12"] or ["2026","12","22"]; null for anything that isn't a real date. */
export function dateArchive(parts: string[]): DateArchive | null {
  if (parts.length < 1 || parts.length > 3 || !/^\d{4}$/.test(parts[0]) || parts.slice(1).some((p) => !/^\d{1,2}$/.test(p))) return null;
  const [y, m, d] = parts.map(Number);
  if (y < 1990 || y > 2100) return null;
  const base = `/${parts.join("/")}/`;
  if (m === undefined) return { label: `${y}`, base, from: startOf(y, 1, 1), to: startOf(y + 1, 1, 1) };
  if (m < 1 || m > 12) return null;
  if (d === undefined) return { label: `${MONTHS[m - 1]} ${y}`, base, from: startOf(y, m, 1), to: m === 12 ? startOf(y + 1, 1, 1) : startOf(y, m + 1, 1) };
  if (d < 1 || new Date(Date.UTC(y, m - 1, d)).getUTCDate() !== d) return null;
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return { label: `${d} ${MONTHS[m - 1]} ${y}`, base, from: startOf(y, m, d), to: startOf(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()) };
}

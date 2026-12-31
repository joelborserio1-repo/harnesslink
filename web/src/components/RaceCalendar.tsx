import Link from "next/link";
import Icon from "@/components/racing/icons";
import { getNewsroomRaces } from "@/lib/api";
import {
  COUNTRY_NAMES,
  SCOPES,
  applyFilters,
  formatMonth,
  formatRaceDate,
  formatStakes,
  latestResults,
  options,
  parseFilters,
  racesFor,
  today,
  type Race,
  type Scope,
} from "@/lib/raceCalendar";

// The feature race calendar for one scope (a country, or INTL for all).
// Server-rendered from the query string — no client JavaScript.
//
// Two views: a month calendar (the default; ‹ › between months, races on each
// day, Group 1s in gold) and a sortable-by-date list. Filters apply to both.
// On phones the month is shown as a day-by-day agenda, which reads better
// than a seven-column grid.
//
// Once a race is run its winner shows with it (results come from the newsroom's
// Race calendar, cms/src/race-calendar). Clicking a race opens a pop-up summary:
// 1st, 2nd and 3rd with age, breeding, trainer, driver and odds, and related news. The pop-ups are
// the browser's own (the popover attribute), so there is still no JavaScript.
// They sit once at the end of the page because the month grid and the phone
// agenda are both in the HTML. The list view shows
// everything in place; Latest results opens each race with the browser's own <details>.

const PER_PAGE = 60;
const PER_CELL = 4;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type SearchParams = Record<string, string | string[] | undefined>;

function Select({ name, label, value, children }: { name: string; label: string; value: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[13px] text-[#5B6B85]">{label}</span>
      <select name={name} defaultValue={value} className="h-11 rounded-[10px] border border-line bg-white px-3 text-[15px] text-ink focus:border-navy focus:outline-none">
        {children}
      </select>
    </label>
  );
}

function Grade({ grade }: { grade: string }) {
  if (!grade) return null;
  const tone =
    grade === "G1"
      ? "bg-[#D9A53A] text-[#1d1500]"
      : grade === "G2"
        ? "bg-navy text-white"
        : grade === "G3"
          ? "bg-[#DCE7FB] text-[#1A4BB5]"
          : "bg-[#EEF0F3] text-[#5B6B85]";
  // One fixed width so race names line up; long grades are abbreviated
  // (full name on hover).
  const short = SHORT[grade] ?? (grade.length > 3 ? grade.slice(0, 3) : grade);
  return (
    <span title={NAMES[grade] ?? grade} className={`inline-flex h-5 w-[30px] shrink-0 items-center justify-center rounded-[6px] text-[11px] font-bold leading-none ${tone}`}>
      {short}
    </span>
  );
}

const SHORT: Record<string, string> = { Listed: "L", Feature: "F", Prelude: "P", Semi: "SF", NG: "–" };
const NAMES: Record<string, string> = {
  G1: "Group 1",
  G2: "Group 2",
  G3: "Group 3",
  Listed: "Listed race",
  Feature: "Feature race",
  Prelude: "Prelude",
  Semi: "Semi-final",
  NG: "No grade",
  SSH: "Sires stakes heat",
};

const shift = (ym: string, by: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// Weeks (Mon–Sun) covering a month, as yyyy-mm-dd strings.
function weeksOf(ym: string): string[][] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const last = new Date(Date.UTC(y, m, 0));
  const weeks: string[][] = [];
  for (const d = new Date(start); d <= last || weeks.at(-1)?.length !== 7; d.setUTCDate(d.getUTCDate() + 1)) {
    if (!weeks.length || weeks.at(-1)!.length === 7) weeks.push([]);
    weeks.at(-1)!.push(d.toISOString().slice(0, 10));
  }
  return weeks;
}

const dayLabel = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
};

const rank = (r: Race) => ({ G1: 0, G2: 1, G3: 2, Listed: 3 })[r.grade] ?? 4;

const PLACES = ["1st", "2nd", "3rd"];
const linkFor = (r: Race) => r.result?.storyUrl || (r.raceId ? `/racing/race/${r.raceId}/` : null);

// The race's name, linked to our report or the race page when there is one.
function Name({ r, className }: { r: Race; className: string }) {
  const href = linkFor(r);
  return href ? <Link href={href} prefetch={false} className={`${className} hover:text-blue hover:underline`}>{r.race}</Link> : <span className={className}>{r.race}</span>;
}

// 1st, 2nd and 3rd: the horse and its odds, its age, sex, sire and dam under it,
// then who trained and drove it. One under another, or side by side where there is room.
function Placings({ r }: { r: Race }) {
  if (!r.result) return null;
  return (
    <div className="@container mt-2">
      <ol className="divide-y divide-line @2xl:grid @2xl:grid-cols-3 @2xl:gap-6 @2xl:divide-y-0">
        {r.result.placed.map((p, i) => {
          if (!p.horse) return null;
          const people = p.trainer && p.trainer === p.driver ? [["Trainer and driver", p.trainer]] : [["Trainer", p.trainer], ["Driver", p.driver]].filter(([, name]) => name);
          return (
            <li key={i} className="flex gap-3 py-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-bold ${i === 0 ? "bg-navy text-white" : "bg-[#EEF1F6] text-navy"}`}>{PLACES[i]}</span>
              <div className="min-w-0 flex-1">
                <div className={`flex items-baseline justify-between gap-3 leading-tight text-navy ${i === 0 ? "text-[18px] font-bold" : "text-[16px] font-semibold"}`}>
                  <p className="min-w-0">{p.horse}</p>
                  {p.odds && <p className="relative shrink-0 font-bold tabular-nums"><span className="sr-only">Odds </span>{p.odds}</p>}
                </div>
                {(p.ageSex || p.breeding) && <p className="mt-0.5 text-[13px] leading-snug text-[#5B6B85]">{[p.ageSex, p.breeding].filter(Boolean).join(" ")}</p>}
                {people.length > 0 && (
                  <dl className="mt-2 grid grid-cols-2 gap-x-3">
                    {people.map(([label, name]) => (
                      <div key={label} className={people.length === 1 ? "col-span-2" : ""}>
                        <dt className="text-[11.5px] leading-tight text-[#5B6B85]">{label}</dt>
                        <dd className="text-[14px] font-semibold leading-snug text-[#33415A]">{name}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// The mile rate and margins, and where to read more.
function ResultDetails({ r }: { r: Race }) {
  if (!r.result) return null;
  const { mileRate, margins, storyUrl } = r.result;
  const facts = [["Mile rate", mileRate], ["Margins", margins]].filter(([, v]) => v);
  if (!facts.length && !storyUrl) return null;
  return (
    <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-line pt-3">
      {facts.length > 0 && (
        <dl className="flex gap-5">
          {facts.map(([label, v]) => (
            <div key={label}>
              <dt className="text-[11.5px] leading-tight text-[#5B6B85]">{label}</dt>
              <dd className="text-[16px] font-bold leading-snug tabular-nums text-navy">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {storyUrl && <Link href={storyUrl} prefetch={false} className="inline-flex h-9 items-center rounded-[10px] bg-navy px-3.5 text-[14px] font-semibold text-white hover:bg-blue">Related news</Link>}
    </div>
  );
}

// The winner alone, for a day on the calendar.
function Winner({ r, className }: { r: Race; className: string }) {
  if (r.result) return <span className={`block ${className}`}><span className="text-[#5B6B85]">1st</span> <b className="font-bold text-navy">{r.result.winner}</b></span>;
  return r.last ? <span className={`block text-[#5B6B85] ${className}`}>{r.last.year} winner: <b className="font-semibold text-[#33415A]">{r.last.winner}</b></span> : null;
}

const OPENS = "w-full cursor-pointer text-left hover:[&_.race]:text-blue hover:[&_.race]:underline focus-visible:outline-2 focus-visible:outline-navy";

// The pop-up summary a race opens.
function Summary({ r, id }: { r: Race; id: string }) {
  const facts = [NAMES[r.grade] ?? r.grade, r.klass, r.gait, r.distance && (/^\d+$/.test(String(r.distance)) ? `${r.distance}m` : r.distance), formatStakes(r)].filter(Boolean);
  return (
    <div id={id} popover="auto" role="dialog" aria-labelledby={`${id}-t`} className="fixed inset-0 m-auto h-fit max-h-[85dvh] w-[min(440px,calc(100vw-32px))] overflow-y-auto rounded-[14px] border border-line bg-white p-5 text-ink shadow-[0_20px_60px_rgba(0,32,94,0.3)] backdrop:bg-navy/50">
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1.5 text-[14px] text-[#5B6B85]">{r.date ? formatRaceDate(r.date) : "Date to be confirmed"} · {r.track}, {r.region || COUNTRY_NAMES[r.country]}</p>
        <button type="button" popoverTarget={id} popoverTargetAction="hide" aria-label="Close" className="-mr-1.5 -mt-1 grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[#EEF1F6] text-[22px] leading-none text-navy hover:bg-[#DCE7FB]">×</button>
      </div>
      <h3 id={`${id}-t`} className="mt-1 font-display text-[26px] font-bold uppercase leading-[1.1] text-navy">{r.race}</h3>
      <p className="mt-1.5 text-[14px] text-[#33415A]">{facts.join(" · ")}</p>
      {r.rescheduled && <p className="mt-1 text-[14px] font-semibold text-red">Rescheduled</p>}
      {r.summary && <p className="mt-3 text-[15px] leading-snug text-[#33415A]">{r.summary}</p>}
      {r.result ? (
        <div className="mt-3 border-t border-line pt-2">
          <Placings r={r} />
          <ResultDetails r={r} />
        </div>
      ) : (
        <div className="mt-3 empty:hidden">
          <Winner r={r} className="text-[15px]" />
          {r.raceId && <Link href={`/racing/race/${r.raceId}/`} prefetch={false} className="mt-1.5 inline-block text-[14px] font-semibold text-blue hover:underline">Race page</Link>}
        </div>
      )}
    </div>
  );
}

function RaceLine({ r, id, showCountry }: { r: Race; id: string; showCountry: boolean }) {
  return (
    <li className={`rounded-[8px] ${r.grade === "G1" ? "bg-[#FBF3E0]" : ""}`}>
      <button type="button" popoverTarget={id} aria-haspopup="dialog" className={`flex gap-1.5 rounded-[8px] p-1.5 ${OPENS}`}>
        <Grade grade={r.grade} />
        <span className="min-w-0">
          <span className="race block text-[13px] font-semibold leading-snug text-ink">{r.race}</span>
          <span className="block truncate text-[11.5px] leading-snug text-[#5B6B85]">
            {r.track}
            {showCountry ? ` · ${r.country}` : ""}
          </span>
          <Winner r={r} className="text-[11.5px] leading-snug" />
        </span>
      </button>
    </li>
  );
}

function MonthGrid({ month, byDay, ids, now, showCountry }: { month: string; byDay: Map<string, Race[]>; ids: Map<Race, string>; now: string; showCountry: boolean }) {
  return (
    <div className="hidden overflow-hidden rounded-[14px] border border-line bg-line md:block">
      <div className="grid grid-cols-7 gap-px">
        {WEEKDAYS.map((d) => (
          <div key={d} className="bg-[#F4F6FA] px-3 py-2.5 text-[13px] font-semibold text-[#5B6B85]">{d}</div>
        ))}
        {weeksOf(month).flat().map((day) => {
          const inMonth = day.startsWith(month);
          const races = byDay.get(day) || [];
          const isToday = day === now;
          return (
            <div key={day} className={`min-h-[124px] p-2 ${inMonth ? "bg-white" : "bg-[#FAFAF8]"} ${day < now && inMonth && !races.some((r) => r.result) ? "[&_ul]:opacity-55" : ""}`}>
              <p className="flex items-center justify-between px-0.5">
                <span className={`grid h-7 min-w-7 place-items-center rounded-full text-[14px] font-bold tabular-nums ${isToday ? "bg-navy px-1 text-white" : inMonth ? "text-ink" : "text-[#C5CAD3]"}`}>
                  {Number(day.slice(8))}
                </span>
                {races.length > 0 && inMonth && <span className="text-[11.5px] text-[#5B6B85]">{races.length} {races.length === 1 ? "race" : "races"}</span>}
              </p>
              {inMonth && races.length > 0 && (
                <>
                  <ul className="mt-1 space-y-0.5">
                    {races.slice(0, PER_CELL).map((r, i) => (
                      <RaceLine key={`${r.race}-${i}`} r={r} id={ids.get(r)!} showCountry={showCountry} />
                    ))}
                  </ul>
                  {races.length > PER_CELL && (
                    <details className="mt-1">
                      <summary className="cursor-pointer list-none px-1.5 text-[12px] font-semibold text-blue hover:underline [&::-webkit-details-marker]:hidden">+{races.length - PER_CELL} more</summary>
                      <ul className="mt-0.5 space-y-0.5">
                        {races.slice(PER_CELL).map((r, i) => (
                          <RaceLine key={`${r.race}-m${i}`} r={r} id={ids.get(r)!} showCountry={showCountry} />
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Agenda({ month, byDay, ids, now, showCountry }: { month: string; byDay: Map<string, Race[]>; ids: Map<Race, string>; now: string; showCountry: boolean }) {
  const days = [...byDay.keys()].filter((d) => d.startsWith(month)).sort();
  return (
    <ol className="flex flex-col gap-3 md:hidden">
      {days.map((day) => (
        <li key={day} className={`overflow-hidden rounded-[14px] border bg-white ${day === now ? "border-navy" : "border-line"} ${day < now && !byDay.get(day)!.some((r) => r.result) ? "opacity-60" : ""}`}>
          <p className={`px-4 py-2.5 text-[15px] font-semibold ${day === now ? "bg-navy text-white" : "bg-[#F4F6FA] text-navy"}`}>
            {dayLabel(day)}{day === now ? " · Today" : ""}
          </p>
          <ul className="divide-y divide-line">
            {byDay.get(day)!.map((r, i) => (
              <li key={`${r.race}-${i}`} className={r.grade === "G1" ? "bg-[#FBF3E0]" : ""}>
                <button type="button" popoverTarget={ids.get(r)} aria-haspopup="dialog" className={`flex gap-2.5 px-4 py-2.5 ${OPENS}`}>
                  <Grade grade={r.grade} />
                  <span className="min-w-0">
                    <span className="race block text-[15px] font-semibold leading-snug text-ink">{r.race}</span>
                    <span className="block text-[13px] text-[#5B6B85]">
                      {r.track}
                      {showCountry ? `, ${COUNTRY_NAMES[r.country]}` : ""} · {formatStakes(r)}
                    </span>
                    <Winner r={r} className="mt-0.5 text-[14px]" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export default async function RaceCalendar({ scope, searchParams }: { scope: Scope; searchParams: SearchParams }) {
  const meta = SCOPES.find((s) => s.scope === scope)!;
  const all = racesFor(scope, scope === "AU" || scope === "INTL" ? await getNewsroomRaces() : null);
  const opts = options(all);
  const f = parseFilters(searchParams);
  const now = today();
  const one = (k: string) => {
    const v = searchParams[k];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const display: "calendar" | "list" = one("display") === "list" ? "list" : "calendar";
  const showCountry = scope === "INTL";
  const showRegion = opts.regions.length > 1;

  // Calendar: one month at a time (the month filter, else this month), past
  // days included. List: the usual upcoming / whole-season filter.
  const thisMonth = now.slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(f.month) ? f.month : thisMonth;
  const rows = display === "calendar" ? applyFilters(all, { ...f, view: "all", month }, now) : applyFilters(all, f, now);

  const byDay = new Map<string, Race[]>();
  if (display === "calendar") {
    for (const r of rows) if (r.date) byDay.set(r.date, [...(byDay.get(r.date) || []), r]);
    for (const list of byDay.values()) list.sort((a, b) => rank(a) - rank(b) || (b.stakes ?? 0) - (a.stakes ?? 0));
  }
  const tbc = display === "calendar" ? applyFilters(all, { ...f, view: "all", month: "" }, now).filter((r) => !r.date).length : 0;

  const pageParam = one("page");
  const page = Math.max(1, parseInt(pageParam || "1", 10) || 1);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  if (display === "list" && f.view === "results") rows.reverse(); // newest first
  const visible = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const showDistance = visible.some((r) => r.distance);
  const latest = latestResults(all, now);
  // Each race that can be clicked, with its pop-up.
  const ids = new Map((display === "calendar" ? rows.filter((r) => r.date) : []).map((r, i) => [r, `race-${i}`] as const));
  const groupOnes = all.filter((r) => r.grade === "G1" && r.date >= now).slice(0, 8);

  const href = (over: Record<string, string>) => {
    const q = new URLSearchParams();
    const merged: Record<string, string> = { ...f, display, ...over };
    for (const [k, v] of Object.entries(merged)) {
      if (!v || (k === "view" && v === "upcoming") || (k === "display" && v === "calendar")) continue;
      q.set(k, v);
    }
    const s = q.toString();
    return s ? `${meta.path}?${s}` : meta.path;
  };
  const filtered = Boolean(f.country || f.region || f.gait || f.grade || f.q || (display === "list" && f.month));

  const seg = (on: boolean) =>
    `flex h-10 items-center gap-2 whitespace-nowrap rounded-[9px] px-4 text-[15px] font-semibold transition ${on ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`;
  const arrow = "grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-navy hover:border-navy";

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-4 py-6">
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
              <Icon name="calendar" size={16} />Group and feature races
            </p>
            <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{meta.title}</h1>
            <p className="mt-2 max-w-[70ch] text-[16px] text-[#33415A]">
              Pacers and trotters, with dates, venues, classes and stakes{scope === "AU" || scope === "INTL" ? scope === "AU" ? ", and the first three home once each race is run" : ", and the first three home in Australia once each race is run" : ""}.
              {scope === "INTL" ? " Australia, New Zealand, the United States and Canada in one calendar." : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <nav aria-label="Calendars" className="-mx-4 flex overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
              <div className="flex w-max rounded-[12px] bg-[#EEF1F6] p-1">
                {SCOPES.map((s) => (
                  <Link key={s.scope} href={s.path} aria-current={s.scope === scope ? "page" : undefined} className={seg(s.scope === scope)}>
                    {s.label}
                  </Link>
                ))}
              </div>
            </nav>
            <nav aria-label="View" className="flex rounded-[12px] bg-[#EEF1F6] p-1">
              {(["calendar", "list"] as const).map((v) => (
                <Link key={v} href={href({ display: v, month: v === "calendar" ? month : "", page: "" })} aria-current={display === v ? "page" : undefined} className={seg(display === v)}>
                  <Icon name={v === "calendar" ? "calendar" : "list"} size={17} />{v === "calendar" ? "Calendar" : "List"}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <div className="wrap flex flex-col gap-7 py-7">
        {groupOnes.length > 0 && (
          <section aria-labelledby="g1">
            <h2 id="g1" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="trophy" size={22} />Next Group 1s</h2>
            <ol className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
              {groupOnes.slice(0, 4).map((r, i) => {
                const [, mm, dd] = r.date.split("-").map(Number);
                return (
                  <li key={`${r.date}-${r.race}-${i}`} className="flex w-[80%] shrink-0 snap-start gap-3 rounded-[14px] bg-navy p-4 text-white md:w-auto">
                    <span className="flex h-[58px] w-[52px] shrink-0 flex-col items-center justify-center rounded-[10px] bg-white text-navy">
                      <span className="font-display text-[24px] font-bold leading-none">{dd}</span>
                      <span className="text-[11.5px] font-semibold uppercase">{new Date(Date.UTC(2000, mm - 1, 1)).toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" })}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-start gap-1.5"><span className="mt-0.5"><Grade grade="G1" /></span><b className="text-[16px] leading-snug">{r.race}</b></span>
                      <span className="mt-1 flex items-center gap-1 text-[13px] text-white/75"><Icon name="pin" size={14} />{r.track}{showCountry ? `, ${r.country}` : ""}</span>
                      <span className="flex items-center gap-1 text-[13px] text-white/75"><Icon name="coins" size={14} />{formatStakes(r)}</span>
                      {r.last && <span className="flex items-start gap-1 text-[13px] text-white/75"><Icon name="trophy" size={14} />{r.last.year} winner: {r.last.winner}</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {latest.length > 0 && (
          <section aria-labelledby="latest">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <h2 id="latest" className="flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="list" size={22} />Latest results</h2>
              <Link href={`${meta.path}?display=list&view=results`} className="text-[14px] font-bold text-blue hover:underline">All results</Link>
            </div>
            <ol className="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-4">
              {latest.map((r, i) => (
                <li key={`${r.date}-${r.race}-${i}`} className="rounded-[14px] border border-line bg-white">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none md:min-h-[100px] items-center justify-between gap-3 rounded-[14px] p-4 hover:[&_.race]:text-blue focus-visible:outline-2 focus-visible:outline-navy [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0">
                        <span className="block text-[13px] text-[#5B6B85]">{formatRaceDate(r.date)} · {r.track}</span>
                        <span className="mt-1 flex items-start gap-1.5"><Grade grade={r.grade} /><span className="race text-[16px] font-bold leading-snug text-ink">{r.race}</span></span>
                      </span>
                      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-navy transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
                    </summary>
                    <div className="border-t border-line px-4 pb-4">
                      {r.klass && <p className="pt-3 text-[13px] text-[#5B6B85]">{r.klass}</p>}
                      <Placings r={r} />
                      <ResultDetails r={r} />
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          </section>
        )}

        <form action={meta.path} className="grid gap-3 rounded-[14px] border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.4fr)_auto] lg:items-end">
          <input type="hidden" name="display" value={display === "list" ? "list" : ""} />
          {display === "calendar" && <input type="hidden" name="month" value={month} />}
          {display === "list" && (
            <Select name="view" label="Show" value={f.view}>
              <option value="upcoming">Upcoming races</option>
              {latest.length > 0 && <option value="results">Results</option>}
              <option value="all">Whole season</option>
            </Select>
          )}
          {showCountry && (
            <Select name="country" label="Country" value={f.country}>
              <option value="">All countries</option>
              {opts.countries.map((c) => <option key={c} value={c}>{COUNTRY_NAMES[c]}</option>)}
            </Select>
          )}
          {showRegion && (
            <Select name="region" label={scope === "AU" ? "State" : "State / province"} value={f.region}>
              <option value="">All</option>
              {opts.regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          )}
          {display === "list" && (
            <Select name="month" label="Month" value={f.month}>
              <option value="">Any month</option>
              {opts.months.map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
            </Select>
          )}
          <Select name="gait" label="Gait" value={f.gait}>
            <option value="">Pace and trot</option>
            {opts.gaits.map((g) => <option key={g} value={g}>{g}</option>)}
          </Select>
          <Select name="grade" label="Grade" value={f.grade}>
            <option value="">All grades</option>
            {opts.grades.map((g) => <option key={g} value={g}>{g}</option>)}
          </Select>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[13px] text-[#5B6B85]">Race or venue</span>
            <input type="search" name="q" defaultValue={f.q} placeholder="e.g. Miracle Mile, Menangle" className="h-11 rounded-[10px] border border-line bg-white px-3 text-[15px] focus:border-navy focus:outline-none" />
          </label>
          <div className="flex items-center gap-3">
            <button className="h-11 rounded-[10px] bg-navy px-5 text-[15px] font-bold text-white hover:bg-navy-deep">Apply</button>
            {filtered && (
              <Link href={href({ country: "", region: "", gait: "", grade: "", month: display === "calendar" ? month : "", q: "" })} className="text-[14px] font-semibold text-blue hover:underline">Clear</Link>
            )}
          </div>
        </form>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {display === "calendar" ? (
              <div className="flex items-center gap-3">
                <Link href={href({ month: shift(month, -1), page: "" })} aria-label="Previous month" className={arrow}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                </Link>
                <h2 className="min-w-[200px] text-center font-display text-[30px] font-bold uppercase leading-none text-navy">{formatMonth(month)}</h2>
                <Link href={href({ month: shift(month, 1), page: "" })} aria-label="Next month" className={arrow}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                </Link>
                {month !== thisMonth && <Link href={href({ month: thisMonth, page: "" })} className="text-[14px] font-semibold text-blue hover:underline">Today</Link>}
              </div>
            ) : (
              <p className="text-[15px] text-[#33415A]" aria-live="polite">
                <b>{rows.length.toLocaleString("en-AU")}</b> {rows.length === 1 ? "race" : "races"}
                {f.view === "upcoming" ? " still to come" : f.view === "results" ? " with results" : " this season"}
                {pages > 1 && ` · page ${page} of ${pages}`}
              </p>
            )}
            {display === "calendar" && (
              <p className="flex flex-wrap items-center gap-3 text-[13.5px] text-[#5B6B85]" aria-live="polite">
                <span><b className="text-ink">{rows.filter((r) => r.date).length}</b> races</span>
                <span className="flex items-center gap-1.5"><Grade grade="G1" />Group 1</span>
                <span className="flex items-center gap-1.5"><Grade grade="G2" />Group 2</span>
                <span className="flex items-center gap-1.5"><Grade grade="G3" />Group 3</span>
              </p>
            )}
          </div>

          {display === "calendar" ? (
            byDay.size === 0 ? (
              <p className="rounded-[14px] border border-line bg-white px-5 py-10 text-center text-[15px] text-[#33415A]">
                No races in {formatMonth(month)}{filtered ? " with those filters" : ""}.{" "}
                <Link href={href({ month: shift(month, 1) })} className="font-semibold text-blue hover:underline">Next month →</Link>
              </p>
            ) : (
              <>
                <MonthGrid month={month} byDay={byDay} ids={ids} now={now} showCountry={showCountry} />
                <Agenda month={month} byDay={byDay} ids={ids} now={now} showCountry={showCountry} />
              </>
            )
          ) : rows.length === 0 ? (
            <p className="rounded-[14px] border border-line bg-white px-5 py-10 text-center text-[15px] text-[#33415A]">
              No races match those filters.{" "}
              <Link href={href({ view: "all" })} className="font-semibold text-blue hover:underline">Show the whole season</Link> or clear a filter.
            </p>
          ) : (
            <ol className="flex flex-col gap-2">
              {visible.map((r, i) => (
                <li key={`${r.date}-${r.race}-${r.klass}-${i}`} className={`grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-[12px] border p-3.5 md:grid-cols-[64px_minmax(0,1fr)_auto] ${r.grade === "G1" ? "border-[#E7C873] bg-[#FFFBF0]" : "border-line bg-white"}`}>
                  <span className="text-center leading-tight">
                    <span className="block text-[13px] text-[#5B6B85]">{r.date ? formatRaceDate(r.date).split(",")[0] : "TBC"}</span>
                    <span className="block font-display text-[22px] font-bold text-navy">{r.date ? Number(r.date.slice(8)) : "–"}</span>
                    <span className="block text-[12px] text-[#5B6B85]">{r.date ? formatMonth(r.date.slice(0, 7)).split(" ")[0].slice(0, 3) : ""}</span>
                  </span>
                  <div className="min-w-0">
                    <span className="flex items-center gap-2"><Grade grade={r.grade} /><Name r={r} className="text-[16px] font-bold text-ink" /></span>
                    <span className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-[#33415A]">
                      <span className="flex items-center gap-1"><Icon name="pin" size={14} className="text-[#5B6B85]" />{r.track}{[r.region !== "NZ" ? r.region : "", showCountry ? COUNTRY_NAMES[r.country] : ""].filter(Boolean).map((x) => `, ${x}`).join("")}</span>
                      {r.klass && <span className="flex items-center gap-1"><Icon name="list" size={14} className="text-[#5B6B85]" />{r.klass}</span>}
                      {r.gait && <span className="flex items-center gap-1"><Icon name="bolt" size={14} className="text-[#5B6B85]" />{r.gait}</span>}
                      {showDistance && r.distance && <span className="flex items-center gap-1"><Icon name="ruler" size={14} className="text-[#5B6B85]" />{r.distance}m</span>}
                      {r.rescheduled && <span className="font-semibold text-red">Rescheduled</span>}
                    </span>
                    {r.summary && <span className="mt-1.5 block text-[14px] leading-snug text-[#33415A]">{r.summary}</span>}
                    <Placings r={r} />
                    <ResultDetails r={r} />
                    {r.last && !r.result && <span className="mt-1 block text-[13px] text-[#5B6B85]">{r.last.year} winner: <b className="font-semibold text-[#33415A]">{r.last.winner}</b></span>}
                  </div>
                  <span className="col-start-2 text-[15px] font-bold tabular-nums text-navy md:col-start-auto md:text-right">{formatStakes(r)}</span>
                </li>
              ))}
            </ol>
          )}

          {display === "calendar" && tbc > 0 && (
            <p className="text-[14px] text-[#5B6B85]">
              {tbc} {tbc === 1 ? "race has" : "races have"} a date still to be confirmed.{" "}
              <Link href={href({ display: "list", view: "all", month: "" })} className="font-semibold text-blue hover:underline">See the list</Link>
            </p>
          )}

          {display === "list" && pages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-between text-[15px] font-semibold">
              {page > 1 ? <Link href={href({ page: String(page - 1) })} className="text-blue hover:underline">← {f.view === "results" ? "Later" : "Earlier"}</Link> : <span />}
              {page < pages ? <Link href={href({ page: String(page + 1) })} className="text-blue hover:underline">{f.view === "results" ? "Earlier" : "Later"} →</Link> : <span />}
            </nav>
          )}

          <p className="text-[13px] leading-relaxed text-[#5B6B85]">
            Stakes are shown in {meta.currency}. Dates and conditions are set by each racing authority and can change, so confirm with the club before travelling.
          </p>
        </section>
      </div>
      {[...ids].map(([r, id]) => <Summary key={id} r={r} id={id} />)}
    </div>
  );
}

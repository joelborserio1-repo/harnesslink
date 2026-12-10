import Link from "next/link";
import RacingBar from "@/components/racing/RacingBar";
import Silk from "@/components/racing/Silk";
import Icon from "@/components/racing/icons";
import { RaceFacts, ReplayMark, favourite, isAhead, priceOf, startsIn, trackColour, winnerOf } from "@/components/racing/raceBits";
import { firstToRun, isResult, meetingHref, nameCase, placings } from "@/components/racing/board";
import { getMeetingsOn, getRaces, getRacingDays, type Meeting, type RaceDetail, type RaceSummary } from "@/lib/harnesslink";
import { COUNTRY, dayHref, raceTime, todayIn, youtubeId, type RacingCountry, type RacingView } from "@/lib/racingLinks";

// /fields/ and /results/ for Australia and New Zealand, as one race day told in
// time order: what's up next (or just in), a meeting picker, then every race
// on a timeline, each with its details as icons and the favourite or the
// winner beside it. Fields run earliest first; results latest first.

type Row = { r: RaceSummary; m: Meeting; colour: string; d?: RaceDetail };

export default async function DayBoard({ country, view, asked, meeting }: { country: RacingCountry; view: RacingView; asked?: string; meeting?: string }) {
  const c = COUNTRY[country];
  const today = todayIn(c.tz);
  const days = (await getRacingDays(c.code)).map((d) => d.date).sort();

  const valid = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
  const date =
    valid ??
    (days.includes(today)
      ? today
      : view === "fields"
        ? (days.find((d) => d > today) ?? days.at(-1))
        : ([...days].reverse().find((d) => d < today) ?? days[0])) ??
    today;

  const meetings = await getMeetingsOn(c.code, date);
  const ids = meetings.flatMap((m) => m.races.map((r) => r.id));
  const details = await getRaces(ids, view === "results");
  const colourOf = new Map(meetings.map((m, i) => [m.id, trackColour(i)]));
  const picked = meetings.find((m) => String(m.id) === meeting) ?? null;

  const tz = c.tz;
  const all: Row[] = meetings.flatMap((m) => m.races.map((r) => ({ r, m, colour: colourOf.get(m.id)!, d: details.get(r.id) })));
  const allRun = all.length > 0 && all.every((x) => isResult(x.r));
  const ranAlready = view === "fields" && !allRun ? all.filter((x) => (!picked || x.m.id === picked.id) && isResult(x.r)).length : 0;
  const t = (x: Row) => (x.r.start_time ? Date.parse(x.r.start_time) : 0);
  const shown = all
    .filter((x) => !picked || x.m.id === picked.id)
    .filter((x) => (view === "fields" ? !isResult(x.r) || allRun : isResult(x.r)))
    .sort((a, b) => (view === "results" ? t(b) - t(a) : t(a) - t(b)));
  const nextId = firstToRun(meetings)?.id ?? null;
  const highlight =
    view === "fields"
      ? all.filter((x) => !isResult(x.r) && isAhead(x.r.start_time)).sort((a, b) => t(a) - t(b)).slice(0, 3)
      : all.filter((x) => isResult(x.r)).sort((a, b) => t(b) - t(a)).slice(0, 3);
  const waiting = view === "results" ? all.filter((x) => !isResult(x.r)).length : 0;

  // Group the timeline by the hour, in the country's clock.
  const hourOf = (x: Row) =>
    x.r.start_time ? new Date(x.r.start_time).toLocaleTimeString("en-AU", { hour: "numeric", hour12: true, timeZone: c.tz }).replace(" ", "").toLowerCase() : "Time TBC";
  const hours: { h: string; rows: Row[] }[] = [];
  for (const x of shown) {
    const h = hourOf(x);
    if (hours.at(-1)?.h !== h) hours.push({ h, rows: [] });
    hours.at(-1)!.rows.push(x);
  }

  const base = (m?: number) => `${dayHref(country, view, date)}${m ? `&m=${m}` : ""}`;

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <RacingBar country={country} view={view} date={date} days={days.includes(date) ? days : [...days, date].sort()} today={today} />

      <div className="wrap flex flex-col gap-7 py-7">
        {meetings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[14px] bg-white px-6 py-14 text-center">
            <Icon name="calendar" size={40} className="text-navy" />
            <p className="font-display text-[24px] font-bold uppercase text-navy">No {c.name} harness meetings on this day</p>
            <p className="text-[15px] text-muted">Use the dates above to move to the nearest racing day.</p>
          </div>
        ) : (
          <>
            {highlight.length > 0 && (
              <section aria-labelledby="hl">
                <h2 id="hl" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy">
                  <Icon name={view === "fields" ? "clock" : "podium"} size={24} /> {view === "fields" ? "Up next" : "Just in"}
                </h2>
                <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
                  {highlight.map((x) => <Spotlight key={x.r.id} x={x} view={view} tz={tz} />)}
                </div>
              </section>
            )}

            <nav aria-label="Meetings" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              <Link href={base()} aria-current={!picked ? "true" : undefined}
                className={`flex min-h-[56px] shrink-0 items-center gap-2 rounded-[12px] border px-4 ${!picked ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-navy"}`}>
                <Icon name="list" size={20} />
                <span className="leading-tight"><b className="block text-[15px]">All meetings</b><span className="text-[12.5px] opacity-75">{meetings.length} tracks · {all.length} races</span></span>
              </Link>
              {meetings.map((m) => {
                const run = m.races.filter(isResult).length;
                const on = picked?.id === m.id;
                return (
                  <Link key={m.id} href={base(m.id)} aria-current={on ? "true" : undefined}
                    className={`flex min-h-[56px] shrink-0 items-center gap-2.5 rounded-[12px] border px-4 ${on ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-navy"}`}>
                    <span aria-hidden="true" className="h-8 w-1.5 rounded-full" style={{ background: colourOf.get(m.id) }} />
                    <span className="leading-tight">
                      <b className="block text-[15px]">{m.venue}</b>
                      <span className="flex items-center gap-1.5 text-[12.5px] opacity-75">
                        {run}/{m.races.length} run
                        <span className="inline-block h-1.5 w-12 overflow-hidden rounded-full bg-current/20"><span className="block h-full bg-current" style={{ width: `${(run / m.races.length) * 100}%` }} /></span>
                      </span>
                    </span>
                  </Link>
                );
              })}
            </nav>

            {picked && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-white px-4 py-3">
                <span className="flex items-center gap-2 text-[15px]"><Icon name="pin" className="text-navy" /> <b>{picked.venue}</b> · {picked.races.length} races</span>
                <Link href={meetingHref(view, picked.id)} className="flex items-center gap-1.5 text-[15px] font-bold text-blue hover:underline">
                  Open the full {view === "fields" ? "fields" : "results"} <Icon name="arrow" size={16} />
                </Link>
              </div>
            )}

            <section aria-label="Race day timeline" className="flex flex-col gap-5">
              {ranAlready > 0 && (
                <Link href={dayHref(country, "results", date)} className="flex items-center gap-2 rounded-[12px] bg-[#E7F3EC] px-4 py-3 text-[14.5px] font-semibold text-[#155C34] hover:underline">
                  <Icon name="podium" size={18} />{ranAlready} {ranAlready === 1 ? "race has" : "races have"} already run · see results <Icon name="arrow" size={15} />
                </Link>
              )}
              {meetings.some((m) => m.timezone !== tz) && <p className="flex items-center gap-2 text-[13px] text-muted"><Icon name="clock" size={15} />All times {c.code === "NZ" ? "New Zealand" : "Sydney"} time. Track-local time shown under each race where it differs.</p>}
              {hours.length === 0 && (
                <p className="rounded-[12px] bg-white px-5 py-8 text-center text-[15px] text-muted">
                  {view === "results" ? "No results yet on this day." : "No races to show."}
                </p>
              )}
              {hours.map(({ h, rows }) => (
                <div key={h} className="grid gap-2 sm:grid-cols-[72px_minmax(0,1fr)]">
                  <h3 className="font-display text-[22px] font-bold uppercase leading-none text-navy sm:sticky sm:top-4 sm:self-start sm:pt-4">{h}</h3>
                  <ol className="flex flex-col gap-2">
                    {rows.map((x) => <TimelineRow key={x.r.id} x={x} view={view} isNext={x.r.id === nextId} tz={tz} />)}
                  </ol>
                </div>
              ))}
              {waiting > 0 && (
                <p className="flex items-center gap-2 text-[14px] text-muted"><Icon name="clock" size={16} /> {waiting} more {waiting === 1 ? "race" : "races"} still to run or awaiting results. <Link href={dayHref(country, "fields", date)} className="font-semibold text-blue hover:underline">See fields</Link></p>
              )}
            </section>

            <p className="text-[12px] text-muted">Fields and results from HRA, HRNZ and TAB, stored by HarnessLink. Prices are TAB fixed odds and can change. Gamble responsibly.</p>
          </>
        )}
      </div>
    </div>
  );
}

function Spotlight({ x, view, tz }: { x: Row; view: RacingView; tz: string }) {
  const { r, m, d } = x;
  const fav = favourite(d);
  const win = winnerOf(d);
  const href = meetingHref(view === "results" ? "results" : "fields", m.id, r.race_number);
  return (
    <Link href={href} className="group flex w-[84%] shrink-0 snap-start flex-col gap-3 overflow-hidden rounded-[14px] bg-navy p-4 text-white hover:bg-[#0E2A70] md:w-auto">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><span aria-hidden="true" className="h-4 w-1.5 rounded-full" style={{ background: x.colour }} />{m.venue} · R{r.race_number}</span>
        <span className="font-display text-[22px] font-bold leading-none">
          {view === "fields" ? (startsIn(r.start_time) ?? raceTime(r.start_time, tz)) : raceTime(r.start_time, tz)}
        </span>
      </span>
      <span className="truncate text-[14px] text-white/75">{r.name ?? `Race ${r.race_number}`}</span>
      {view === "fields" ? (
        fav ? (
          <span className="flex items-center gap-3 rounded-[10px] bg-white/10 p-2.5">
            <span className="grid h-12 w-11 place-items-center rounded-[8px] bg-white"><Silk path={fav.colours_image} size={30} title={fav.colours} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[12px] text-white/65">Favourite</span><b className="block truncate text-[15px] uppercase">{fav.saddlecloth}. {fav.horse_name}</b></span>
            <span className="rounded-[8px] bg-white px-2.5 py-1.5 font-bold tabular-nums text-navy">{priceOf(fav)}</span>
          </span>
        ) : <span className="text-[13px] text-white/65">Market not open yet</span>
      ) : win ? (
        <span className="flex items-center gap-3 rounded-[10px] bg-white/10 p-2.5">
          <span className="grid h-12 w-11 place-items-center rounded-[8px] bg-white"><Silk path={win.colours_image} size={30} title={win.colours} /></span>
          <span className="min-w-0 flex-1"><span className="block text-[12px] text-white/65">Winner · {nameCase(win.driver_name)}</span><b className="block truncate text-[15px] uppercase">{win.saddlecloth}. {win.horse_name}</b></span>
          {youtubeId(d?.video_url) && <Icon name="play" size={26} label="Replay" />}
        </span>
      ) : null}
    </Link>
  );
}

function TimelineRow({ x, view, isNext, tz }: { x: Row; view: RacingView; isNext: boolean; tz: string }) {
  const { r, m, d } = x;
  const res = isResult(r);
  const fav = !res ? favourite(d) : undefined;
  const win = res ? winnerOf(d) : undefined;
  const soon = !res ? startsIn(r.start_time) : null;
  return (
    <li>
      <Link href={meetingHref(res && view === "results" ? "results" : res ? "results" : "fields", m.id, r.race_number)}
        className={`group grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-[12px] border bg-white p-3.5 transition hover:border-navy md:grid-cols-[72px_minmax(0,1fr)_minmax(0,300px)] ${isNext ? "border-[#D9A53A] ring-2 ring-[#D9A53A]/40" : "border-line"}`}>
        <span className="flex flex-col items-center gap-0.5 border-r-[3px] pr-3 text-center" style={{ borderColor: x.colour }}>
          <span className="font-display text-[20px] font-bold leading-none tabular-nums text-ink">{raceTime(r.start_time, tz)}</span>
          {m.timezone !== tz && <span className="text-[11px] tabular-nums text-muted">{raceTime(r.start_time, m.timezone)} local</span>}
          <span className={`text-[12px] font-semibold ${isNext ? "text-[#8A651A]" : res ? "text-[#1E7B45]" : "text-muted"}`}>{isNext ? `Next ${soon ?? ""}` : res ? "Result" : (soon ?? "")}</span>
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline gap-2">
            <b className="text-[16px] text-navy">{m.venue} R{r.race_number}</b>
            <span className="truncate text-[14px] text-[#33415A] group-hover:text-blue">{r.name ?? ""}</span>
          </span>
          <span className="mt-1 block"><RaceFacts r={r} compact /></span>
        </span>
        <span className="col-span-2 flex items-center gap-3 border-t border-line pt-3 md:col-span-1 md:border-t-0 md:border-l md:pl-4 md:pt-0">
          {win ? (
            <>
              <Silk path={win.colours_image} size={28} title={win.colours} />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] text-muted">Winner · placings {placings(d)?.replaceAll(",", "-")}</span>
                <b className="block truncate text-[15px] uppercase text-ink">{win.saddlecloth}. {win.horse_name}</b>
              </span>
              {priceOf(win) && <span className="text-[14px] font-bold tabular-nums text-navy">{priceOf(win)}</span>}
              {youtubeId(d?.video_url) && <ReplayMark />}
            </>
          ) : fav ? (
            <>
              <Silk path={fav.colours_image} size={28} title={fav.colours} />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] text-muted">Favourite</span>
                <b className="block truncate text-[15px] uppercase text-ink">{fav.saddlecloth}. {fav.horse_name}</b>
              </span>
              <span className="rounded-[8px] bg-[#E8ECF4] px-2.5 py-1 text-[15px] font-bold tabular-nums text-navy">{priceOf(fav)}</span>
            </>
          ) : (
            <span className="flex items-center gap-2 text-[13.5px] text-muted"><Icon name="list" size={16} /> {res ? "Result published soon" : "View the field"}</span>
          )}
          <Icon name="arrow" size={18} className="text-[#9AA3B2] group-hover:text-navy" />
        </span>
      </Link>
    </li>
  );
}

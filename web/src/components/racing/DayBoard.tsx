import MeetingIndex from "@/components/racing/MeetingIndex";
import Link from "@/components/HoverLink";
import RacingBar from "@/components/racing/RacingBar";
import { SkyIcon } from "@/components/analysis/RaceWeather";
import { listTracks } from "@/lib/api";
import { sky, trackWeather } from "@/lib/trackWeather";
import Silk from "@/components/racing/Silk";
import Icon from "@/components/racing/icons";
import { RaceFacts, ReplayMark, favourite, isAhead, priceOf, startsIn, winnerOf } from "@/components/racing/raceBits";
import { up } from "@/lib/runnerForm";
import FeatureStrip from "@/components/racing/FeatureStrip";
import { ordinal, raceClock } from "@/lib/racingLinks";
import type { TrackPage } from "@/lib/api";
import { finishOrder, firstToRun, isResult, margin, meetingHref, nameCase, placings, stateOf } from "@/components/racing/board";
import { getMeetingsOn, getRaces, getRacingDays, type Meeting, type RaceDetail, type RaceSummary } from "@/lib/harnesslink";
import { COUNTRY, raceTime, stripDays, todayIn, youtubeId, type RacingCountry, type RacingView } from "@/lib/racingLinks";

// /fields/ and /results/ for Australia and New Zealand, as one race day told in
// time order: what's up next (or just in), a meeting picker, then every race
// on a timeline, each with its details as icons and the favourite or the
// winner beside it. Fields run earliest first; results latest first.

type Row = { r: RaceSummary; m: Meeting; d?: RaceDetail };

// "Tamworth NSW": the state from the meeting's time zone (Australia), or NZ.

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
  const tracks = await listTracks().catch(() => [] as TrackPage[]);
  const [details, weather] = await Promise.all([getRaces(ids, view === "results"), meetingWeather(meetings, date, tracks)]);
  const tz = c.tz;
  const all: Row[] = meetings.flatMap((m) => m.races.map((r) => ({ r, m, d: details.get(r.id) })));
  const t = (x: Row) => (x.r.start_time ? Date.parse(x.r.start_time) : 0);
  const nextId = firstToRun(meetings)?.id ?? null;
  const highlight =
    view === "fields"
      ? all.filter((x) => !isResult(x.r) && isAhead(x.r.start_time)).sort((a, b) => t(a) - t(b)).slice(0, 3)
      : all.filter((x) => isResult(x.r)).sort((a, b) => t(b) - t(a)).slice(0, 3);

  // Meetings all start closed; only one asked for by link (?m=) opens.
  const picked = meetings.find((m) => String(m.id) === meeting);


  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <RacingBar country={country} view={view} date={date} days={stripDays(days, today, date)} today={today} />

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

            <section aria-labelledby="mt" className="flex flex-col gap-2.5">
              <h2 id="mt" className="mb-1 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="pin" size={24} />Meetings</h2>
              {meetings.map((m) => {
                const run = m.races.filter(isResult).length;
                const nx = m.races.find((r) => !isResult(r));
                const first = m.races[0], last = m.races.at(-1);
                const rows = all.filter((x) => x.m.id === m.id).sort((a, b) => a.r.race_number - b.r.race_number);
                return (
                  <details key={m.id} id={`m${m.id}`} open={picked?.id === m.id} className="group scroll-mt-4 overflow-hidden rounded-[14px] border border-line bg-white open:border-navy">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3.5 sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span className="flex min-w-[150px] items-center gap-2.5">
                        <b className="font-display text-[24px] uppercase leading-none text-navy">{m.venue}</b>
                        {stateOf(m) && <span className="font-display text-[18px] font-bold uppercase leading-none text-[#5B6B85]">{stateOf(m)}</span>}
                      </span>
                      <span className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-[#5B6B85]">
                        <span className="flex items-center gap-1.5"><Icon name="list" size={15} />{m.races.length} races</span>
                        {first?.start_time && <span className="flex items-center gap-1.5"><Icon name="clock" size={15} />{raceTime(first.start_time, m.timezone)}–{raceTime(last?.start_time ?? null, m.timezone)}</span>}
                      </span>
                      <span className="ml-auto flex items-center gap-3">
                        <Wx w={weather.get(m.id)} />
                        <span className={`text-[14px] font-semibold tabular-nums ${nx?.id === nextId ? "text-[#8A651A]" : "text-[#33415A]"}`}>
                          {run === m.races.length ? "All run" : nx ? `Next R${nx.race_number} · ${startsIn(nx.start_time) ?? raceTime(nx.start_time, m.timezone)}` : `${run}/${m.races.length}`}
                        </span>
                        <svg viewBox="0 0 24 24" className="h-6 w-6 text-navy transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                      </span>
                    </summary>
                    <ol className="flex flex-col gap-2 border-t border-line bg-[#F4F6FA] p-2.5 sm:p-3">
                      {rows.map((x) => <TimelineRow key={x.r.id} x={x} view={view} isNext={x.r.id === nextId} tz={x.m.timezone} />)}
                    </ol>
                    <div className="border-t border-line p-2.5"><MeetingIndex meeting={m} details={details} view={view} /></div>
                    <Link href={meetingHref(view, m.id)} className="flex items-center justify-center gap-1.5 border-t border-line py-3 text-[14.5px] font-bold text-blue hover:bg-[#F4F6FA]">
                      Full {view === "fields" ? "fields" : "results"} for {m.venue} <Icon name="arrow" size={16} />
                    </Link>
                  </details>
                );
              })}
            </section>

            <FeatureStrip tracks={tracks} />

            <p className="text-[12px] text-muted">Fields and results from HRA, HRNZ and TAB, stored by Harnesslink. Prices are TAB fixed odds and can change. Gamble responsibly.</p>
          </>
        )}
      </div>
    </div>
  );
}

const MEDAL = ["bg-[#D9A53A] text-[#1d1500]", "bg-[#B8C0CC] text-[#1F2937]", "bg-[#C08457] text-white"];
const top3 = (d: RaceDetail | undefined) => (d?.entries ?? []).filter((e) => e.position && e.position <= 3).sort((a, b) => a.position! - b.position!);
const runners = (x: Row) => x.d?.entries.filter((e) => !e.scratched).length || x.r.starters || 0;

function Spotlight({ x, view, tz }: { x: Row; view: RacingView; tz: string }) {
  const { r, m, d } = x;
  const fav = favourite(d);
  const win = winnerOf(d);
  const href = meetingHref(view === "results" ? "results" : "fields", m.id, r.race_number);
  return (
    <Link href={href} className="group flex w-[84%] shrink-0 snap-start flex-col gap-3 overflow-hidden rounded-[14px] bg-navy p-4 text-white hover:bg-[#0E2A70] md:w-auto">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[15px] font-semibold">{m.venue} {stateOf(m)} · R{r.race_number}</span>
        <span className="font-display text-[22px] font-bold leading-none">
          {view === "fields" ? (startsIn(r.start_time) ?? raceTime(r.start_time, tz)) : raceTime(r.start_time, tz)}
        </span>
      </span>
      <span className="truncate text-[14px] text-white/75">{r.name ?? `Race ${r.race_number}`}</span>
      <span className="flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] font-semibold text-white/90">
        {r.distance_m && <span className="flex items-center gap-1.5"><Icon name="ruler" size={15} />{r.distance_m}m</span>}
        {runners(x) > 0 && <span className="flex items-center gap-1.5"><Icon name="users" size={15} />{runners(x)} runners</span>}
        {r.start_type && <span className="flex items-center gap-1.5"><Icon name={/stand|ss/i.test(r.start_type) ? "flag" : "car"} size={15} />{/stand|ss/i.test(r.start_type) ? "Standing" : "Mobile"}</span>}
      </span>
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
  // Margins are from the winner: metres in Australia (RISE), lengths in New Zealand.
  const unit: "m" | "L" = m.country === "NZ" ? "L" : "m";
  const after = res ? finishOrder(d?.entries ?? []).filter((e) => e.position && e.position > 3) : [];
  return (
    <li>
      <Link href={meetingHref(res && view === "results" ? "results" : res ? "results" : "fields", m.id, r.race_number)}
        className={`group grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-[12px] border bg-white p-3.5 transition hover:border-navy md:grid-cols-[72px_minmax(0,1fr)_minmax(0,300px)] ${isNext ? "border-[#D9A53A] ring-2 ring-[#D9A53A]/40" : "border-line"}`}>
        <span className="flex flex-col items-center gap-0.5 border-r border-line pr-3 text-center">
          <span className="font-display text-[20px] font-bold leading-none tabular-nums text-ink">{raceTime(r.start_time, tz)}</span>
          {m.timezone !== tz && <span className="text-[11px] tabular-nums text-muted">{raceTime(r.start_time, m.timezone)} local</span>}
          <span className={`text-[12px] font-semibold ${isNext ? "text-[#8A651A]" : res ? "text-[#1E7B45]" : "text-muted"}`}>{isNext ? `Next ${soon ?? ""}` : res ? "Result" : (soon ?? "")}</span>
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline gap-2">
            <b className="text-[16px] text-navy">R{r.race_number}</b>
            <span className="truncate text-[14px] text-[#33415A] group-hover:text-blue">{r.name ?? ""}</span>
          </span>
          <span className="mt-1 block"><RaceFacts r={r} compact /></span>
        </span>
        {win && view === "results" ? (
          <span className="col-span-2 border-t border-line pt-3 md:col-span-3">
            <ol className="grid gap-2 sm:grid-cols-3">
              {top3(d).map((e) => {
                // Breeding comes on the race details themselves: no extra lookups.
                const breeding = [up(e.sire), up(e.dam)].filter(Boolean).join(" × ");
                return (
                  <li key={e.horse_id} className="flex min-w-0 items-start gap-2.5 rounded-[10px] bg-[#F4F6FA] p-2.5">
                    <span className={`grid h-7 min-w-9 shrink-0 place-items-center rounded-full px-1.5 text-[12.5px] font-bold ${MEDAL[(e.position ?? 1) - 1]}`}>{ordinal(e.position!)}</span>
                    <span className="min-w-0">
                      <b className="flex items-center gap-1.5 text-[14.5px] uppercase text-ink"><Silk path={e.colours_image} size={18} title={e.colours} /><span className="truncate">{e.saddlecloth}. {e.horse_name}</span></b>
                      {breeding && <span className="block truncate text-[12.5px] text-[#5B6B85]" title="Sire × dam">{breeding}</span>}
                      <span className="block text-[12px] text-[#5B6B85]">{nameCase(e.driver_name)}{priceOf(e) ? ` · ${priceOf(e)}` : ""}</span>
                      {(e.position! > 1 && margin(e.margin_lengths, unit)) || raceClock(e.mile_rate) ? (
                        <span className="block text-[12px] tabular-nums text-[#33415A]">
                          {e.position! > 1 && margin(e.margin_lengths, unit) && <b className="font-semibold">{margin(e.margin_lengths, unit)} from winner</b>}
                          {e.position! > 1 && margin(e.margin_lengths, unit) && raceClock(e.mile_rate) && " · "}
                          {raceClock(e.mile_rate) && <>MR {raceClock(e.mile_rate)}</>}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>
            {after.length > 0 && (
              <ol className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] leading-snug text-[#33415A]" aria-label="Rest of the field">
                {after.map((e) => (
                  <li key={e.horse_id} className="whitespace-nowrap">
                    <b className="tabular-nums text-ink">{ordinal(e.position!)}</b> {e.saddlecloth}. {e.horse_name}
                    {margin(e.margin_lengths, unit) && <span className="tabular-nums text-[#5B6B85]"> {margin(e.margin_lengths, unit)}</span>}
                  </li>
                ))}
              </ol>
            )}
            <span className="mt-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[13.5px]">
              {raceClock(d?.mile_rate) && <span className="mr-auto tabular-nums text-[#33415A]">Mile rate <b>{raceClock(d?.mile_rate)}</b>{raceClock(d?.win_time) && <> · Time <b>{raceClock(d?.win_time)}</b></>}</span>}
              <span className="flex items-center gap-1.5 font-bold text-blue group-hover:underline">
              {youtubeId(d?.video_url) && <><ReplayMark /> Replay ·</>} Full results <Icon name="arrow" size={15} />
              </span>
            </span>
          </span>
        ) : (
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
        )}
      </Link>
    </li>
  );
}

type Wx = { code: number | null; temp: number | null; wind: number | null; rain: number | null };

// Weather at each meeting's track (Open-Meteo, as on the Tracks pages): now for
// today's meetings, the day's forecast for later days. Tracks are matched by the
// TAB venue names the newsroom keeps on each Track, else by Open-Meteo's place
// search on the venue's town. Fail-soft: no weather shown.
async function meetingWeather(meetings: Meeting[], date: string, tracks: TrackPage[]): Promise<Map<number, Wx>> {
  const out = new Map<number, Wx>();
  await Promise.all(
    meetings.map(async (m) => {
      const v = m.venue.trim().toLowerCase();
      const t = tracks.find((t) => t.name.toLowerCase() === v || String(t.venueNames || "").split(",").some((n) => n.trim().toLowerCase() === v));
      let lat = Number(t?.latitude), lng = Number(t?.longitude);
      if (!t || !Number.isFinite(lat) || !Number.isFinite(lng) || !(lat || lng)) {
        // No Track page (or no coordinates) for this venue: find the town with Open-Meteo's place search.
        const p = await place(m.venue, m.country);
        if (!p) return;
        [lat, lng] = p;
      }
      const w = await trackWeather(lat, lng);
      if (!w) return;
      const day = w.days.find((d) => d.date === date);
      if (date === w.days[0]?.date) out.set(m.id, { code: w.now.code, temp: w.now.temp, wind: w.now.wind, rain: day?.rainChance ?? null });
      else if (day) out.set(m.id, { code: day.code, temp: day.max, wind: day.wind, rain: day.rainChance });
    }),
  );
  return out;
}

async function place(name: string, country: string): Promise<[number, number] | null> {
  const q = new URLSearchParams({ name, count: "1", language: "en", countryCode: country === "NZ" ? "NZ" : "AU" });
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`, { next: { revalidate: 604800 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const r = (await res.json()).results?.[0];
    return r && typeof r.latitude === "number" ? [r.latitude, r.longitude] : null;
  } catch {
    return null;
  }
}

function Wx({ w }: { w: Wx | undefined }) {
  if (!w || w.temp == null) return null;
  const label = `${sky(w.code)}, ${Math.round(w.temp)} degrees${w.wind != null ? `, wind ${Math.round(w.wind)} km/h` : ""}${w.rain != null && w.rain >= 30 ? `, ${w.rain}% chance of rain` : ""}`;
  return (
    <span className="ml-1 flex items-center gap-2.5 text-[14px] font-semibold text-[#33415A]" title={label} aria-label={label} role="img">
      <span className="flex items-center gap-1"><SkyIcon code={w.code} size={26} />{Math.round(w.temp)}&deg;</span>
      {w.wind != null && (
        <span className="flex items-center gap-1 font-normal text-[#5B6B85]">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          {Math.round(w.wind)} km/h
        </span>
      )}
      {w.rain != null && w.rain >= 30 && (
        <span className="flex items-center gap-1 font-normal text-[#1A4BB5]">
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" fill="currentColor" /></svg>
          {w.rain}%
        </span>
      )}
    </span>
  );
}

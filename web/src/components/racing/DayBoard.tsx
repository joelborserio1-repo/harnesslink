import Link from "next/link";
import RacingBar from "@/components/racing/RacingBar";
import Silk from "@/components/racing/Silk";
import { firstToRun, isResult, meetingHref, placings } from "@/components/racing/board";
import { getMeetingsOn, getRaceBoard, getRaces, getRacingDays, type BoardRace, type Meeting, type RaceDetail } from "@/lib/harnesslink";
import { COUNTRY, dayLabel, raceTime, todayIn, youtubeId, type RacingCountry, type RacingView } from "@/lib/racingLinks";

// /fields/ and /results/ for Australia and New Zealand: one racing day, every
// meeting as a row of race boxes (start times for fields, the first three home
// for results), each opening the meeting page at that race. Next to go and the
// latest results down the side.
export default async function DayBoard({ country, view, asked }: { country: RacingCountry; view: RacingView; asked?: string }) {
  const c = COUNTRY[country];
  const today = todayIn(c.tz);
  const days = (await getRacingDays(c.code)).map((d) => d.date).sort();

  const valid = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
  // Default: today if there's racing, else the next racing day (fields) or the last one (results).
  const date =
    valid ??
    (days.includes(today)
      ? today
      : view === "fields"
        ? (days.find((d) => d > today) ?? days.at(-1))
        : ([...days].reverse().find((d) => d < today) ?? days[0])) ??
    today;

  const [meetings, board] = await Promise.all([getMeetingsOn(c.code, date), getRaceBoard()]);
  const resulted = meetings.flatMap((m) => m.races.filter(isResult).map((r) => r.id));
  const details = view === "results" ? await getRaces(resulted, true) : new Map<number, RaceDetail>();
  const nextId = firstToRun(meetings)?.id ?? null;
  const cols = Math.max(...meetings.map((m) => m.races.at(-1)?.race_number ?? 0), 1);

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <RacingBar country={country} view={view} date={date} days={days.includes(date) ? days : [...days, date].sort()} today={today} />
      <div className="wrap grid gap-6 py-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 rounded-[10px] border border-line bg-white p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[26px] font-bold uppercase tracking-[0.03em] text-navy">
              {dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}
            </h2>
            <p className="text-[13px] text-muted">
              {meetings.length} {meetings.length === 1 ? "meeting" : "meetings"} ·{" "}
              {view === "fields" ? "times are local to each track" : "first, second and third · tap a race for the full result"}
            </p>
          </div>

          {meetings.length === 0 ? (
            <div className="rounded-md bg-mist px-6 py-14 text-center">
              <p className="font-display text-[22px] font-bold uppercase text-navy">No {c.name} harness meetings on this day</p>
              <p className="mt-2 text-sm text-muted">Use the dates above to move to the nearest racing day.</p>
            </div>
          ) : (
            <ol className="divide-y divide-line">
              {meetings.map((m) => (
                <MeetingRow key={m.id} m={m} view={view} cols={cols} details={details} nextId={nextId} />
              ))}
            </ol>
          )}
          <p className="mt-5 text-[12px] text-muted">
            Fields and results from HRNZ and TAB, stored by HarnessLink. Odds are TAB fixed odds and can change. Gamble responsibly.
          </p>
        </section>

        <aside className="flex flex-col gap-6">
          <SideList title="Next to go" races={board?.next ?? []} view="fields" empty="No more races today." />
          <SideList title="Latest results" races={board?.results ?? []} view="results" empty="No results yet today." />
        </aside>
      </div>
    </div>
  );
}

function MeetingRow({ m, view, cols, details, nextId }: { m: Meeting; view: RacingView; cols: number; details: Map<number, RaceDetail>; nextId: number | null }) {
  const done = m.races.filter(isResult).length;
  const byNo = new Map(m.races.map((r) => [r.race_number, r]));
  return (
    <li className="flex flex-col gap-3 py-4 md:flex-row md:items-center">
      <Link href={meetingHref(view, m.id)} className="group flex shrink-0 items-center gap-3 md:w-[190px]">
        <span aria-hidden="true" className="h-10 w-1 rounded-full bg-navy" />
        <span className="min-w-0">
          <span className="block truncate font-display text-[20px] font-bold uppercase leading-tight text-ink group-hover:text-blue">{m.venue}</span>
          <span className="block text-[12.5px] text-muted">
            {m.races.length} races{done ? ` · ${done} resulted` : ""}
          </span>
        </span>
      </Link>
      <div className="grid flex-1 grid-cols-5 gap-1.5 sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))]" style={{ ["--cols" as string]: Math.min(cols, 12) }}>
        {Array.from({ length: cols }, (_, i) => {
          const r = byNo.get(i + 1);
          if (!r) return <span key={i} className="hidden sm:block" />;
          const res = isResult(r);
          const d = details.get(r.id);
          const isNext = r.id === nextId;
          const label = view === "results" ? (res ? (placings(d) ?? "Result") : raceTime(r.start_time, m.timezone)) : res ? "Result" : raceTime(r.start_time, m.timezone);
          return (
            <Link
              key={r.id}
              href={meetingHref(res && view === "results" ? "results" : "fields", m.id, r.race_number)}
              title={r.name ?? `Race ${r.race_number}`}
              className={`flex min-h-[52px] flex-col items-center justify-center rounded-[8px] px-1 text-center transition ${
                isNext ? "bg-amber text-[#1d1500]" : res ? "border border-line bg-mist text-navy hover:border-navy" : "border border-line text-ink hover:border-navy"
              }`}
            >
              <span className="text-[11px] font-bold text-navy/80">R{r.race_number}</span>
              <span className="text-[13.5px] font-bold tabular-nums leading-tight">{label}</span>
              {view === "results" && res && youtubeId(d?.video_url) && (
                <svg viewBox="0 0 24 24" className="mt-0.5 h-3.5 w-3.5 text-blue" fill="currentColor" aria-label="Replay">
                  <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 6 6 4-6 4z" />
                </svg>
              )}
            </Link>
          );
        })}
      </div>
    </li>
  );
}

function SideList({ title, races, view, empty }: { title: string; races: BoardRace[]; view: RacingView; empty: string }) {
  return (
    <section className="rounded-[10px] border border-line bg-white p-4">
      <h2 className="font-display text-[18px] font-bold uppercase tracking-[0.06em] text-navy">{title}</h2>
      {races.length === 0 ? (
        <p className="mt-2 text-[14px] text-muted">{empty}</p>
      ) : (
        <ol className="mt-1 divide-y divide-line">
          {races.map((r) => (
            <li key={r.id}>
              <Link href={`/racing/race/${r.id}/`} className="flex items-center gap-3 py-2.5 hover:bg-mist">
                <span className="flex w-11 shrink-0 flex-col items-center">
                  <span className={`grid h-8 w-8 place-items-center rounded-full text-[12px] font-bold text-white ${view === "fields" ? "bg-navy" : "bg-[#1E7B45]"}`}>R{r.number}</span>
                  {view === "fields" && r.startTime && <span className="mt-0.5 text-[11px] text-muted">{until(r.startTime)}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-ink">{r.venue}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {r.country}
                    {r.distance ? ` · ${r.distance}` : ""}
                    {view === "results" && r.runner ? ` · ${r.runner.number ?? ""} ${r.runner.horse}` : ""}
                  </span>
                </span>
                {r.runner?.silk && <Silk path={r.runner.silk} size={20} />}
                {r.runner?.price && (
                  <span className="min-w-[52px] rounded-[8px] bg-[#E8ECF4] py-1.5 text-center text-[14px] font-bold tabular-nums text-navy">{r.runner.price}</span>
                )}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function until(iso: string) {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (mins <= 0) return "now";
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

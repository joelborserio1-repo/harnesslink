import Link from "@/components/HoverLink";
import RacingBar from "@/components/racing/RacingBar";
import Icon from "@/components/racing/icons";
import { byNumber, meetingHref, nameCase, stateOf } from "@/components/racing/board";
import { getMeetingsOn, getRaces, getRacingDays, type Entry, type Meeting } from "@/lib/harnesslink";
import { COUNTRY, horseHref, raceTime, stripDays, todayIn, type RacingCountry } from "@/lib/racingLinks";

// /scratchings/: every scratched runner on a racing day, meeting by meeting,
// race by race. Uses the same race details as the Fields day page (cached),
// so it adds no extra load on the racing API. Meetings that the racing data
// holds twice (getMeetingsOn's twins) show once, with both records'
// scratchings combined.

type Row = { no: number; time: string; out: Entry[] };

function scratchedIn(m: Meeting, details: Map<number, { entries: Entry[] }>): Row[] {
  const all = [m, ...(m.twins ?? [])];
  return m.races
    .map((r) => {
      const seen = new Set<string>();
      const out: Entry[] = [];
      for (const mm of all) {
        const twin = mm.races.find((x) => x.race_number === r.race_number);
        for (const e of details.get(twin?.id ?? -1)?.entries ?? []) {
          const key = `${e.saddlecloth ?? ""}|${e.horse_name.toLowerCase()}`;
          if (e.scratched && !seen.has(key)) {
            seen.add(key);
            out.push(e);
          }
        }
      }
      return { no: r.race_number, time: raceTime(r.start_time, m.timezone), out: byNumber(out) };
    })
    .filter((x) => x.out.length > 0);
}

export default async function ScratchingsBoard({ country, asked }: { country: RacingCountry; asked?: string }) {
  const c = COUNTRY[country];
  const today = todayIn(c.tz);
  const days = (await getRacingDays(c.code)).map((d) => d.date).sort();
  const valid = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
  const date = valid ?? (days.includes(today) ? today : (days.find((d) => d > today) ?? days.at(-1))) ?? today;

  const meetings = await getMeetingsOn(c.code, date);
  const details = await getRaces(meetings.flatMap((m) => [m, ...(m.twins ?? [])].flatMap((x) => x.races.map((r) => r.id))));

  const board = meetings.map((m) => {
    const rows = scratchedIn(m, details);
    return { m, rows, count: rows.reduce((n, x) => n + x.out.length, 0) };
  });
  const withOut = board.filter((b) => b.count > 0);
  const clear = board.filter((b) => b.count === 0);
  const totals = {
    meetings: meetings.length,
    races: meetings.reduce((n, m) => n + m.races.length, 0),
    scratchings: board.reduce((n, b) => n + b.count, 0),
  };

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <RacingBar country={country} view="scratchings" date={date} days={stripDays(days, today, date)} today={today} />
      <div className="wrap flex flex-col gap-6 py-7">
        {meetings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[14px] bg-white px-6 py-14 text-center">
            <Icon name="calendar" size={40} className="text-navy" />
            <p className="font-display text-[24px] font-bold uppercase text-navy">No {c.name} harness meetings on this day</p>
            <p className="text-[15px] text-muted">Use the dates above to move to the nearest racing day.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-[14px] border border-line bg-white px-5 py-4">
              {([["meetings", totals.meetings], ["races", totals.races], ["scratchings", totals.scratchings]] as const).map(([label, n]) => (
                <span key={label} className="flex items-baseline gap-1.5">
                  <b className="font-display text-[32px] font-bold leading-none text-navy">{n}</b>
                  <span className="text-[15px] text-[#5B6B85]">{n === 1 ? label.replace(/s$/, "") : label}</span>
                </span>
              ))}
              {withOut.length > 1 && (
                <nav aria-label="Jump to a meeting" className="flex flex-wrap gap-1.5 lg:ml-auto">
                  {withOut.map(({ m, count }) => (
                    <a key={m.id} href={`#m${m.id}`} className="rounded-full border border-line px-3 py-1 text-[13.5px] font-semibold text-navy hover:border-navy">
                      {m.venue} <span className="tabular-nums text-[#5B6B85]">{count}</span>
                    </a>
                  ))}
                </nav>
              )}
            </div>

            {withOut.length === 0 ? (
              <p className="rounded-[14px] border border-line bg-white px-5 py-6 text-[16px] text-[#1B2A40]">No scratchings yet at {clear.map((b) => b.m.venue).join(", ")}.</p>
            ) : (
              <section aria-labelledby="sbm" className="flex flex-col gap-4">
                <h2 id="sbm" className="flex items-center gap-3 font-display text-[30px] font-bold uppercase leading-none text-navy">
                  <Icon name="pin" size={26} />
                  Scratchings by meeting
                </h2>
                {/* Columns, not a grid: each card keeps its own height, so short ones leave no gaps. */}
                <div className="gap-4 md:columns-2 xl:columns-3">
                  {withOut.map(({ m, rows, count }) => {
                    const first = m.races[0];
                    const last = m.races.at(-1);
                    return (
                      <section key={m.id} id={`m${m.id}`} className="mb-4 break-inside-avoid scroll-mt-24 overflow-hidden rounded-[14px] border border-line bg-white">
                        <header className="flex items-end justify-between gap-3 border-b border-line px-5 pb-3 pt-4">
                          <div className="min-w-0">
                            <h3 className="flex items-baseline gap-2 font-display text-[26px] font-bold uppercase leading-none text-navy">
                              <Link href={meetingHref("fields", m.id)} className="truncate hover:text-blue">{m.venue}</Link>
                              <span className="text-[16px] text-[#5B6B85]">{stateOf(m)}</span>
                            </h3>
                            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[13.5px] text-[#5B6B85]">
                              <span>{m.races.length} races</span>
                              {first?.start_time && (
                                <span className="flex items-center gap-1">
                                  <Icon name="clock" size={14} />
                                  {raceTime(first.start_time, m.timezone)}–{raceTime(last?.start_time ?? null, m.timezone)}
                                </span>
                              )}
                            </p>
                          </div>
                          <p className="shrink-0 text-right leading-none">
                            <b className="font-display text-[26px] font-bold tabular-nums text-navy">{count}</b>
                            <span className="block text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#5B6B85]">scratched</span>
                          </p>
                        </header>
                        <ol>
                          {rows.map(({ no, time, out }) => (
                            <li key={no} className="grid grid-cols-[60px_1fr] gap-3 border-b border-[#EDF1F6] px-5 py-2.5 last:border-b-0">
                              <Link href={meetingHref("fields", m.id, no)} className="leading-tight hover:underline">
                                <b className="block text-[16px] text-blue">R{no}</b>
                                <span className="text-[12.5px] tabular-nums text-[#5B6B85]">{time}</span>
                              </Link>
                              <ul className="flex flex-col gap-2">
                                {out.map((e) => (
                                  <li key={`${e.horse_id}-${e.saddlecloth}`} className="flex items-start gap-2.5">
                                    <span className="mt-px grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-[#E8ECF4] px-1 text-[12.5px] font-bold tabular-nums text-navy">{e.saddlecloth ?? "–"}</span>
                                    <span className="min-w-0 leading-tight">
                                      <Link href={horseHref(e.horse_id)} className="text-[15px] font-semibold text-[#1B2A40] hover:text-blue">
                                        {e.horse_name}
                                      </Link>
                                      {e.trainer_name && <span className="block text-[12.5px] text-[#5B6B85]">{nameCase(e.trainer_name)}</span>}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ol>
                      </section>
                    );
                  })}
                </div>
                {clear.length > 0 && (
                  <p className="text-[14.5px] text-[#5B6B85]">
                    <b className="text-[#1B2A40]">No scratchings:</b> {clear.map((b) => b.m.venue).join(", ")}.
                  </p>
                )}
              </section>
            )}
            <p className="text-[12px] text-muted">Scratchings from HRA, HRNZ and TAB, stored by Harnesslink and refreshed through the day. Check the official sources before betting.</p>
          </>
        )}
      </div>
    </div>
  );
}

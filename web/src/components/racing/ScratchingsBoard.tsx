import Link from "next/link";
import RacingBar from "@/components/racing/RacingBar";
import Icon from "@/components/racing/icons";
import { byNumber, meetingHref, stateOf } from "@/components/racing/board";
import { getMeetingsOn, getRaces, getRacingDays } from "@/lib/harnesslink";
import { COUNTRY, raceTime, todayIn, type RacingCountry } from "@/lib/racingLinks";

// /scratchings/: every scratched runner on a racing day, meeting by meeting,
// grouped by race. Uses the same race details as the Fields day page (cached),
// so it adds no extra load on the racing API.
export default async function ScratchingsBoard({ country, asked }: { country: RacingCountry; asked?: string }) {
  const c = COUNTRY[country];
  const today = todayIn(c.tz);
  const days = (await getRacingDays(c.code)).map((d) => d.date).sort();
  const valid = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
  const date = valid ?? (days.includes(today) ? today : (days.find((d) => d > today) ?? days.at(-1))) ?? today;

  const meetings = await getMeetingsOn(c.code, date);
  const details = await getRaces(meetings.flatMap((m) => m.races.map((r) => r.id)));

  const board = meetings.map((m) => {
    const races = m.races
      .map((r) => ({ r, out: byNumber(details.get(r.id)?.entries ?? []).filter((e) => e.scratched) }))
      .filter((x) => x.out.length > 0);
    return { m, races, count: races.reduce((n, x) => n + x.out.length, 0) };
  });
  const totals = {
    tracks: meetings.length,
    races: meetings.reduce((n, m) => n + m.races.length, 0),
    scratchings: board.reduce((n, b) => n + b.count, 0),
  };

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <RacingBar country={country} view="scratchings" date={date} days={days.includes(date) ? days : [...days, date].sort()} today={today} />
      <div className="wrap flex flex-col gap-6 py-7">
        {meetings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[14px] bg-white px-6 py-14 text-center">
            <Icon name="calendar" size={40} className="text-navy" />
            <p className="font-display text-[24px] font-bold uppercase text-navy">No {c.name} harness meetings on this day</p>
            <p className="text-[15px] text-muted">Use the dates above to move to the nearest racing day.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3 rounded-[14px] border border-line bg-white px-5 py-4">
              {([["tracks", totals.tracks], ["races", totals.races], ["scratchings", totals.scratchings]] as const).map(([label, n]) => (
                <span key={label} className="flex items-baseline gap-1.5">
                  <b className="font-display text-[32px] font-bold leading-none text-navy">{n}</b>
                  <span className="text-[15px] text-[#5B6B85]">{n === 1 ? label.replace(/s$/, "") : label}</span>
                </span>
              ))}
            </div>

            <section aria-labelledby="sbm" className="flex flex-col gap-4">
              <h2 id="sbm" className="flex items-center gap-3 font-display text-[32px] font-bold uppercase text-navy"><Icon name="pin" size={28} />Scratchings by meeting</h2>
              <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(340px,1fr))]">
                {board.map(({ m, races, count }) => {
                  const first = m.races[0], last = m.races.at(-1);
                  return (
                    <section key={m.id} className="flex min-w-0 flex-col gap-2.5 rounded-[14px] border border-line bg-white px-5 py-[18px]">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <h3 className="font-display text-[28px] font-bold uppercase leading-none text-navy">
                          <Link href={meetingHref("fields", m.id)} className="hover:text-blue">{m.venue}</Link>
                        </h3>
                        <span className="font-display text-[18px] font-bold text-[#5B6B85]">{stateOf(m)}</span>
                        <span className={`ml-auto rounded-full px-2.5 py-[3px] text-[13px] font-bold ${count ? "bg-[#E8ECF4] text-navy" : "bg-[#F1F3F7] text-[#5B6B85]"}`}>{count} scratched</span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[14px] text-[#5B6B85]">
                        <span className="flex items-center gap-1.5"><Icon name="list" size={16} />{m.races.length} races</span>
                        {first?.start_time && <span className="flex items-center gap-1.5"><Icon name="clock" size={16} />{raceTime(first.start_time, m.timezone)}–{raceTime(last?.start_time ?? null, m.timezone)}</span>}
                      </div>
                      {races.length === 0 ? (
                        <p className="border-t border-[#EDF1F6] pt-2.5 text-[13px] text-[#5B6B85]">No scratchings</p>
                      ) : (
                        <div className="flex flex-col">
                          {races.map(({ r, out }) => (
                            <div key={r.id} className="flex items-baseline gap-3.5 border-t border-[#EDF1F6] py-2.5">
                              <Link href={meetingHref("fields", m.id, r.race_number)} className="w-[34px] shrink-0 font-bold text-blue hover:underline">R{r.race_number}</Link>
                              <span className="min-w-0 flex-1 text-[15px] leading-[1.45] text-[#1B2A40]">
                                {out.map((e, i) => (
                                  <span key={e.horse_id}>
                                    {i > 0 && <span className="text-[#B8C0CC]"> | </span>}
                                    <span className="whitespace-nowrap"><b className="text-ink">{e.saddlecloth ?? "–"}</b> {e.horse_name}</span>
                                  </span>
                                ))}
                              </span>
                            </div>
                          ))}
                          {races.length < m.races.length && <p className="border-t border-[#EDF1F6] pt-2.5 text-[13px] text-[#5B6B85]">No scratchings in other races</p>}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </section>
            <p className="text-[12px] text-muted">Scratchings from HRA, HRNZ and TAB, stored by HarnessLink and refreshed through the day. Check the official sources before betting.</p>
          </>
        )}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Replay from "@/components/racing/Replay";
import Silk from "@/components/racing/Silk";
import Icon from "@/components/racing/icons";
import { FieldBody, ResultBody } from "@/components/racing/MeetingPage";
import { RaceFacts, favourite, priceOf, startsIn, winnerOf } from "@/components/racing/raceBits";
import { isResult, meetingHref, nameCase, placings } from "@/components/racing/board";
import { getMeeting, getRace } from "@/lib/harnesslink";
import { dayHref, dayLabel, raceHref, raceTime, todayIn, youtubeId, type RacingCountry } from "@/lib/racingLinks";
import { formBook } from "@/lib/runnerForm";

// One race: what it is and when it goes (or who won), the replay, then the
// field as runner cards or the result as a podium. A race strip moves
// between the meeting's races. One column, no side panels.

type Props = { params: Promise<{ id: string }> };

const raceId = async (params: Props["params"]) => {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = await raceId(params);
  const r = id ? await getRace(id) : null;
  return r ? { title: `${r.venue} R${r.race_number} ${r.name ?? ""}`.trim() } : {};
}

export default async function RacePage({ params }: Props) {
  const id = await raceId(params);
  const race = id ? await getRace(id, true) : null;
  if (!race) notFound();
  const meeting = await getMeeting(race.meeting_id);
  const tz = race.timezone ?? meeting?.timezone ?? "Pacific/Auckland";
  const country: RacingCountry = (meeting?.country ?? "NZ") === "AU" ? "au" : "nz";
  const unit: "m" | "L" = country === "nz" ? "L" : "m";
  const done = isResult(race);
  const video = youtubeId(race.video_url);
  const date = race.meeting_date ?? meeting?.meeting_date ?? "";
  const races = meeting ? [...meeting.races].sort((a, b) => a.race_number - b.race_number) : [];
  const idx = races.findIndex((r) => r.id === race.id);
  const prev = idx > 0 ? races[idx - 1] : null;
  const next = idx >= 0 && idx < races.length - 1 ? races[idx + 1] : null;
  const win = done ? winnerOf(race) : undefined;
  const book = await formBook(done ? race.entries.filter((e) => e.position && e.position <= 3) : race.entries, todayIn(tz), !done); // one race: people too
  const fav = !done ? favourite(race) : undefined;
  const soon = !done ? startsIn(race.start_time) : null;
  const view = done ? "results" : "fields";

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-4 py-5">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px] text-[#5B6B85]">
            <Link href={dayHref(country, view, date)} className="flex items-center gap-1.5 hover:text-navy"><Icon name="calendar" size={15} />{date && dayLabel(date, { weekday: "long", day: "numeric", month: "short" })}</Link>
            <span aria-hidden="true">›</span>
            {meeting ? <Link href={meetingHref(view, meeting.id, race.race_number)} className="flex items-center gap-1.5 hover:text-navy"><Icon name="pin" size={15} />{race.venue}</Link> : <span>{race.venue}</span>}
            <span aria-hidden="true">›</span><span className="text-ink">Race {race.race_number}</span>
          </nav>

          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="flex min-w-0 items-start gap-4">
              <div className={`grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[14px] font-display text-[40px] font-bold text-white ${done ? "bg-[#1E7B45]" : "bg-navy"}`}>{race.race_number}</div>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14.5px] font-semibold text-[#33415A]">
                  <span className="flex items-center gap-1.5"><Icon name="pin" size={16} className="text-[#5B6B85]" />{race.venue}</span>
                  <span className="flex items-center gap-1.5"><Icon name="clock" size={16} className="text-[#5B6B85]" />{raceTime(race.start_time, tz)}</span>
                  {race.track_condition && <span className="flex items-center gap-1.5"><Icon name="track" size={16} className="text-[#5B6B85]" />{race.track_condition}</span>}
                </p>
                <h1 className="mt-1 text-[24px] font-bold leading-tight text-ink sm:text-[30px]">{race.major_race_name || race.name || `Race ${race.race_number}`}</h1>
                {race.major_race_name && race.name && <p className="text-[14.5px] text-[#5B6B85]">{race.name}</p>}
                <div className="mt-2"><RaceFacts r={race} /></div>
              </div>
            </div>

            {done && win ? (
              <div className="flex items-center gap-3 rounded-[14px] bg-[#E7F3EC] p-3 pr-4">
                <span className="grid h-14 w-12 place-items-center rounded-[10px] bg-white"><Silk path={win.colours_image} size={32} title={win.colours} /></span>
                <span>
                  <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#155C34]"><Icon name="trophy" size={14} />Winner · {placings(race)?.replaceAll(",", "-")}</span>
                  <b className="block text-[17px] uppercase text-ink">{win.saddlecloth}. {win.horse_name}</b>
                  <span className="text-[13px] text-[#33415A]">{nameCase(win.driver_name)}{priceOf(win) ? ` · ${priceOf(win)}` : ""}</span>
                </span>
              </div>
            ) : !done ? (
              <div className="flex items-center gap-4 rounded-[14px] bg-navy p-3 pl-4 text-white">
                <span>
                  <span className="block text-[12.5px] text-white/70">Starts</span>
                  <b className="font-display text-[30px] leading-none">{soon ?? raceTime(race.start_time, tz)}</b>
                </span>
                {fav && (
                  <span className="flex items-center gap-2.5 border-l border-white/20 pl-4">
                    <span className="grid h-12 w-10 place-items-center rounded-[8px] bg-white"><Silk path={fav.colours_image} size={28} title={fav.colours} /></span>
                    <span>
                      <span className="block text-[12px] text-white/70">Favourite</span>
                      <b className="block text-[15px] uppercase">{fav.saddlecloth}. {fav.horse_name}</b>
                      <span className="text-[14px] font-bold tabular-nums">{priceOf(fav)}</span>
                    </span>
                  </span>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {races.length > 1 && (
        <nav aria-label="Races at this meeting" className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="wrap flex items-center gap-1.5 overflow-x-auto py-2 [scrollbar-width:none]">
            {races.map((r) => {
              const on = r.id === race.id;
              const res = isResult(r);
              return (
                <Link key={r.id} href={raceHref(r.id)} aria-current={on ? "page" : undefined}
                  className={`flex min-w-[66px] shrink-0 flex-col items-center rounded-[10px] px-2 py-1.5 ${on ? "bg-navy text-white" : res ? "bg-[#E7F3EC] text-[#155C34]" : "bg-[#EEF1F6] text-navy"} hover:ring-2 hover:ring-navy/30`}>
                  <span className="text-[15px] font-bold">R{r.race_number}</span>
                  <span className="text-[12px] tabular-nums opacity-80">{res ? "Result" : raceTime(r.start_time, tz)}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      <main className="wrap flex max-w-[1100px]! flex-col gap-6 py-6">
        {done && video && (
          <section id="replay" className="scroll-mt-20 overflow-hidden rounded-[14px] bg-black">
            <Replay id={video} title={`${race.venue} R${race.race_number} – ${race.name ?? "replay"}`} />
          </section>
        )}
        {done && !video && (
          <p id="replay" className="flex items-center gap-2 rounded-[12px] bg-white px-4 py-3 text-[14px] text-[#5B6B85]">
            <Icon name="play" size={18} />
            {country === "au" ? "Replays for Australian races aren't in our data yet." : "The replay appears here once HRNZ publishes it."}
          </p>
        )}

        <section className="overflow-hidden rounded-[14px] border border-line bg-white">
          <h2 className="flex items-center gap-2 border-b border-line px-5 py-3.5 font-display text-[22px] font-bold uppercase text-navy">
            <Icon name={done ? "podium" : "users"} size={22} />{done ? "Result" : "The field"}
            {!done && <span className="ml-auto font-sans text-[13px] font-normal normal-case text-muted">TAB fixed odds · moves since open</span>}
          </h2>
          {done
            ? <ResultBody r={race} d={race} unit={unit} meetingId={race.meeting_id} book={book} />
            : <FieldBody r={race} d={race} meetingId={race.meeting_id} book={book} />}
        </section>

        {race.conditions && (
          <p className="flex gap-2 text-[13px] leading-relaxed text-[#5B6B85]"><Icon name="note" size={16} className="mt-0.5" />{race.conditions}</p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {prev ? (
            <Link href={raceHref(prev.id)} className="flex items-center gap-3 rounded-[12px] border border-line bg-white p-4 hover:border-navy">
              <Icon name="arrow" size={20} className="rotate-180 text-navy" />
              <span><span className="block text-[12.5px] text-muted">Previous race</span><b className="text-[15px] text-ink">R{prev.race_number} · {raceTime(prev.start_time, tz)}</b></span>
            </Link>
          ) : <span />}
          {next && (
            <Link href={raceHref(next.id)} className="flex items-center justify-end gap-3 rounded-[12px] border border-line bg-white p-4 text-right hover:border-navy">
              <span><span className="block text-[12.5px] text-muted">Next race</span><b className="text-[15px] text-ink">R{next.race_number} · {raceTime(next.start_time, tz)}</b></span>
              <Icon name="arrow" size={20} className="text-navy" />
            </Link>
          )}
        </div>

        <p className="text-[12px] text-muted">
          Data: {race.sources.map((s) => s.toUpperCase()).join(" + ") || "HarnessLink"}.{!done && " Fixed odds from TAB; they can change."} Gamble responsibly.
        </p>
      </main>
    </div>
  );
}

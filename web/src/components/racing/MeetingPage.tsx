import Link from "next/link";
import Silk from "@/components/racing/Silk";
import RaceTabs, { type RaceTab } from "@/components/racing/RaceTabs";
import MeetingIndex from "@/components/racing/MeetingIndex";
import Icon, { Fact } from "@/components/racing/icons";
import { FormDots, RaceFacts, priceOf, startsIn } from "@/components/racing/raceBits";
import { byNumber, finishOrder, firstToRun, isResult, margin, meetingHref, nameCase, placings } from "@/components/racing/board";
import type { Entry, Meeting, RaceDetail, RaceSummary } from "@/lib/harnesslink";
import { hlViews } from "@/lib/hlComment";
import { pct, type FormBook, type PersonForm, type Tally } from "@/lib/runnerForm";
import { dayHref, dayLabel, dividendLines, horseHref, money, ordinal, personHref, raceClock, raceHref, raceTime, youtubeId, type RacingView } from "@/lib/racingLinks";

// One meeting: sticky race tabs showing one race at a time (RaceTabs). Fields show
// every runner as a card (silks, form dots, barrier, trainer, driver, price);
// results show the first three on a podium, then the rest of the field and
// the race facts. Horses, trainers and drivers link to their profiles.
export default function MeetingPage({ m, view, details, book }: { m: Meeting; view: RacingView; details: Map<number, RaceDetail>; book?: FormBook }) {
  const country = m.country === "NZ" ? "nz" : "au";
  const unit: "m" | "L" = m.country === "NZ" ? "L" : "m";
  const nextId = firstToRun([m])?.id ?? null;
  const done = m.races.filter(isResult).length;
  const track = m.races.map((r) => details.get(r.id)?.track_condition).find(Boolean);
  const first = m.races[0], last = m.races.at(-1);
  // Race tabs: the next to run opens first on Fields, the latest result on Results.
  const tabs: RaceTab[] = m.races.map((r) => {
    const res = isResult(r);
    return {
      n: r.race_number,
      sub: res ? (view === "results" ? (placings(details.get(r.id))?.replaceAll(",", "-") ?? "Result") : "Result") : raceTime(r.start_time, m.timezone),
      tone: r.id === nextId ? "next" : res ? "done" : "open",
    };
  });
  const lastDone = m.races.filter(isResult).at(-1);
  const initial = (view === "results" ? lastDone : m.races.find((r) => r.id === nextId))?.race_number ?? m.races[0]?.race_number ?? 1;
  const tab = (active: boolean) =>
    `flex h-10 items-center gap-2 rounded-[9px] px-4 text-[15px] font-semibold ${active ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`;

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-4 py-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px] text-[#5B6B85]">
            <Link href={dayHref(country, view, m.meeting_date)} className="flex items-center gap-1.5 hover:text-navy"><Icon name="calendar" size={15} />{dayLabel(m.meeting_date, { weekday: "long", day: "numeric", month: "short" })}</Link>
            <span aria-hidden="true">›</span><span className="text-ink">{m.venue}</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-3 font-display text-[42px] font-bold uppercase leading-none text-navy sm:text-[54px]">
                <Icon name="pin" size={34} className="text-[#5B6B85]" />{m.venue}<span className="text-[20px] text-[#5B6B85]">{m.country}</span>
              </h1>
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px] text-[#33415A]">
                <span className="flex items-center gap-1.5"><Icon name="list" size={17} />{m.races.length} races</span>
                {first?.start_time && <span className="flex items-center gap-1.5"><Icon name="clock" size={17} />{raceTime(first.start_time, m.timezone)} – {raceTime(last?.start_time ?? null, m.timezone)}</span>}
                <span className="flex items-center gap-1.5"><Icon name="podium" size={17} />{done} of {m.races.length} resulted</span>
                {track && <span className="flex items-center gap-1.5"><Icon name="track" size={17} />Track {track}</span>}
              </p>
            </div>
            <nav aria-label="Meeting" className="flex rounded-[12px] bg-[#EEF1F6] p-1">
              <Link href={meetingHref("fields", m.id)} className={tab(view === "fields")} aria-current={view === "fields" ? "page" : undefined}><Icon name="users" size={17} />Fields</Link>
              <Link href={meetingHref("results", m.id)} className={tab(view === "results")} aria-current={view === "results" ? "page" : undefined}><Icon name="podium" size={17} />Results</Link>
            </nav>
          </div>
        </div>
      </header>

      <RaceTabs tabs={tabs} initial={initial}>
        {m.races.map((r) => {
          const d = details.get(r.id);
          return (
            <section key={r.id} id={`r${r.race_number}`} className="scroll-mt-20 overflow-hidden rounded-[14px] border border-line bg-white">
              <RaceTop r={r} d={d} tz={m.timezone} isNext={r.id === nextId} />
              {view === "results" ? <ResultBody r={r} d={d} unit={unit} meetingId={m.id} book={book} /> : <FieldBody r={r} d={d} meetingId={m.id} book={book} />}
            </section>
          );
        })}
      </RaceTabs>
      <div className="wrap pb-4"><MeetingIndex meeting={m} details={details} view={view} /></div>
      <p className="wrap pb-8 text-[12px] text-muted">Fields and results from HRA, HRNZ and TAB, stored by Harnesslink. Prices are TAB fixed odds and can change. Gamble responsibly.</p>
    </div>
  );
}

function RaceTop({ r, d, tz, isNext }: { r: RaceSummary; d?: RaceDetail; tz: string; isNext: boolean }) {
  const res = isResult(r);
  const video = youtubeId(d?.video_url);
  return (
    <div className="flex flex-wrap items-start gap-4 border-b border-line p-4 sm:p-5">
      <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-[12px] font-display text-[34px] font-bold text-white ${isNext ? "bg-[#D9A53A] text-[#1d1500]!" : res ? "bg-[#1E7B45]" : "bg-navy"}`}>{r.race_number}</div>
      <div className="min-w-0 flex-1 basis-[280px]">
        <p className="flex items-center gap-2 text-[14px] font-semibold text-[#33415A]">
          <Icon name="clock" size={16} className="text-[#5B6B85]" />{raceTime(r.start_time, tz)}
          {isNext && <span className="text-[#8A651A]">· Next to run {startsIn(r.start_time) ?? ""}</span>}
          {res && <span className="text-[#1E7B45]">· Result</span>}
        </p>
        <h2 className="mt-0.5 text-[21px] font-bold leading-tight text-ink">
          <Link href={raceHref(r.id)} className="hover:text-blue">{d?.major_race_name || r.name || `Race ${r.race_number}`}</Link>
        </h2>
        <div className="mt-2"><RaceFacts r={r} /></div>
      </div>
      <div className="flex gap-2">
        {video && (
          <Link href={`${raceHref(r.id)}#replay`} className="flex h-10 items-center gap-2 rounded-[10px] bg-navy px-4 text-[14px] font-bold text-white hover:bg-navy-deep">
            <Icon name="play" size={18} />Replay
          </Link>
        )}
        <Link href={raceHref(r.id)} className="flex h-10 items-center gap-1.5 rounded-[10px] border border-line px-3.5 text-[14px] font-bold text-navy hover:border-navy">
          Race page <Icon name="arrow" size={16} />
        </Link>
      </div>
    </div>
  );
}

function Person({ id, name, role, junior }: { id: number | null; name: string | null; role: "T" | "D"; junior?: boolean | null }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={role === "T" ? "Trainer" : "Driver"}>
      <Icon name={role === "T" ? "stable" : "helmet"} size={role === "T" ? 16 : 19} className="text-[#5B6B85]" />
      {!name ? <span className="text-muted">–</span> : id ? <Link href={personHref(id)} className="truncate text-blue hover:underline">{nameCase(name)}</Link> : <span className="truncate">{nameCase(name)}</span>}
      {junior ? <span className="text-[11px] font-bold text-muted">(J)</span> : null}
    </span>
  );
}

function HorseName({ e, className = "" }: { e: Entry; className?: string }) {
  return (
    <Link href={horseHref(e.horse_id)} className={`font-bold uppercase text-navy hover:text-blue ${className}`}>{e.horse_name}</Link>
  );
}

function Cloth({ n, tone = "bg-navy text-white" }: { n: number | null; tone?: string }) {
  return <span className={`grid h-7 min-w-7 place-items-center rounded-full px-1 text-[13px] font-bold tabular-nums ${tone}`}>{n ?? "–"}</span>;
}

function Rec({ label, t, title }: { label: string; t: Tally | undefined; title: string }) {
  if (!t) return null;
  return (
    <span className="whitespace-nowrap" title={title}>
      <span className="text-[#5B6B85]">{label}</span>{" "}
      <b className="tabular-nums text-ink">{t.starts}: {t.wins}-{t.places}</b>{" "}
      <span className="tabular-nums text-[#5B6B85]">W {pct(t.wins, t.starts)} · P {pct(t.places, t.starts)}</span>
    </span>
  );
}

function PersonStats({ f }: { f: PersonForm | undefined }) {
  if (!f) return null;
  return (
    <span className="tabular-nums text-[12px] text-[#5B6B85]" title="Wins from starts, last 7 and last 14 days">
      7d {f.d7.wins}/{f.d7.starts} · 14d {f.d14.wins}/{f.d14.starts} ({pct(f.d14.wins, f.d14.starts)})
    </span>
  );
}

export function FieldBody({ r, d, meetingId, book }: { r: RaceSummary; d?: RaceDetail; meetingId: number; book?: FormBook }) {
  const entries = byNumber(d?.entries ?? []);
  if (!entries.length) return <p className="flex items-center gap-2 p-5 text-[15px] text-muted"><Icon name="list" />Field not published yet.</p>;
  const prices = entries.filter((e) => !e.scratched).map(priceOf).filter(Boolean);
  const fav = Math.min(...prices.map((p) => Number(p!.slice(1))));
  const { views, pick } = hlViews(entries, book, /stand|ss/i.test(r.start_type ?? ""));
  return (
    <>
      {isResult(r) && (
        <Link href={meetingHref("results", meetingId, r.race_number)} className="flex items-center gap-2 bg-[#E7F3EC] px-5 py-2.5 text-[14.5px] font-semibold text-[#155C34] hover:underline">
          <Icon name="podium" size={17} />Result: {placings(d)?.replaceAll(",", " – ") ?? "see result"} <Icon name="arrow" size={15} />
        </Link>
      )}
      <ol className="divide-y divide-line">
        {entries.map((e) => {
          const p = priceOf(e);
          const h = book?.horses.get(e.horse_id);
          const v = views.get(e.horse_id);
          const isPick = !e.scratched && pick === e.horse_id;
          return (
            <li key={e.horse_id} className={`flex gap-3 p-3.5 sm:gap-4 sm:px-5 ${e.scratched ? "opacity-45" : isPick ? "bg-[#FBF6EA]" : "bg-white"}`}>
              <span className="grid h-[58px] w-12 shrink-0 place-items-center"><Silk path={e.colours_image} size={34} title={e.colours} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Cloth n={e.saddlecloth} />
                  <HorseName e={e} className={`text-[16.5px] ${e.scratched ? "line-through" : ""}`} />
                  {isPick && <span className="flex items-center gap-1 rounded-[6px] bg-[#D9A53A] px-1.5 py-0.5 text-[11.5px] font-bold uppercase tracking-[0.03em] text-[#1d1500]"><Icon name="trophy" size={12} />HL Favourite</span>}
                  {h && (h.sire || h.dam) && <span className="text-[13px] text-[#5B6B85]">{[h.sire, h.dam].filter(Boolean).join(" × ")}</span>}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                  <Fact icon="gate" title="Barrier">{e.barrier ?? "–"}{e.handicap_m ? ` ${e.handicap_m}m` : ""}</Fact>
                  <FormDots form={e.form} />
                  <Rec label="Last 14" t={h?.last14} title="Starts: wins-placings, win and place strike rate, last 14 starts" />
                  {h?.last && (
                    <span className="text-[#33415A]">
                      Last start <b>{h.last.position ? ordinal(h.last.position) : (h.last.placing || "–")}</b> {h.last.venue}{h.daysSince != null ? ` · ${h.daysSince}d before meeting` : ""}
                    </span>
                  )}
                </span>
                <span className="mt-1 flex flex-wrap gap-x-5 gap-y-0.5 text-[13px]">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5"><Person id={e.trainer_id} name={e.trainer_name} role="T" />{e.trainer_id && <PersonStats f={book?.trainers.get(e.trainer_id)} />}</span>
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5"><Person id={e.driver_id} name={e.driver_name} role="D" junior={e.driver_is_junior} />{e.driver_id && <PersonStats f={book?.drivers.get(e.driver_id)} />}</span>
                </span>
                {!e.scratched && h?.last?.comment && (
                  <span className="mt-1.5 flex gap-1.5 text-[13px] text-[#33415A]"><Icon name="note" size={15} className="mt-0.5 shrink-0 text-[#5B6B85]" /><span><b className="font-semibold">Last start comment:</b> {h.last.comment}</span></span>
                )}
                {!e.scratched && v?.comment && (
                  <span className="mt-1.5 flex gap-1.5 text-[13.5px] leading-snug text-navy"><span className="mt-px shrink-0 rounded-[4px] bg-navy px-1 text-[10.5px] font-bold leading-[17px] text-white">HL</span><span>{v.comment}</span></span>
                )}
              </span>
              <span className="flex flex-col items-end gap-1">
                {e.scratched ? (
                  <span className="flex items-center gap-1 text-[13px] font-bold text-red"><Icon name="scratch" size={16} />Scratched</span>
                ) : p ? (
                  <>
                    <span className={`min-w-[66px] rounded-[10px] px-2 py-2 text-center text-[16px] font-bold tabular-nums ${Number(p.slice(1)) === fav ? "bg-navy text-white" : "bg-[#E8ECF4] text-navy"}`}>{p}</span>
                    <Move e={e} />
                    {Number(p.slice(1)) === fav && <span className="text-[11.5px] font-semibold text-muted">Market fav.</span>}
                  </>
                ) : null}
                {e.emergency ? <span className="text-[11.5px] font-semibold text-muted">Emergency {e.emergency}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
      {book && <p className="border-t border-line bg-[#FAFBFC] px-5 py-2 text-[12px] text-muted">HL comments and the HL Favourite are worked out automatically from the form, the draw, drivers&rsquo; and trainers&rsquo; recent results and the market. Last 14 reads starts: wins-places, where places are top-three finishes, wins included. Form counts only starts before this meeting day.</p>}
    </>
  );
}

const MEDAL = ["bg-[#D9A53A] text-[#1d1500]", "bg-[#B8C0CC] text-[#1F2937]", "bg-[#C08457] text-white"];

export function ResultBody({ r, d, unit, meetingId, book }: { r: RaceSummary; d?: RaceDetail; unit: "m" | "L"; meetingId: number; book?: FormBook }) {
  if (!isResult(r)) {
    return (
      <Link href={meetingHref("fields", meetingId, r.race_number)} className="flex items-center gap-2 p-5 text-[15px] font-semibold text-blue hover:underline">
        <Icon name="clock" />Not run yet · see the field <Icon name="arrow" size={16} />
      </Link>
    );
  }
  const order = finishOrder(d?.entries ?? []);
  const podium = order.filter((e) => e.position && e.position <= 3);
  const rest = order.filter((e) => !(e.position && e.position <= 3));
  const scratched = byNumber((d?.entries ?? []).filter((e) => e.scratched));
  const divs = d?.dividends_text ? dividendLines(d.dividends_text) : [];

  if (!order.length) return <p className="p-5 text-[15px] text-muted">Placings not published yet.</p>;
  return (
    <>
      <ol className="grid gap-3 bg-[#F4F6FA] p-4 md:grid-cols-3 md:items-start">
        {podium.map((e, i) => (
          <li key={e.horse_id} className="flex flex-col gap-2 rounded-[12px] bg-white p-4">
            <span className="flex items-center justify-between">
              <span className={`grid h-9 min-w-12 place-items-center rounded-full px-2 text-[15px] font-bold ${MEDAL[i]}`}>{ordinal(e.position!)}</span>
              <span className="text-right text-[13px] tabular-nums text-[#33415A]">
                {e.position! > 1 && margin(e.margin_lengths, unit) && <span className="block">{margin(e.margin_lengths, unit)} from winner</span>}
                {raceClock(e.mile_rate) && <span className="block">MR {raceClock(e.mile_rate)}</span>}
                {priceOf(e) && <b className="text-navy">{priceOf(e)}</b>}
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="grid h-[58px] w-12 shrink-0 place-items-center"><Silk path={e.colours_image} size={34} title={e.colours} /></span>
              <span className="min-w-0">
                <span className="flex items-center gap-2"><Cloth n={e.saddlecloth} /><HorseName e={e} className="truncate text-[16px]" /></span>
                {Number(e.stakes_won) > 0 && <span className="mt-1 flex text-[13px]"><Fact icon="coins" title="Prizemoney">{money(e.stakes_won)}</Fact></span>}
              </span>
            </span>
            {(() => {
              const h = book?.horses.get(e.horse_id);
              return h && (h.sire || h.dam) ? (
                <span className="rounded-[8px] bg-[#F4F6FA] px-2.5 py-1.5 text-[13px] leading-snug text-[#33415A]">
                  <span className="block text-[11.5px] text-[#5B6B85]">Breeding</span>
                  <b className="font-semibold text-navy">{h.sire ?? "Unknown"}</b> × {h.dam ?? "unknown"}
                </span>
              ) : null;
            })()}
            <span className="flex flex-col gap-0.5 text-[13px]">
              <Person id={e.trainer_id} name={e.trainer_name} role="T" />
              <Person id={e.driver_id} name={e.driver_name} role="D" junior={e.driver_is_junior} />
            </span>
            {e.review_comment && <span className="flex gap-1.5 text-[12.5px] text-[#33415A]"><Icon name="note" size={15} className="mt-0.5 shrink-0 text-[#5B6B85]" /><span><b className="font-semibold">Run comment:</b> {e.review_comment}</span></span>}
          </li>
        ))}
      </ol>

      {rest.length > 0 && (
        <ol className="divide-y divide-line">
          {rest.map((e) => (
            <li key={e.horse_id} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 sm:px-5">
              <span className="text-center text-[15px] font-bold tabular-nums text-muted">{e.position ? ordinal(e.position) : (e.placing ?? "–")}</span>
              <span className="min-w-0">
                <span className="flex items-center gap-2"><Silk path={e.colours_image} size={20} title={e.colours} /><span className="text-[13px] font-bold tabular-nums text-muted">{e.saddlecloth}.</span><HorseName e={e} className="truncate text-[14.5px]" /></span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-[12.5px]"><Person id={e.trainer_id} name={e.trainer_name} role="T" /><Person id={e.driver_id} name={e.driver_name} role="D" /></span>
                {e.review_comment && <span className="mt-0.5 flex gap-1.5 text-[12px] text-[#33415A]"><Icon name="note" size={14} className="mt-0.5 shrink-0 text-[#5B6B85]" /><span><b className="font-semibold">Run comment:</b> {e.review_comment}</span></span>}
              </span>
              <span className="text-right text-[13px] tabular-nums text-[#33415A]">
                {margin(e.margin_lengths, unit) && <span className="block">{margin(e.margin_lengths, unit)}</span>}
                {raceClock(e.mile_rate) && <span className="block text-[12px] text-[#5B6B85]">MR {raceClock(e.mile_rate)}</span>}
                {priceOf(e) && <span className="block font-semibold">{priceOf(e)}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-3 border-t border-line bg-[#FAFBFC] px-4 py-4 sm:px-5">
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
          {d?.track_condition && <Fact icon="track" title="Track">Track <b>{d.track_condition}</b></Fact>}
          {raceClock(d?.win_time) && <Fact icon="stopwatch" title="Winning time">Time <b className="tabular-nums">{raceClock(d?.win_time)}</b></Fact>}
          {raceClock(d?.mile_rate) && <Fact icon="gauge" title="Mile rate">Mile rate <b className="tabular-nums">{raceClock(d?.mile_rate)}</b></Fact>}
          {d?.last_800 != null && <Fact icon="bolt" title="Last 800m">Last 800 <b className="tabular-nums">{Number(d.last_800).toFixed(1)}</b></Fact>}
          {d?.last_400 != null && <Fact icon="bolt" title="Last 400m">Last 400 <b className="tabular-nums">{Number(d.last_400).toFixed(1)}</b></Fact>}
        </div>
        {divs.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-[#33415A]">
            <Icon name="coins" size={17} className="text-[#5B6B85]" />
            {divs.map((l) => <span key={l}>{l}</span>)}
          </p>
        )}
        {scratched.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-[#33415A]">
            <Icon name="scratch" size={17} className="text-red" /><b>Scratched:</b>
            {scratched.map((e, i) => <span key={e.horse_id}>{i ? ", " : ""}<Link href={horseHref(e.horse_id)} className="text-blue hover:underline">{e.saddlecloth != null ? `${e.saddlecloth}. ` : ""}{e.horse_name}</Link></span>)}
          </p>
        )}
      </div>
    </>
  );
}

/** TAB fixed-odds move since the market opened: green when the price shortens. */
function Move({ e }: { e: Entry }) {
  const m = globalThis.Number(e.latest_prices.find((p) => p.market_type === "win")?.change_pct ?? 0);
  if (!m || !globalThis.Number.isFinite(m)) return null;
  return (
    <span className={`text-[11.5px] font-bold tabular-nums ${m < 0 ? "text-[#1E7B45]" : "text-red"}`} title="Price move">
      {m < 0 ? "▼" : "▲"} {Math.abs(Math.round(m))}%
    </span>
  );
}

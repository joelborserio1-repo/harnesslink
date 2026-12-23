import type { ReactNode } from "react";
import Link from "@/components/HoverLink";
import FormToggle from "@/components/racing/FormToggle";
import Silk from "@/components/racing/Silk";
import RaceTabs, { type RaceTab } from "@/components/racing/RaceTabs";
import MeetingIndex from "@/components/racing/MeetingIndex";
import Icon, { Fact } from "@/components/racing/icons";
import { FormDots, priceOf, startsIn } from "@/components/racing/raceBits";
import { byNumber, finishOrder, firstToRun, isResult, margin, meetingHref, nameCase, placings, stateOf } from "@/components/racing/board";
import type { Entry, Meeting, RaceDetail, RaceSummary } from "@/lib/harnesslink";
import { hlViews, thinForm } from "@/lib/hlComment";
import type { FormBook, PersonForm } from "@/lib/runnerForm";
import { dayHref, dayLabel, dividendLines, horseHref, money, ordinal, personHref, raceClock, raceHref, raceTime, youtubeId, type RacingView } from "@/lib/racingLinks";

// One meeting: sticky race tabs showing one race at a time (RaceTabs). Fields are
// a form guide: one line per runner, opening to its full form;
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
        <div className="wrap flex flex-col gap-2 py-5">
          <nav aria-label="Breadcrumb" className="text-[14px] text-[#5B6B85]">
            <Link href={dayHref(country, view, m.meeting_date)} className="hover:text-navy hover:underline">‹ All meetings, {dayLabel(m.meeting_date, { weekday: "long", day: "numeric", month: "short" })}</Link>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[44px]">
                {m.venue} <span className="text-[20px] text-[#5B6B85]">{stateOf(m) || m.country}</span>
              </h1>
              <p className="mt-2 text-[15px] text-[#33415A]">
                {[
                  `${m.races.length} races`,
                  first?.start_time && `${raceTime(first.start_time, m.timezone)} to ${raceTime(last?.start_time ?? null, m.timezone)}`,
                  track && `Track ${track}`,
                  done > 0 && `${done} of ${m.races.length} resulted`,
                ].filter(Boolean).join(" · ")}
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
  const facts = [
    r.distance_m && `${r.distance_m}m`,
    r.start_type && (/stand|^ss$/i.test(r.start_type) ? "Standing start" : "Mobile start"),
    r.gait,
    r.class_short,
    Number(r.stakes_total) > 0 && money(r.stakes_total),
  ].filter(Boolean).join(" · ");
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-5">
      <div className="min-w-0 flex-1 basis-[280px]">
        <p className="text-[15px] font-semibold text-[#33415A]">
          Race {r.race_number} · {raceTime(r.start_time, tz)}
          {isNext && <span className="text-[#8A651A]"> · Next to run, {startsIn(r.start_time) ?? "soon"}</span>}
          {res && <span className="text-[#1E7B45]"> · Result</span>}
        </p>
        <h2 className="mt-0.5 text-[22px] font-bold leading-tight text-navy">{d?.major_race_name || r.name || `Race ${r.race_number}`}</h2>
        <p className="mt-1 text-[14.5px] text-[#5B6B85]">{facts}{r.group_level ? <b className="text-[#8A651A]"> · Group {r.group_level}</b> : null}</p>
      </div>
      <p className="flex gap-4 text-[14px] font-semibold">
        {video && <Link href={`${raceHref(r.id)}#replay`} className="flex items-center gap-1.5 text-blue hover:underline"><Icon name="play" size={17} />Watch replay</Link>}
        <Link href={raceHref(r.id)} className="text-blue hover:underline">Race page →</Link>
      </p>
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

// "Fr4" (front row 4) reads 4; "Sr1" reads 2nd row 1; not drawn or scratched, a dash.
function barrierText(e: Entry): string {
  const b = String(e.barrier ?? "").trim();
  const m = /^(Fr|Sr)?(\d+)$/i.exec(b);
  const draw = m ? (m[1]?.toLowerCase() === "sr" ? `2nd row ${m[2]}` : m[2]) : /^(|scr|fr-|sr-)$/i.test(b) ? "" : b;
  return [draw, e.handicap_m ? `${e.handicap_m}m` : ""].filter(Boolean).join(", ") || "–";
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const recent = (f: PersonForm | undefined) =>
  !f ? null : f.d14.starts ? `${plural(f.d14.wins, "win")} from ${plural(f.d14.starts, "start")} in 14 days` : "No starts in 14 days";

// One set of columns for the heading row and every runner. Phones: number and
// silks, horse (with draw, driver and form under it), price.
const COLS =
  "grid items-center gap-x-3 px-4 sm:px-5 grid-cols-[62px_minmax(0,1fr)_auto_14px] md:grid-cols-[66px_minmax(0,1fr)_76px_136px_170px_68px_14px] lg:grid-cols-[66px_minmax(0,1fr)_76px_136px_170px_180px_68px_14px]";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[#5B6B85]">{label}</dt>
      <dd className="text-[15px] leading-snug text-[#1B2A40]">{children}</dd>
    </div>
  );
}

function PersonLink({ id, name }: { id: number | null; name: string | null }) {
  if (!name) return <>Not named</>;
  return id ? <Link href={personHref(id)} className="font-semibold text-blue hover:underline">{nameCase(name)}</Link> : <b className="font-semibold">{nameCase(name)}</b>;
}

// The field as a form guide: one line per runner to compare draw, form, driver
// and price; a runner's line opens to its comment, last start and records.
export function FieldBody({ r, d, meetingId, book }: { r: RaceSummary; d?: RaceDetail; meetingId: number; book?: FormBook }) {
  const entries = byNumber(d?.entries ?? []);
  if (!entries.length) return <p className="border-t border-line p-5 text-[15px] text-muted">Field not published yet.</p>;
  const runners = entries.filter((e) => !e.scratched);
  const scratched = entries.filter((e) => e.scratched);
  const prices = runners.map(priceOf).filter(Boolean);
  const fav = Math.min(...prices.map((p) => Number(p!.slice(1))));
  const { views, pick } = hlViews(entries, book, /stand|ss/i.test(r.start_type ?? ""));
  const top = book ? runners.find((e) => e.horse_id === pick) : undefined;
  return (
    <div data-field>
      {isResult(r) && (
        <Link href={meetingHref("results", meetingId, r.race_number)} className="block border-t border-line bg-[#E7F3EC] px-4 py-2.5 text-[15px] font-semibold text-[#155C34] hover:underline sm:px-5">
          Result: {placings(d)?.replaceAll(",", " – ") ?? "see result"} →
        </Link>
      )}
      {top && (
        <p className="border-t border-line bg-[#FBF6EA] px-4 py-3 text-[15px] leading-snug text-[#33415A] sm:px-5">
          <b className="text-[#8A651A]">HL Favourite:</b> <b className="text-navy">{top.saddlecloth}. {top.horse_name}</b>. {views.get(top.horse_id)?.comment}
        </p>
      )}
      <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-2.5 sm:px-5">
        <p className="text-[14px] text-[#5B6B85]">{plural(runners.length, "runner")}. Select one for its form.</p>
        <FormToggle />
      </div>
      <div aria-hidden className={`${COLS} hidden! border-y border-line bg-[#F4F6FA] py-2 text-[13px] font-semibold text-[#5B6B85] md:grid!`}>
        <span>No.</span><span>Horse and trainer</span><span>Barrier</span><span>Form</span><span>Driver</span><span className="hidden lg:block">Last start</span><span className="text-right">Win</span><span />
      </div>
      <ol className="divide-y divide-line border-t border-line md:border-t-0">
        {runners.map((e) => {
          const p = priceOf(e);
          const h = book?.horses.get(e.horse_id);
          const v = views.get(e.horse_id);
          const move = Number(e.latest_prices.find((x) => x.market_type === "win")?.change_pct ?? 0);
          const driver = nameCase(e.driver_name);
          const finish = h?.last ? (h.last.position ? ordinal(h.last.position) : h.last.placing || "Unplaced") : null;
          return (
            <li key={e.horse_id}>
              <details className="group">
                <summary className={`${COLS} cursor-pointer list-none py-3 hover:bg-[#F7F8FB] group-open:bg-[#F4F6FA] [&::-webkit-details-marker]:hidden`}>
                  <span className="flex items-center gap-2">
                    <b className="w-6 text-right font-display text-[22px] leading-none tabular-nums text-navy">{e.saddlecloth ?? "–"}</b>
                    <Silk path={e.colours_image} size={30} title={e.colours} />
                  </span>
                  <span className="min-w-0">
                    <b className="block text-[17px] leading-tight text-navy">{e.horse_name}</b>
                    <span className="hidden truncate text-[14px] text-[#5B6B85] md:block">{nameCase(e.trainer_name) ?? ""}{e.emergency ? ` · Emergency ${e.emergency}` : ""}</span>
                    <span className="block text-[14px] text-[#5B6B85] md:hidden">Barrier {barrierText(e)}{driver ? ` · ${driver}` : ""}{e.emergency ? ` · Emergency ${e.emergency}` : ""}</span>
                    {e.form && <span className="mt-1 block md:hidden"><FormDots form={e.form} max={5} /></span>}
                  </span>
                  <span className="hidden text-[15px] font-semibold tabular-nums text-[#1B2A40] md:block">{barrierText(e)}</span>
                  <span className="hidden md:block">{e.form ? <FormDots form={e.form} max={5} /> : <span className="text-muted">–</span>}</span>
                  <span className="hidden truncate text-[15px] text-[#1B2A40] md:block">{driver ?? "–"}{e.driver_is_junior ? " (J)" : ""}</span>
                  <span className="hidden truncate text-[15px] text-[#1B2A40] lg:block">{h?.last ? <><b>{finish}</b> {h.last.venue}</> : "–"}</span>
                  <span className={`text-right text-[17px] font-bold tabular-nums ${p && Number(p.slice(1)) === fav ? "text-[#1E7B45]" : "text-navy"}`}>{p ?? "–"}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" className="text-[#5B6B85] transition group-open:rotate-180" aria-hidden><path d="M5 9l7 7 7-7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </summary>
                <div className="bg-[#F4F6FA] px-4 pb-5 pt-1 sm:px-5 md:pl-[98px]">
                  {v?.comment && <p className="max-w-[75ch] text-[16px] leading-snug text-navy">{v.comment}</p>}
                  <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                    {h?.last && (
                      <Detail label="Last start">
                        <b>{finish}</b> at {h.last.venue}{h.daysSince != null ? `, ${plural(h.daysSince, "day")} before this meeting` : ""}
                        {h.last.comment && <span className="block text-[14px] text-[#5B6B85]">{h.last.comment}</span>}
                      </Detail>
                    )}
                    {h && h.last14.starts > 0 && !thinForm(e, h) && (
                      <Detail label={h.last14.starts >= 14 ? "Last 14 starts" : "Recent starts"}>
                        {h.last14.starts < 14 ? `${plural(h.last14.starts, "start")}, ` : ""}{plural(h.last14.wins, "win")}, {plural(h.last14.places, "top-three finish").replace("finishs", "finishes")}
                      </Detail>
                    )}
                    {p && <Detail label="TAB win price">{p}{move && Number.isFinite(move) ? `, ${move < 0 ? "in" : "out"} ${Math.abs(Math.round(move))}% since it opened` : ""}</Detail>}
                    <Detail label="Driver">
                      <PersonLink id={e.driver_id} name={e.driver_name} />
                      {e.driver_id && recent(book?.drivers.get(e.driver_id)) && <span className="block text-[14px] text-[#5B6B85]">{recent(book?.drivers.get(e.driver_id))}</span>}
                    </Detail>
                    <Detail label="Trainer">
                      <PersonLink id={e.trainer_id} name={e.trainer_name} />
                      {e.trainer_id && recent(book?.trainers.get(e.trainer_id)) && <span className="block text-[14px] text-[#5B6B85]">{recent(book?.trainers.get(e.trainer_id))}</span>}
                    </Detail>
                    {h && (h.sire || h.dam) && <Detail label="Breeding">{[h.sire, h.dam].filter(Boolean).join(" × ")}</Detail>}
                  </dl>
                  <Link href={horseHref(e.horse_id)} className="mt-4 inline-block text-[15px] font-semibold text-blue hover:underline">{e.horse_name}&rsquo;s full profile →</Link>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
      {scratched.length > 0 && (
        <p className="border-t border-line px-4 py-3 text-[15px] text-[#5B6B85] sm:px-5">
          <b className="text-red">Scratched:</b>{" "}
          {scratched.map((e, i) => <span key={e.horse_id}>{i ? ", " : ""}<Link href={horseHref(e.horse_id)} className="hover:underline">{e.saddlecloth != null ? `${e.saddlecloth}. ` : ""}{e.horse_name}</Link></span>)}
        </p>
      )}
      {book && <p className="border-t border-line px-4 py-2.5 text-[13px] text-muted sm:px-5">The HL Favourite and comments are worked out automatically from form, draw, driver and trainer results, and the market. The shortest price is in green.</p>}
    </div>
  );
}

const MEDAL = ["bg-[#D9A53A] text-[#1d1500]", "bg-[#B8C0CC] text-[#1F2937]", "bg-[#C08457] text-white"];

export function ResultBody({ r, d, unit, meetingId, book }: { r: RaceSummary; d?: RaceDetail; unit: "m" | "L"; meetingId: number; book?: FormBook }) {
  if (!isResult(r)) {
    return (
      <Link href={meetingHref("fields", meetingId, r.race_number)} className="flex items-center gap-2 border-t border-line p-5 text-[15px] font-semibold text-blue hover:underline">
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
      <ol className="grid gap-3 border-t border-line bg-[#F4F6FA] p-4 md:grid-cols-3 md:items-start">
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

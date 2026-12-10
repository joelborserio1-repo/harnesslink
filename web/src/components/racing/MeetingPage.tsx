import Link from "next/link";
import Silk from "@/components/racing/Silk";
import { byNumber, finishOrder, firstToRun, isResult, margin, meetingHref, nameCase, placings, raceMeta } from "@/components/racing/board";
import { winPrice, type Entry, type Meeting, type RaceDetail, type RaceSummary } from "@/lib/harnesslink";
import { dayLabel, dayHref, dividendLines, horseHref, money, ordinal, personHref, raceClock, raceHref, raceTime, youtubeId, type RacingView } from "@/lib/racingLinks";

// One meeting, every race on the page: the field (fields) or the full result
// (results). Race chips in the header jump to #rN. Horses, trainers and drivers
// link to their profiles.
export default function MeetingPage({ m, view, details }: { m: Meeting; view: RacingView; details: Map<number, RaceDetail> }) {
  const country = m.country === "NZ" ? "nz" : "au";
  const nextId = firstToRun([m])?.id ?? null;
  const done = m.races.filter(isResult).length;
  const track = m.races.map((r) => details.get(r.id)?.track_condition).find(Boolean);
  const tab = (active: boolean) =>
    `flex h-9 items-center rounded-[8px] px-4 text-[14px] font-semibold ${active ? "bg-white text-navy" : "border border-white/40 text-white hover:bg-white/10"}`;

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="bg-navy text-white">
        <div className="wrap flex flex-col gap-4 py-5">
          <nav aria-label="Breadcrumb" className="flex flex-wrap gap-1.5 text-[13px] text-white/70">
            <Link href={dayHref(country, view, m.meeting_date)} className="text-white hover:underline">{view === "fields" ? "Fields" : "Results"}</Link>
            <span aria-hidden="true">›</span>
            <Link href={dayHref(country, view, m.meeting_date)} className="hover:underline">{dayLabel(m.meeting_date, { weekday: "short", day: "numeric", month: "short" })}</Link>
            <span aria-hidden="true">›</span>
            <span>{m.venue}</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-[40px] font-bold uppercase leading-none sm:text-[48px]">
                {m.venue} <span className="text-[20px] text-white/70">{m.country}</span>
              </h1>
              <p className="mt-1.5 text-[15px] text-white/75">
                {dayLabel(m.meeting_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {m.races.length} races
                {done ? ` · ${done} resulted` : ""}
                {track ? ` · track ${track}` : ""}
              </p>
            </div>
            <nav aria-label="Meeting" className="flex gap-2">
              <Link href={meetingHref("fields", m.id)} className={tab(view === "fields")} aria-current={view === "fields" ? "page" : undefined}>Fields</Link>
              <Link href={meetingHref("results", m.id)} className={tab(view === "results")} aria-current={view === "results" ? "page" : undefined}>Results</Link>
            </nav>
          </div>
          <nav aria-label="Races" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {m.races.map((r) => {
              const sub = view === "results" && isResult(r) ? (placings(details.get(r.id)) ?? "Result") : isResult(r) ? "Result" : raceTime(r.start_time, m.timezone);
              return (
                <a
                  key={r.id}
                  href={`#r${r.race_number}`}
                  className={`flex min-w-[64px] shrink-0 flex-col items-center justify-center rounded-[10px] px-2 py-1.5 ${r.id === nextId ? "bg-amber text-[#1d1500]" : "bg-white/15 hover:bg-white/25"}`}
                >
                  <span className="text-[15px] font-bold">R{r.race_number}</span>
                  <span className="text-[12px] tabular-nums opacity-80">{sub}</span>
                </a>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="wrap flex flex-col gap-5 py-6">
        {m.races.map((r) => {
          const d = details.get(r.id);
          return view === "results" ? (
            <ResultRace key={r.id} r={r} d={d} tz={m.timezone} meetingId={m.id} unit={m.country === "NZ" ? "L" : "m"} />
          ) : (
            <FieldRace key={r.id} r={r} d={d} tz={m.timezone} isNext={r.id === nextId} meetingId={m.id} />
          );
        })}
        <p className="text-[12px] text-muted">Fields and results from HRNZ and TAB, stored by HarnessLink. Odds are TAB fixed odds and can change. Gamble responsibly.</p>
      </main>
    </div>
  );
}

function RaceHead({ r, d, tz, badge, tone, children }: { r: RaceSummary; d?: RaceDetail; tz: string; badge: string; tone: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-4 p-4 sm:px-5">
      <div className="w-16 shrink-0 overflow-hidden rounded-[10px] text-center text-white">
        <div className={`font-display text-[34px] font-bold leading-[46px] ${tone}`}>{r.race_number}</div>
        <div className="bg-navy py-0.5 text-[11px] font-bold uppercase tracking-[0.06em]">{badge}</div>
      </div>
      <div className="min-w-0 flex-1 basis-[260px]">
        <h2 className="text-[21px] font-bold leading-tight text-ink">
          <Link href={raceHref(r.id)} className="hover:text-blue">{d?.major_race_name || r.name || `Race ${r.race_number}`}</Link>
        </h2>
        <p className="mt-1 text-[13.5px] text-[#33415A]">
          {[raceTime(r.start_time, tz), raceMeta(r), money(r.stakes_total), r.starters ? `${r.starters} starters` : null].filter(Boolean).join(" · ")}
        </p>
        {d?.conditions && <p className="mt-0.5 text-[12.5px] text-muted">{d.conditions}</p>}
        {children}
      </div>
      <Link href={raceHref(r.id)} className="flex h-10 items-center gap-2 rounded-[10px] border border-line px-4 text-[14px] font-bold text-navy hover:border-navy">
        Race page <span aria-hidden="true">›</span>
      </Link>
    </div>
  );
}

const th = "px-3 py-2 text-left text-[11px] font-bold uppercase tracking-[0.1em] text-muted";
const td = "px-3 py-2.5 align-middle";

function People({ e }: { e: Entry }) {
  return (
    <>
      T:{" "}
      {e.trainer_id ? <Link href={personHref(e.trainer_id)} className="text-blue hover:underline">{nameCase(e.trainer_name)}</Link> : (nameCase(e.trainer_name) ?? "–")}
      {" · "}D:{" "}
      {e.driver_id ? <Link href={personHref(e.driver_id)} className="text-blue hover:underline">{nameCase(e.driver_name)}</Link> : (nameCase(e.driver_name) ?? "–")}
      {e.driver_is_junior ? " (J)" : ""}
    </>
  );
}

function Person({ id, name, junior }: { id: number | null; name: string | null; junior?: boolean | null }) {
  if (!name) return <>–</>;
  return (
    <>
      {id ? <Link href={personHref(id)} className="text-blue hover:underline">{nameCase(name)}</Link> : nameCase(name)}
      {junior ? <span className="text-muted"> (J)</span> : null}
    </>
  );
}

function Horse({ e }: { e: Entry }) {
  return (
    <Link href={horseHref(e.horse_id)} className="font-bold uppercase text-navy hover:text-blue">
      {e.saddlecloth != null && <span className="tabular-nums">{e.saddlecloth}. </span>}
      {e.horse_name}
    </Link>
  );
}

const price = (e: Entry) => {
  const p = winPrice(e);
  return p ? `$${p.toFixed(2)}` : null;
};

function FieldRace({ r, d, tz, isNext, meetingId }: { r: RaceSummary; d?: RaceDetail; tz: string; isNext: boolean; meetingId: number }) {
  const entries = byNumber(d?.entries ?? []);
  const res = isResult(r);
  return (
    <section id={`r${r.race_number}`} className="scroll-mt-4 overflow-hidden rounded-[10px] border border-line bg-white">
      <RaceHead r={r} d={d} tz={tz} badge={res ? "Result" : isNext ? "Next" : "Field"} tone={isNext ? "bg-amber text-[#1d1500]!" : "bg-[#0B3F8F]"}>
        {res && (
          <Link href={meetingHref("results", meetingId, r.race_number)} className="mt-1 inline-block text-[13.5px] font-semibold text-blue hover:underline">
            Result: {placings(d) ?? "see result"} ›
          </Link>
        )}
      </RaceHead>
      {entries.length === 0 ? (
        <p className="border-t border-line px-5 py-4 text-[14px] text-muted">Field not published yet.</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto border-t border-line md:block">
            <table className="w-full min-w-[820px] border-collapse text-[14px]">
              <thead className="bg-mist">
                <tr>
                  <th className={th}>Horse</th>
                  <th className={th}>Form</th>
                  <th className={th}>BR</th>
                  <th className={th}>Trainer</th>
                  <th className={th}>Driver</th>
                  <th className={`${th} text-right!`}>Win</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.horse_id} className={`border-t border-line ${e.scratched ? "text-muted line-through" : ""}`}>
                    <td className={td}>
                      <span className="flex items-center gap-2.5">
                        <Silk path={e.colours_image} size={22} title={e.colours} />
                        <span className="min-w-0">
                          <Horse e={e} />
                          {e.emergency ? <span className="ml-1.5 rounded bg-mist px-1.5 text-[11px] font-bold text-muted no-underline">EM{e.emergency}</span> : null}
                          {e.scratched ? <span className="ml-1.5 rounded bg-[#FDECEC] px-1.5 text-[11px] font-bold text-red no-underline">SCR</span> : null}
                        </span>
                      </span>
                    </td>
                    <td className={`${td} tabular-nums text-[#33415A]`}>{e.form ?? "–"}</td>
                    <td className={`${td} tabular-nums`}>{e.barrier ?? "–"}{e.handicap_m ? <span className="text-muted"> {e.handicap_m}m</span> : null}</td>
                    <td className={td}><Person id={e.trainer_id} name={e.trainer_name} /></td>
                    <td className={td}><Person id={e.driver_id} name={e.driver_name} junior={e.driver_is_junior} /></td>
                    <td className={`${td} text-right`}>
                      {!e.scratched && price(e) && <span className="inline-block min-w-[58px] rounded-[8px] bg-[#E8ECF4] px-2 py-1 text-center font-bold tabular-nums text-navy">{price(e)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ol className="divide-y divide-line border-t border-line md:hidden">
            {entries.map((e) => (
              <li key={e.horse_id} className={`flex items-center gap-3 px-4 py-3 ${e.scratched ? "opacity-50" : ""}`}>
                <Silk path={e.colours_image} size={26} title={e.colours} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15.5px] ${e.scratched ? "line-through" : ""}`}><Horse e={e} /></span>
                  <span className="block text-[12.5px] text-muted"><People e={e} /></span>
                  <span className="block text-[12.5px] tabular-nums text-[#33415A]">
                    {[e.barrier && `BR ${e.barrier}`, e.form && `Form ${e.form}`, e.scratched && "Scratched", e.emergency && `Emergency ${e.emergency}`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {!e.scratched && price(e) && <span className="min-w-[56px] rounded-[8px] bg-[#E8ECF4] py-1.5 text-center text-[15px] font-bold tabular-nums text-navy">{price(e)}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

const PLACE = "bg-[#1E7B45] text-white";

function ResultRace({ r, d, tz, meetingId, unit }: { r: RaceSummary; d?: RaceDetail; tz: string; meetingId: number; unit: "m" | "L" }) {
  if (!isResult(r)) {
    return (
      <section id={`r${r.race_number}`} className="scroll-mt-4 overflow-hidden rounded-[10px] border border-line bg-white">
        <RaceHead r={r} d={d} tz={tz} badge="Soon" tone="bg-[#8A96A8]">
          <Link href={meetingHref("fields", meetingId, r.race_number)} className="mt-1 inline-block text-[13.5px] font-semibold text-blue hover:underline">
            Not run yet · see the field ›
          </Link>
        </RaceHead>
      </section>
    );
  }
  const order = finishOrder(d?.entries ?? []);
  const scratched = byNumber((d?.entries ?? []).filter((e) => e.scratched));
  const video = youtubeId(d?.video_url);
  const facts = [
    ["Track", d?.track_condition],
    ["Winning time", raceClock(d?.win_time)],
    ["Mile rate", raceClock(d?.mile_rate)],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  const divs = d?.dividends_text ? dividendLines(d.dividends_text) : [];

  return (
    <section id={`r${r.race_number}`} className="scroll-mt-4 overflow-hidden rounded-[10px] border border-line bg-white">
      <RaceHead r={r} d={d} tz={tz} badge="Result" tone="bg-[#1E7B45]">
        <p className="mt-1 text-[13.5px] text-[#33415A]">Placings <b className="text-ink">{(placings(d) ?? "–").replaceAll(",", " – ")}</b></p>
      </RaceHead>
      {video && (
        <div className="-mt-2 px-4 pb-3 sm:px-5">
          <Link href={`${raceHref(r.id)}#replay`} className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-navy px-4 text-[14px] font-bold text-white hover:bg-navy-deep">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
            Watch replay
          </Link>
        </div>
      )}
      {order.length === 0 ? (
        <p className="border-t border-line px-5 py-4 text-[14px] text-muted">Placings not published yet.</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto border-t border-line md:block">
            <table className="w-full min-w-[900px] border-collapse text-[14px]">
              <thead className="bg-mist">
                <tr>
                  <th className={th}>Pl.</th>
                  <th className={th}>Horse</th>
                  <th className={th}>Prize</th>
                  <th className={th}>BR</th>
                  <th className={th}>Trainer</th>
                  <th className={th}>Driver</th>
                  <th className={th}>Margin</th>
                  <th className={th}>SP</th>
                  <th className={th}>Stewards</th>
                </tr>
              </thead>
              <tbody>
                {order.map((e) => (
                  <tr key={e.horse_id} className="border-t border-line">
                    <td className={td}><PlaceBadge e={e} /></td>
                    <td className={td}>
                      <span className="flex items-center gap-2.5"><Silk path={e.colours_image} size={22} title={e.colours} /><Horse e={e} /></span>
                    </td>
                    <td className={`${td} tabular-nums`}>{Number(e.stakes_won) > 0 ? money(e.stakes_won) : "–"}</td>
                    <td className={`${td} tabular-nums`}>{e.barrier ?? "–"}</td>
                    <td className={td}><Person id={e.trainer_id} name={e.trainer_name} /></td>
                    <td className={td}><Person id={e.driver_id} name={e.driver_name} junior={e.driver_is_junior} /></td>
                    <td className={`${td} tabular-nums`}>{e.position && e.position > 1 ? (margin(e.margin_lengths, unit) ?? "–") : "–"}</td>
                    <td className={`${td} tabular-nums`}>{price(e) ?? "–"}</td>
                    <td className={`${td} max-w-[260px] text-[12.5px] text-[#33415A]`}>{e.review_comment ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ol className="divide-y divide-line border-t border-line md:hidden">
            {order.map((e) => (
              <li key={e.horse_id} className="flex items-start gap-3 px-4 py-3">
                <PlaceBadge e={e} big />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px]"><Horse e={e} /></span>
                  <span className="block text-[12.5px] text-muted"><People e={e} /></span>
                  <span className="block text-[12.5px] tabular-nums text-[#33415A]">
                    {[e.barrier && `BR ${e.barrier}`, e.position && e.position > 1 && margin(e.margin_lengths, unit), price(e), Number(e.stakes_won) > 0 && money(e.stakes_won)].filter(Boolean).join(" · ")}
                  </span>
                  {e.review_comment && <span className="mt-0.5 block text-[12px] italic text-muted">{e.review_comment}</span>}
                </span>
                <Silk path={e.colours_image} size={22} title={e.colours} />
              </li>
            ))}
          </ol>
        </>
      )}
      {(facts.length > 0 || divs.length > 0 || scratched.length > 0) && (
        <div className="flex flex-col gap-3 border-t border-line px-4 py-4 sm:px-5">
          {facts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {facts.map(([k, v]) => (
                <span key={k} className="flex flex-col rounded-[10px] bg-mist px-3 py-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{k}</span>
                  <span className="font-bold tabular-nums">{v}</span>
                </span>
              ))}
            </div>
          )}
          {divs.length > 0 && <p className="text-[13px] text-[#33415A]"><b className="text-ink">Dividends:</b> {divs.join(" · ")}</p>}
          {scratched.length > 0 && (
            <p className="text-[13px] text-[#33415A]">
              <b className="text-red">Scratchings:</b>{" "}
              {scratched.map((e, i) => (
                <span key={e.horse_id}>{i ? ", " : ""}<Link href={horseHref(e.horse_id)} className="text-blue hover:underline">{e.saddlecloth != null ? `${e.saddlecloth}. ` : ""}{e.horse_name}</Link></span>
              ))}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function PlaceBadge({ e, big }: { e: Entry; big?: boolean }) {
  const p = e.position;
  const label = p ? ordinal(p) : (e.placing ?? "–");
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-[6px] font-bold ${big ? "h-10 w-11 text-[14px]" : "h-7 w-10 text-[13px]"} ${p && p <= 3 ? PLACE : "bg-mist text-muted"}`}>
      {label}
    </span>
  );
}

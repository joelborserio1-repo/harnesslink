import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Silk from "@/components/racing/Silk";
import { nameCase } from "@/components/racing/board";
import { Place, ProfileHeader, WinRing, card, cardTitle, daysSince, page, pct, record, tally, td, th, type Tally } from "@/components/racing/profile";
import Icon from "@/components/racing/icons";
import { articlePath, searchArticles } from "@/lib/api";
import { getHorse, getRace, type RunLine } from "@/lib/harnesslink";
import { sireHref } from "@/lib/sires";
import { dayLabel, money, personHref, raceClock, raceHref, todayIn, youtubeId } from "@/lib/racingLinks";

type Props = { params: Promise<{ id: string }> };
const horseId = async (p: Props["params"]) => { const n = Number((await p).id); return Number.isInteger(n) && n > 0 ? n : null; };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = await horseId(params);
  const h = id ? await getHorse(id) : null;
  return h ? { title: `${h.name} – form and results` } : {};
}

/** Whole years between a YYYY-MM-DD birth date and today. */
function ageOn(birth: string, today: string) {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return today.slice(5) < birth.slice(5) ? years - 1 : years;
}

const num = (v: string | number | null | undefined) => (v == null || v === "" || Number(v) === 0 ? null : Number(v));

function Person({ id, name }: { id: number | null; name: string | null }) {
  if (!name) return <>–</>;
  return id ? <Link href={personHref(id)} className="text-blue hover:underline">{nameCase(name)}</Link> : <>{nameCase(name)}</>;
}

// "King Of Swing (nz)" → "King Of Swing (NZ)".
const suffixUp = (n: string) => n.replace(/\(([a-z]{2,3})\)/gi, (_, c: string) => `(${c.toUpperCase()})`);

// 0 → "Today", 1 → "Yesterday", n → "n days ago".
const sinceLabel = (d: number | null | undefined) => (d == null ? "–" : d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`);

export default async function HorsePage({ params }: Props) {
  const id = await horseId(params);
  const h = id ? await getHorse(id) : null;
  if (!h) notFound();

  const today = todayIn("Pacific/Auckland");
  const upcoming = h.runs.filter((r) => !r.placing && !r.scratched && r.meeting_date >= today).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date));
  const past = h.runs.filter((r) => !upcoming.includes(r) && !r.scratched).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date));
  const ran = past.filter((r) => r.placing);
  const latest = ran[0];
  const [latestRace, news] = await Promise.all([
    latest ? getRace(latest.race_id, true) : null,
    searchArticles(h.name).then((s) => s.articles.slice(0, 4)).catch(() => []),
  ]);
  const replay = latestRace && youtubeId(latestRace.video_url) ? `${raceHref(latestRace.id)}#replay` : null;

  // HRNZ's career figures when we have them (whole career), else what we hold.
  const life = h.career.lifetime.find((l) => !l.description || /total|all|life/i.test(l.description)) ?? h.career.lifetime[0];
  const career: Tally = life
    ? { starts: life.starts, wins: life.firsts, seconds: life.seconds, thirds: life.thirds, stakes: Number(life.stakes ?? 0) }
    : { ...h.record, stakes: Number(h.record.stakes ?? 0) };
  const last12 = tally(ran.slice(0, 12));
  const foaled = h.foal_date ? Number(h.foal_date.slice(0, 4)) : h.foal_season;
  const age = h.foal_date ? ageOn(h.foal_date, today) : foaled ? Number(today.slice(0, 4)) - foaled : null;
  const gait = h.gait ? ({ pace: "Pacer", trot: "Trotter" }[h.gait.toLowerCase()] ?? h.gait) : null;
  const about = [age != null && `${age}yo`, h.colour?.toLowerCase(), h.sex?.toLowerCase(), gait?.toLowerCase()].filter(Boolean).join(" ");
  const lastWin = ran.find((r) => r.position === 1);

  // Record by distance band and by track, from the runs we hold.
  const group = (key: (r: RunLine) => string | null) =>
    [...ran.reduce((m, r) => { const k = key(r); if (k) m.set(k, [...(m.get(k) ?? []), r]); return m; }, new Map<string, RunLine[]>())]
      .map(([k, rs]) => ({ k, t: tally(rs) }))
      .sort((a, b) => b.t.starts - a.t.starts);
  const band = (d: number | null) => (!d ? null : d < 1800 ? "Under 1800m" : d < 2200 ? "1800–2199m" : d < 2700 ? "2200–2699m" : "2700m+");
  const byDistance = group((r) => band(r.distance_m));
  const byTrack = group((r) => r.venue).slice(0, 6);

  return (
    <div className={page}>
      <ProfileHeader
        crumbs={[{ label: "Racing", href: "/racing/" }, { label: "Horses" }, { label: h.name }]}
        avatar={<span className="grid h-[76px] w-16 shrink-0 place-items-center rounded-[12px] bg-[#F1F3F7]"><Silk path={h.colours_image} size={48} title={h.colours} /></span>}
        title={h.name}
        suffix={h.country}
        lines={[
          about && `${about}${h.foal_date ? ` · foaled ${dayLabel(h.foal_date, { day: "numeric", month: "short", year: "numeric" })}` : ""}`,
          (h.sire || h.dam) && `${h.sire ?? "Unknown"} – ${h.dam ?? "Unknown"}`,
          h.form_recent && <span className="font-semibold tabular-nums tracking-[0.06em]">Form {h.form_recent}</span>,
        ]}
        aside={
          replay && (
            <Link href={replay} className="flex h-10 items-center gap-2 rounded-[10px] bg-navy px-4 text-[14px] font-bold text-white hover:bg-navy-deep">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
              Latest replay
            </Link>
          )
        }
        stats={[
          { label: "Career", value: record(career) },
          { label: "Win %", value: pct(career.wins, career.starts) },
          { label: "Place %", value: pct(career.wins + career.seconds + career.thirds, career.starts) },
          { label: life ? "Prizemoney" : "Prizemoney (our data)", value: money(career.stakes) ?? "–" },
          { label: "Best mile rate", value: raceClock(h.best_mile_rate) ?? "–" },
          ...(h.rating ? [{ label: "Rating", value: h.rating }] : []),
        ]}
      />

      <div className="wrap grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="grid gap-4 md:grid-cols-2">
            <WinRing title={life ? "Career" : "Our data"} t={career} footer={<><span>{record(career)}</span><span>{money(career.stakes) ?? ""}</span></>} />
            <WinRing title={`Last ${last12.starts || ""} starts`} t={last12} footer={<><span>{record(last12)}</span><span>{money(last12.stakes) ?? ""}</span></>} />
          </div>

          <details className={`${card} group`}>
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
              <h2 className={cardTitle}>Form and results</h2>
              <span className="hidden items-center gap-1 sm:flex" aria-hidden="true">
                {ran.slice(0, 6).map((r) => (
                  <span key={r.race_id} className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${r.position === 1 ? "bg-[#1E7B45] text-white" : r.position && r.position <= 3 ? "bg-[#DCE7FB] text-[#1A4BB5]" : "bg-[#EEF0F3] text-[#7A8190]"}`}>{r.position ?? r.placing ?? "–"}</span>
                ))}
              </span>
              <span className="ml-auto flex items-center gap-2 text-[13.5px] font-semibold text-blue">
                <span className="group-open:hidden">Show all {past.length} runs</span><span className="hidden group-open:inline">Hide</span>
                <svg viewBox="0 0 24 24" className="h-5 w-5 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </span>
            </summary>
            {past.length ? (
              <>
                <div className="mt-3 hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[900px] border-collapse text-[14px]">
                    <thead className="bg-mist">
                      <tr><th className={th}>Pl</th><th className={th}>Date</th><th className={th}>Race</th><th className={th}>Dist</th><th className={th}>BR</th><th className={th}>Margin</th><th className={th}>Mile rate</th><th className={th}>Driver</th><th className={th}>Prize</th></tr>
                    </thead>
                    <tbody>
                      {past.slice(0, 25).map((r) => (
                        <tr key={r.race_id} className="border-t border-line align-top">
                          <td className={td}><Place position={r.position} placing={r.placing} /></td>
                          <td className={`${td} whitespace-nowrap tabular-nums`}>{dayLabel(r.meeting_date, { day: "numeric", month: "short", year: "2-digit" })}</td>
                          <td className={td}>
                            <Link href={raceHref(r.race_id)} className="font-semibold text-ink hover:text-blue">{r.venue} R{r.race_number}</Link>
                            <span className="block max-w-[300px] truncate text-[12.5px] text-muted">{r.major_race_name ?? r.race_name ?? r.class_short ?? ""}</span>
                            {r.review_comment && <span className="block max-w-[300px] text-[12px] italic text-muted">{r.review_comment}</span>}
                          </td>
                          <td className={`${td} tabular-nums`}>{r.distance_m ? `${r.distance_m}m` : "–"}</td>
                          <td className={`${td} tabular-nums`}>{r.barrier ?? "–"}</td>
                          <td className={`${td} tabular-nums`}>{r.position && r.position > 1 ? (num(r.margin_lengths) ?? r.margin_lengths ?? "–") : "–"}</td>
                          <td className={`${td} tabular-nums`}>{raceClock(r.mile_rate) ?? "–"}</td>
                          <td className={td}><Person id={r.driver_id} name={r.driver_name} /></td>
                          <td className={`${td} tabular-nums`}>{num(r.stakes_won) ? money(r.stakes_won) : "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ol className="mt-3 divide-y divide-line border-t border-line md:hidden">
                  {past.slice(0, 25).map((r) => (
                    <li key={r.race_id} className="flex items-start gap-3 px-4 py-3">
                      <Place position={r.position} placing={r.placing} />
                      <span className="min-w-0 flex-1">
                        <Link href={raceHref(r.race_id)} className="block font-semibold text-ink">{r.venue} R{r.race_number} · {dayLabel(r.meeting_date, { day: "numeric", month: "short", year: "2-digit" })}</Link>
                        <span className="block text-[12.5px] text-muted">
                          {[r.distance_m && `${r.distance_m}m`, r.barrier && `BR ${r.barrier}`, raceClock(r.mile_rate), num(r.stakes_won) && money(r.stakes_won)].filter(Boolean).join(" · ")}
                        </span>
                        <span className="block text-[12.5px] text-muted">D: <Person id={r.driver_id} name={r.driver_name} /></span>
                        {r.review_comment && <span className="block text-[12px] italic text-muted">{r.review_comment}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="px-4 py-8 text-center text-sm text-muted">No runs in our data yet.</p>
            )}
          </details>

          {(byDistance.length > 0 || byTrack.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {[["By distance", byDistance], ["By track", byTrack]].map(([title, rows]) => (
                <section key={title as string} className={`${card} p-4`}>
                  <h2 className={cardTitle}>{title as string}</h2>
                  <ul className="mt-2 divide-y divide-line text-[14px]">
                    {(rows as typeof byTrack).map(({ k, t }) => (
                      <li key={k} className="flex justify-between gap-3 py-2"><span>{k}</span><span className="tabular-nums text-[#33415A]">{record(t)} · {pct(t.wins, t.starts, 0)}</span></li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          <section>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-[22px] font-bold uppercase text-navy"><Icon name="note" size={22} />In the news</h2>
              <Link href={`/search/?q=${encodeURIComponent(h.name)}`} className="text-[14px] font-semibold text-blue hover:underline">All stories ›</Link>
            </div>
            {news.length === 0 ? (
              <p className={`${card} px-4 py-5 text-[14.5px] text-muted`}>No HarnessLink stories mention {h.name} yet.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {news.map((a) => (
                  <li key={a.id}>
                    <Link href={articlePath(a.slug)} className={`${card} flex h-full gap-3 p-3 hover:border-navy`}>
                      {a.image?.src && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.image.src} alt="" loading="lazy" className="h-[72px] w-[96px] shrink-0 rounded-[8px] object-cover" />
                      )}
                      <span className="min-w-0">
                        <b className="line-clamp-2 text-[15px] leading-snug text-ink">{a.title}</b>
                        {a.published_at && <span className="mt-1 block text-[12.5px] text-muted">{dayLabel(a.published_at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          {upcoming[0] && (
            <section className={`${card} p-4`}>
              <h2 className={cardTitle}>Next start</h2>
              <Link href={raceHref(upcoming[0].race_id)} className="mt-2 block text-[17px] font-bold text-ink hover:text-blue">{upcoming[0].venue} R{upcoming[0].race_number}</Link>
              <p className="text-[13.5px] text-muted">
                {dayLabel(upcoming[0].meeting_date, { weekday: "long", day: "numeric", month: "long" })}
                {upcoming[0].barrier ? ` · Barrier ${upcoming[0].barrier}` : ""}
                {upcoming[0].driver_name ? ` · D: ${nameCase(upcoming[0].driver_name)}` : ""}
              </p>
            </section>
          )}
          <section className={`${card} p-4`}>
            <h2 className={cardTitle}>Connections</h2>
            <dl className="mt-2 divide-y divide-line text-[14px]">
              {[
                ["Trainer", <Person key="t" id={h.trainer_id} name={h.trainer_name} />],
                ["Last driver", latest ? <Person key="d" id={latest.driver_id} name={latest.driver_name} /> : "–"],
                ["Owner", h.owner ?? "–"],
                ["Breeder", h.breeder ?? "–"],
                ...(h.colours ? [["Colours", h.colours]] : []),
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>
              ))}
            </dl>
          </section>
          <section className={`${card} p-4`}>
            <h2 className={cardTitle}>At a glance</h2>
            {/* Three quick numbers, then the pedigree as a line (names don't suit big condensed type). */}
            <dl className="mt-2 divide-y divide-line">
              {([
                ["Last start", sinceLabel(daysSince(latest?.meeting_date, today)), "clock"],
                ["Last win", lastWin ? sinceLabel(daysSince(lastWin.meeting_date, today)) : "No wins yet", "trophy"],
                ["Group 1 wins", String(h.group1_wins ?? 0), "flag"],
              ] as const).map(([k, v, icon]) => (
                <div key={k} className="flex items-center justify-between gap-3 py-2">
                  <dt className="flex items-center gap-2 text-[14px] text-[#5B6B85]">
                    <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[#EEF1F6] text-navy"><Icon name={icon} size={14} /></span>{k}
                  </dt>
                  <dd className="text-[15px] font-bold text-navy">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 rounded-[10px] border border-line px-3 py-2.5">
              <p className="text-[12px] text-[#5B6B85]">Pedigree</p>
              <p className="mt-0.5 text-[15.5px] leading-snug text-ink">
                {h.sire ? <Link href={sireHref(h.sire)} className="font-semibold text-navy hover:text-blue hover:underline">{suffixUp(h.sire)}</Link> : <span className="text-[#5B6B85]">Sire unknown</span>}
                <span className="px-1.5 text-[#5B6B85]">×</span>
                {h.dam ? <span className="font-semibold">{suffixUp(h.dam)}</span> : <span className="text-[#5B6B85]">dam unknown</span>}
              </p>
              {(h.foal_date || foaled) && (
                <p className="mt-1.5 flex items-center gap-1.5 border-t border-line pt-1.5 text-[13.5px] text-[#33415A]">
                  <Icon name="calendar" size={14} className="text-[#5B6B85]" />
                  Foaled {h.foal_date ? dayLabel(h.foal_date, { day: "numeric", month: "short", year: "numeric" }) : foaled}
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

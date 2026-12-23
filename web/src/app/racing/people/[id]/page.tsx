import type { Metadata } from "next";
import Link from "@/components/HoverLink";
import { notFound } from "next/navigation";
import Silk from "@/components/racing/Silk";
import { meetingHref, nameCase } from "@/components/racing/board";
import { Initials, Place, card, page, pct, record, tabClass, tally, type Tally } from "@/components/racing/profile";
import { articlePath, searchArticles } from "@/lib/api";
import { getPerson, getRaces, winPrice, type RaceDetail, type RunLine } from "@/lib/harnesslink";
import { dayLabel, horseHref, money, personHref, raceHref, raceTime, todayIn } from "@/lib/racingLinks";

// A trainer or driver as Harnesslink sees them: what they have running next
// and how the TAB market rates it, how their form is moving, who they win
// with, where they win, their big days, and what we've written about them.
// Built from the HRNZ/HRA results we store, TAB prices and our own stories.

type Role = "driver" | "trainer";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ as?: string }> };
const personId = async (p: Props["params"]) => { const n = Number((await p).id); return Number.isInteger(n) && n > 0 ? n : null; };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = await personId(params);
  const p = id ? await getPerson(id) : null;
  return p ? { title: `${nameCase(p.name)} – form, next runners and big wins` } : {};
}

const DAY = 86_400_000;
const head = "font-display text-[22px] font-bold uppercase tracking-[0.03em] text-navy";
const sub = "text-[13px] text-muted";

function Who({ id, name }: { id: number | null; name: string | null }) {
  if (!name) return <>–</>;
  return id ? <Link href={personHref(id)} className="text-blue hover:underline">{nameCase(name)}</Link> : <>{nameCase(name)}</>;
}

/** Market position of a runner in its race: 1 = favourite. */
function marketRank(d: RaceDetail | undefined, horseId: number) {
  if (!d) return null;
  const priced = d.entries.filter((e) => !e.scratched && winPrice(e) !== null).sort((a, b) => winPrice(a)! - winPrice(b)!);
  const i = priced.findIndex((e) => e.horse_id === horseId);
  return i < 0 ? null : { rank: i + 1, of: priced.length, price: winPrice(priced[i])! };
}
const rankLabel = (r: number) => (r === 1 ? "Favourite" : r === 2 ? "2nd favourite" : r === 3 ? "3rd favourite" : `${r}th in the market`);

export default async function PersonPage({ params, searchParams }: Props) {
  const id = await personId(params);
  const p = id ? await getPerson(id) : null;
  if (!p) notFound();

  const name = nameCase(p.name) ?? p.name;
  const drives = p.runs.filter((r) => r.driver_id === p.id);
  const trains = p.runs.filter((r) => r.trainer_id === p.id);
  const asked = (await searchParams).as;
  const role: Role = asked === "trainer" || asked === "driver" ? asked : drives.length >= trains.length ? "driver" : "trainer";
  const mine = role === "driver" ? drives : trains;
  const noun = role === "driver" ? "drives" : "runners";

  const today = todayIn("Pacific/Auckland");
  const now = Date.parse(today);
  const year = today.slice(0, 4);
  const upcoming = mine
    .filter((r) => !r.placing && !r.scratched && r.meeting_date >= today)
    .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date) || a.race_number - b.race_number);
  const results = mine.filter((r) => r.placing && !r.scratched).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date));
  const ago = (r: RunLine) => (now - Date.parse(r.meeting_date)) / DAY;

  const [details, news] = await Promise.all([
    getRaces(upcoming.slice(0, 12).map((r) => r.race_id)),
    searchArticles(name).then((s) => s.articles.slice(0, 4)).catch(() => []),
  ]);

  const season = tally(results.filter((r) => r.meeting_date.startsWith(year)));
  const last30 = tally(results.filter((r) => ago(r) <= 30));
  const allTime = tally(results);
  const base = season.starts >= 20 ? season : allTime;
  const trend = last30.starts >= 5 && base.starts ? last30.wins / last30.starts - base.wins / base.starts : null;
  const mood = trend == null ? null : trend > 0.04 ? "hot" : trend < -0.04 ? "cool" : "steady";

  // Twelve weeks of starts and wins, oldest first.
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const from = 7 * (11 - i), to = from + 7;
    const rs = results.filter((r) => ago(r) >= from && ago(r) < to);
    return { label: dayLabel(new Date(now - to * DAY + DAY).toISOString().slice(0, 10), { day: "numeric", month: "short" }), starts: rs.length, wins: rs.filter((r) => r.position === 1).length };
  });
  const peak = Math.max(...weeks.map((w) => w.starts), 1);

  // Who they win with: the other half of the trainer–driver pairing.
  const other = (r: RunLine) => (role === "driver" ? { id: r.trainer_id, name: r.trainer_name } : { id: r.driver_id, name: r.driver_name });
  const group = <K,>(rs: RunLine[], key: (r: RunLine) => K | null) => {
    const m = new Map<K, RunLine[]>();
    for (const r of rs) { const k = key(r); if (k != null) m.set(k, [...(m.get(k) ?? []), r]); }
    return [...m];
  };
  const pairs = group(results, (r) => other(r).name ? `${other(r).id ?? ""}|${other(r).name}` : null)
    .map(([k, rs]) => ({ id: Number(k.split("|")[0]) || null, name: k.split("|")[1], t: tally(rs) }))
    .filter((x) => x.name !== p.name)
    .sort((a, b) => b.t.wins - a.t.wins || b.t.starts - a.t.starts)
    .slice(0, 6);
  const tracks = group(results, (r) => r.venue)
    .map(([k, rs]) => ({ k, t: tally(rs) }))
    .filter((x) => x.t.starts >= 3)
    .sort((a, b) => b.t.wins / b.t.starts - a.t.wins / a.t.starts || b.t.starts - a.t.starts)
    .slice(0, 6);
  const bigWins = results
    .filter((r) => r.position === 1)
    .sort((a, b) => Number(Boolean(b.major_race_name)) - Number(Boolean(a.major_race_name)) || Number(b.stakes_won ?? 0) - Number(a.stakes_won ?? 0))
    .slice(0, 5);
  const horses = group(results, (r) => r.horse_id)
    .map(([hid, rs]) => ({ id: hid, name: rs[0].horse_name, silk: rs[0].colours_image, t: tally(rs) }))
    .sort((a, b) => b.t.wins - a.t.wins || b.t.starts - a.t.starts)
    .slice(0, 6);

  // The read: one paragraph written from the numbers.
  const next = upcoming[0];
  const nextMarket = next ? marketRank(details.get(next.race_id), next.horse_id) : null;
  const read = [
    last30.starts
      ? `${last30.wins} ${last30.wins === 1 ? "win" : "wins"} from ${last30.starts} ${noun} in the last 30 days (${pct(last30.wins, last30.starts, 0)})${
          mood === "hot" ? `, running above the ${pct(base.wins, base.starts, 0)} ${base === season ? year : "long-run"} strike rate` : mood === "cool" ? `, below the ${pct(base.wins, base.starts, 0)} ${base === season ? year : "long-run"} strike rate` : ""
        }.`
      : `No ${noun} in the last 30 days.`,
    pairs[0] && pairs[0].t.wins ? `Most successful ${role === "driver" ? "trainer" : "driver"} combination: ${nameCase(pairs[0].name)}, ${pairs[0].t.wins} wins from ${pairs[0].t.starts}.` : null,
    next
      ? `Next: ${next.horse_name} at ${next.venue} R${next.race_number}${nextMarket ? `, ${rankLabel(nextMarket.rank).toLowerCase()} at $${nextMarket.price.toFixed(2)}` : ""}.`
      : null,
  ].filter(Boolean).join(" ");

  const form = results.slice(0, 10).reverse();

  return (
    <div className={page}>
      <header className="border-b border-line bg-white">
        <div className="wrap grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap gap-1.5 text-[14px] text-[#5B6B85]">
              <Link href="/racing/" className="hover:text-navy">Racing</Link><span aria-hidden="true">›</span>
              <span>{role === "driver" ? "Drivers" : "Trainers"}</span><span aria-hidden="true">›</span><span>{name}</span>
            </nav>
            <div className="flex items-center gap-4">
              <Initials name={name} />
              <div className="min-w-0">
                <h1 className="font-display text-[40px] font-bold uppercase leading-none text-navy sm:text-[52px]">{name}</h1>
                <p className="mt-1 text-[15px] text-[#33415A]">
                  {role === "driver" ? "Driver" : "Trainer"}{p.locality ? ` · ${p.locality}` : ""}
                  {mood && <> · <b className={mood === "hot" ? "text-[#1E7B45]" : mood === "cool" ? "text-[#1A4BB5]" : "text-ink"}>{mood === "hot" ? "In form" : mood === "cool" ? "Quiet spell" : "Steady"}</b></>}
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-[68ch] border-l-[3px] border-[#D9A53A] pl-4 text-[17px] leading-relaxed text-ink">{read}</p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            {drives.length > 0 && trains.length > 0 && (
              <nav aria-label="Profile" className="flex gap-2">
                <Link href={`${personHref(p.id)}?as=trainer`} className={tabClass(role === "trainer")} aria-current={role === "trainer" ? "page" : undefined}>As trainer</Link>
                <Link href={`${personHref(p.id)}?as=driver`} className={tabClass(role === "driver")} aria-current={role === "driver" ? "page" : undefined}>As driver</Link>
              </nav>
            )}
            {form.length > 0 && (
              <div>
                <p className="mb-1 text-[12px] text-[#5B6B85] lg:text-right">Last {form.length}, oldest to latest</p>
                <ol className="flex gap-1">
                  {form.map((r) => (
                    <li key={`${r.race_id}-${r.horse_id}`}>
                      <Link href={raceHref(r.race_id)} title={`${r.horse_name}, ${r.venue} ${dayLabel(r.meeting_date)}`}
                        className={`grid h-8 w-8 place-items-center rounded-[6px] text-[14px] font-bold tabular-nums ${r.position === 1 ? "bg-[#1E7B45] text-white" : r.position && r.position <= 3 ? "bg-[#DCE7FB] text-[#1A4BB5]" : "bg-[#EEF0F3] text-[#7A8190]"}`}>
                        {r.position ?? r.placing ?? "–"}
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="wrap grid gap-8 py-7 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-navy pb-1.5">
              <h2 className={head}>Next up</h2><span className={sub}>{upcoming.length ? `${upcoming.length} ${noun} · TAB fixed odds` : ""}</span>
            </div>
            {upcoming.length === 0 ? (
              <p className="text-[15px] text-muted">Nothing entered yet. New fields usually land two to three days before race day.</p>
            ) : (
              <ol className={`${card} divide-y divide-line`}>
                {upcoming.slice(0, 12).map((r) => {
                  const d = details.get(r.race_id);
                  const m = marketRank(d, r.horse_id);
                  const o = other(r);
                  return (
                    <li key={`${r.race_id}-${r.horse_id}`} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                      <Link href={d ? meetingHref("fields", d.meeting_id, r.race_number) : raceHref(r.race_id)} className="text-center leading-tight">
                        <span className="block text-[12px] text-muted">{r.meeting_date === today ? "Today" : dayLabel(r.meeting_date, { weekday: "short" })}</span>
                        <span className="block font-display text-[22px] font-bold text-navy">R{r.race_number}</span>
                        {d?.start_time && d.timezone && <span className="block text-[12px] tabular-nums text-muted">{raceTime(d.start_time, d.timezone)}</span>}
                      </Link>
                      <span className="flex min-w-0 items-center gap-3">
                        <Silk path={r.colours_image} size={24} />
                        <span className="min-w-0">
                          <Link href={horseHref(r.horse_id)} className="block truncate text-[16px] font-bold uppercase text-navy hover:text-blue">{r.saddlecloth != null ? `${r.saddlecloth}. ` : ""}{r.horse_name}</Link>
                          <span className="block truncate text-[13px] text-muted">
                            {r.venue}{r.barrier ? ` · BR ${r.barrier}` : ""}{r.distance_m ? ` · ${r.distance_m}m` : ""} · {role === "driver" ? "T" : "D"}: <Who id={o.id} name={o.name} />
                          </span>
                        </span>
                      </span>
                      <span className="text-right">
                        {m ? (
                          <>
                            <span className={`block min-w-[64px] rounded-[8px] px-2 py-1 text-center text-[16px] font-bold tabular-nums ${m.rank === 1 ? "bg-navy text-white" : "bg-[#E8ECF4] text-navy"}`}>${m.price.toFixed(2)}</span>
                            <span className="mt-0.5 block text-[11.5px] text-muted">{rankLabel(m.rank)}</span>
                          </>
                        ) : (
                          <span className="text-[12px] text-muted">No market yet</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-navy pb-1.5">
              <h2 className={head}>Form, week by week</h2><span className={sub}>last 12 weeks · bar = {noun}, green = wins</span>
            </div>
            <div className={`${card} p-4`}>
              <div className="flex h-[150px] items-end gap-1.5" role="img" aria-label={`Weekly ${noun} and wins over 12 weeks: ${weeks.map((w) => `${w.wins} of ${w.starts}`).join(", ")}`}>
                {weeks.map((w, i) => (
                  <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                    <span className="mb-1 text-center text-[11px] font-semibold tabular-nums text-muted">{w.starts ? w.wins : ""}</span>
                    <div className="relative w-full overflow-hidden rounded-t-[4px] bg-[#D9DEE8]" style={{ height: `${(w.starts / peak) * 100}%`, minHeight: w.starts ? 4 : 0 }}>
                      <div className="absolute inset-x-0 bottom-0 bg-[#1E7B45]" style={{ height: w.starts ? `${(w.wins / w.starts) * 100}%` : 0 }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-1.5 flex gap-1.5 text-[11px] text-muted">
                {weeks.map((w, i) => <span key={i} className="min-w-0 flex-1 truncate text-center">{i % 3 === 0 ? w.label : ""}</span>)}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3">
                {([["Last 30 days", last30], [year, season], ["All we hold", allTime]] as [string, Tally][]).map(([k, t]) => (
                  <div key={k}>
                    <dt className="text-[12.5px] text-muted">{k}</dt>
                    <dd className="font-display text-[24px] font-bold leading-tight text-ink">{pct(t.wins, t.starts, 0)}</dd>
                    <dd className="text-[12.5px] tabular-nums text-[#33415A]">{record(t)}{t.stakes ? ` · ${money(t.stakes)}` : ""}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-navy pb-1.5">
              <h2 className={head}>Latest results</h2><span className={sub}>tap a race for the full result</span>
            </div>
            {results.length === 0 ? (
              <p className="text-[15px] text-muted">No results in our data yet.</p>
            ) : (
              <ol className={`${card} divide-y divide-line`}>
                {results.slice(0, 15).map((r) => {
                  const o = other(r);
                  return (
                    <li key={`${r.race_id}-${r.horse_id}`} className="flex items-center gap-3 px-4 py-2.5">
                      <Place position={r.position} placing={r.placing} />
                      <span className="min-w-0 flex-1">
                        <Link href={horseHref(r.horse_id)} className="font-bold uppercase text-navy hover:text-blue">{r.horse_name}</Link>
                        <span className="block truncate text-[12.5px] text-muted">
                          <Link href={raceHref(r.race_id)} className="hover:text-blue">{r.venue} R{r.race_number}</Link> · {dayLabel(r.meeting_date, { day: "numeric", month: "short" })} · {role === "driver" ? "T" : "D"}: <Who id={o.id} name={o.name} />
                        </span>
                      </span>
                      <span className="text-right text-[13px] tabular-nums text-[#33415A]">{Number(r.stakes_won) > 0 ? money(r.stakes_won) : ""}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-8">
          {pairs.length > 0 && (
            <section>
              <h2 className={`${head} mb-2 border-b-2 border-navy pb-1.5`}>Wins with</h2>
              <ul className="divide-y divide-line">
                {pairs.map((x) => (
                  <li key={x.name} className="py-2">
                    <div className="flex items-baseline justify-between gap-3 text-[15px]"><Who id={x.id} name={x.name} /><span className="tabular-nums text-[#33415A]">{x.t.wins}/{x.t.starts}</span></div>
                    <Bar v={x.t.wins / Math.max(x.t.starts, 1)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {tracks.length > 0 && (
            <section>
              <h2 className={`${head} mb-2 border-b-2 border-navy pb-1.5`}>Where they win</h2>
              <ul className="divide-y divide-line">
                {tracks.map((x) => (
                  <li key={x.k} className="py-2">
                    <div className="flex items-baseline justify-between gap-3 text-[15px]"><span>{x.k}</span><span className="tabular-nums text-[#33415A]">{pct(x.t.wins, x.t.starts, 0)} · {x.t.wins}/{x.t.starts}</span></div>
                    <Bar v={x.t.wins / Math.max(x.t.starts, 1)} />
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[12px] text-muted">Tracks with three or more {noun}.</p>
            </section>
          )}
          {bigWins.length > 0 && (
            <section>
              <h2 className={`${head} mb-2 border-b-2 border-navy pb-1.5`}>Big days</h2>
              <ul className="divide-y divide-line">
                {bigWins.map((r) => (
                  <li key={`${r.race_id}-${r.horse_id}`} className="py-2">
                    <Link href={raceHref(r.race_id)} className="block text-[15px] font-semibold text-ink hover:text-blue">{r.major_race_name ?? r.race_name ?? `${r.venue} R${r.race_number}`}</Link>
                    <span className="block text-[13px] text-muted">
                      <Link href={horseHref(r.horse_id)} className="uppercase text-navy hover:underline">{r.horse_name}</Link> · {r.venue} · {dayLabel(r.meeting_date, { day: "numeric", month: "short", year: "numeric" })}{Number(r.stakes_won) > 0 ? ` · ${money(r.stakes_won)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {horses.length > 0 && (
            <section>
              <h2 className={`${head} mb-2 border-b-2 border-navy pb-1.5`}>{role === "driver" ? "Best drives" : "Stable stars"}</h2>
              <ul className="divide-y divide-line">
                {horses.map((h) => (
                  <li key={h.id} className="flex items-center gap-2.5 py-2">
                    <Silk path={h.silk} size={20} />
                    <Link href={horseHref(h.id)} className="min-w-0 flex-1 truncate text-[14.5px] font-bold uppercase text-navy hover:text-blue">{h.name}</Link>
                    <span className="text-[13px] tabular-nums text-muted">{record(h.t)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className={`${head} mb-2 border-b-2 border-navy pb-1.5`}>On Harnesslink</h2>
            {news.length === 0 ? (
              <p className="text-[14px] text-muted">No stories mentioning {name} yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {news.map((a) => (
                  <li key={a.id} className="py-2.5">
                    <Link href={articlePath(a.slug)} className="block text-[15px] font-semibold leading-snug text-ink hover:text-blue">{a.title}</Link>
                    {a.published_at && <span className="text-[12.5px] text-muted">{dayLabel(a.published_at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>}
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/search/?q=${encodeURIComponent(name)}`} className="mt-2 inline-block text-[14px] font-semibold text-blue hover:underline">All stories ›</Link>
          </section>
          <p className="text-[12px] text-muted">From HRA and HRNZ results and TAB fixed odds stored by Harnesslink. Figures cover the races we hold, not a full career.</p>
        </aside>
      </div>
    </div>
  );
}

function Bar({ v }: { v: number }) {
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E8ECF4]">
      <div className="h-full bg-navy" style={{ width: `${Math.min(Math.max(v, 0), 1) * 100}%` }} />
    </div>
  );
}

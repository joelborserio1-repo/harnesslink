import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Silk from "@/components/racing/Silk";
import { nameCase } from "@/components/racing/board";
import { Initials, Place, ProfileHeader, WinRing, card, cardTitle, page, pct, record, tabClass, tally, td, th } from "@/components/racing/profile";
import { getPerson } from "@/lib/harnesslink";
import { dayLabel, horseHref, money, personHref, raceHref, todayIn } from "@/lib/racingLinks";

type Role = "driver" | "trainer";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ as?: string }> };
const personId = async (p: Props["params"]) => { const n = Number((await p).id); return Number.isInteger(n) && n > 0 ? n : null; };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = await personId(params);
  const p = id ? await getPerson(id) : null;
  return p ? { title: `${nameCase(p.name)} – results and upcoming` } : {};
}

function Other({ id, name }: { id: number | null; name: string | null }) {
  if (!name) return <>–</>;
  return id ? <Link href={personHref(id)} className="text-blue hover:underline">{nameCase(name)}</Link> : <>{nameCase(name)}</>;
}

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

  const today = todayIn("Pacific/Auckland");
  const year = today.slice(0, 4);
  const lastYear = String(Number(year) - 1);
  const upcoming = mine.filter((r) => !r.placing && !r.scratched && r.meeting_date >= today).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date) || a.race_number - b.race_number);
  const results = mine.filter((r) => r.placing && !r.scratched).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date));
  const all = tally(mine);
  const thisYear = tally(mine.filter((r) => r.meeting_date.startsWith(year)));
  const prevYear = tally(mine.filter((r) => r.meeting_date.startsWith(lastYear)));
  const last30 = tally(results.filter((r) => Date.parse(today) - Date.parse(r.meeting_date) <= 30 * 86_400_000));

  // Horses this person drives or trains most, from the runs we hold.
  const horses = [...results.reduce((m, r) => {
    const h = m.get(r.horse_id) ?? { id: r.horse_id, name: r.horse_name, silk: r.colours_image, runs: [] as typeof results };
    h.runs.push(r);
    return m.set(r.horse_id, h);
  }, new Map<number, { id: number; name: string; silk: string | null; runs: typeof results }>()).values()]
    .map((h) => ({ ...h, t: tally(h.runs) }))
    .sort((a, b) => b.t.wins - a.t.wins || b.t.starts - a.t.starts)
    .slice(0, 8);

  const roleLabel = role === "driver" ? "Driver" : "Trainer";
  const partner = (r: (typeof results)[number]) => (role === "driver" ? { id: r.trainer_id, name: r.trainer_name, k: "T" } : { id: r.driver_id, name: r.driver_name, k: "D" });

  return (
    <div className={page}>
      <ProfileHeader
        crumbs={[{ label: "Racing", href: "/racing/" }, { label: role === "driver" ? "Drivers" : "Trainers" }, { label: name }]}
        avatar={<Initials name={name} />}
        title={name}
        lines={[[roleLabel, p.locality && `based at ${p.locality}`, p.racebook_name !== p.name && `racebook: ${p.racebook_name}`].filter(Boolean).join(" · ")]}
        tabs={
          drives.length > 0 && trains.length > 0 && (
            <nav aria-label="Profile" className="flex gap-2">
              <Link href={`${personHref(p.id)}?as=trainer`} className={tabClass(role === "trainer")} aria-current={role === "trainer" ? "page" : undefined}>Trainer profile</Link>
              <Link href={`${personHref(p.id)}?as=driver`} className={tabClass(role === "driver")} aria-current={role === "driver" ? "page" : undefined}>Driver profile</Link>
            </nav>
          )
        }
        stats={[
          { label: "Starts", value: all.starts.toLocaleString("en-AU") },
          { label: "Win %", value: pct(all.wins, all.starts) },
          { label: "Place %", value: pct(all.wins + all.seconds + all.thirds, all.starts) },
          { label: "Prizemoney", value: money(all.stakes) ?? "–" },
          { label: "Last 30 days", value: `${last30.starts} st · ${last30.wins} w` },
        ]}
      />

      <div className="wrap flex flex-col gap-6 py-6">
        <div className="grid gap-4 md:grid-cols-3">
          <WinRing title="All races we hold" t={all} footer={<><span>{record(all)}</span><span>{money(all.stakes) ?? ""}</span></>} />
          <WinRing title={year} t={thisYear} footer={<><span>{record(thisYear)}</span><span>{money(thisYear.stakes) ?? ""}</span></>} />
          <WinRing title={lastYear} t={prevYear} footer={<><span>{record(prevYear)}</span><span>{money(prevYear.stakes) ?? ""}</span></>} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-6">
            {upcoming.length > 0 && (
              <section className={card}>
                <div className="flex items-baseline justify-between px-4 pt-4">
                  <h2 className={cardTitle}>{role === "driver" ? "Upcoming drives" : "Upcoming runners"}</h2>
                  <span className="text-[13px] text-muted">{upcoming.length}</span>
                </div>
                <ul className="mt-2 divide-y divide-line border-t border-line">
                  {upcoming.map((r) => {
                    const o = partner(r);
                    return (
                      <li key={`${r.race_id}-${r.horse_id}`} className="flex items-center gap-3 px-4 py-3">
                        <Link href={raceHref(r.race_id)} className="w-14 shrink-0 text-center leading-tight">
                          <span className="block text-[12px] text-muted">{dayLabel(r.meeting_date, { weekday: "short" })}</span>
                          <span className="block font-display text-[20px] font-bold text-navy">R{r.race_number}</span>
                        </Link>
                        <Silk path={r.colours_image} size={22} />
                        <span className="min-w-0 flex-1">
                          <Link href={horseHref(r.horse_id)} className="block truncate font-bold uppercase text-navy hover:text-blue">
                            {r.saddlecloth != null ? `${r.saddlecloth}. ` : ""}{r.horse_name}
                          </Link>
                          <span className="block truncate text-[12.5px] text-muted">
                            {r.venue}{r.barrier ? ` · BR ${r.barrier}` : ""} · {o.k}: <Other id={o.id} name={o.name} />
                          </span>
                        </span>
                        <Link href={raceHref(r.race_id)} aria-label={`${r.venue} race ${r.race_number}`} className="text-[20px] text-neutral-300 hover:text-navy">›</Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className={card}>
              <div className="flex items-baseline justify-between px-4 pt-4"><h2 className={cardTitle}>Recent results</h2><span className="text-[13px] text-muted">latest 30</span></div>
              {results.length ? (
                <>
                  <div className="mt-3 hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[760px] border-collapse text-[14px]">
                      <thead className="bg-mist">
                        <tr><th className={th}>Pl</th><th className={th}>Date</th><th className={th}>Race</th><th className={th}>Horse</th><th className={th}>{role === "driver" ? "Trainer" : "Driver"}</th><th className={`${th} text-right!`}>Prize</th></tr>
                      </thead>
                      <tbody>
                        {results.slice(0, 30).map((r) => {
                          const o = partner(r);
                          return (
                            <tr key={`${r.race_id}-${r.horse_id}`} className="border-t border-line">
                              <td className={td}><Place position={r.position} placing={r.placing} /></td>
                              <td className={`${td} whitespace-nowrap tabular-nums`}>{dayLabel(r.meeting_date, { day: "numeric", month: "short", year: "2-digit" })}</td>
                              <td className={td}><Link href={raceHref(r.race_id)} className="font-semibold text-ink hover:text-blue">{r.venue} R{r.race_number}</Link><span className="block max-w-[260px] truncate text-[12.5px] text-muted">{r.major_race_name ?? r.race_name ?? ""}</span></td>
                              <td className={td}><Link href={horseHref(r.horse_id)} className="font-bold uppercase text-navy hover:text-blue">{r.horse_name}</Link></td>
                              <td className={td}><Other id={o.id} name={o.name} /></td>
                              <td className={`${td} text-right tabular-nums`}>{Number(r.stakes_won) > 0 ? money(r.stakes_won) : "–"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <ol className="mt-3 divide-y divide-line border-t border-line md:hidden">
                    {results.slice(0, 30).map((r) => (
                      <li key={`${r.race_id}-${r.horse_id}`} className="flex items-start gap-3 px-4 py-3">
                        <Place position={r.position} placing={r.placing} />
                        <span className="min-w-0 flex-1">
                          <Link href={horseHref(r.horse_id)} className="block font-bold uppercase text-navy">{r.horse_name}</Link>
                          <Link href={raceHref(r.race_id)} className="block text-[12.5px] text-muted">{r.venue} R{r.race_number} · {dayLabel(r.meeting_date, { day: "numeric", month: "short", year: "2-digit" })}{Number(r.stakes_won) > 0 ? ` · ${money(r.stakes_won)}` : ""}</Link>
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="px-4 py-8 text-center text-sm text-muted">No results in our data yet.</p>
              )}
            </section>
          </div>

          <aside className="flex flex-col gap-4">
            {horses.length > 0 && (
              <section className={`${card} p-4`}>
                <h2 className={cardTitle}>{role === "driver" ? "Top horses driven" : "Top of the stable"}</h2>
                <ul className="mt-2 divide-y divide-line">
                  {horses.map((h) => (
                    <li key={h.id} className="flex items-center gap-2.5 py-2">
                      <Silk path={h.silk} size={20} />
                      <Link href={horseHref(h.id)} className="min-w-0 flex-1 truncate text-[14px] font-bold uppercase text-navy hover:text-blue">{h.name}</Link>
                      <span className="text-[12.5px] tabular-nums text-muted">{record(h.t)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="text-[12px] text-muted">Figures cover the races in our data (HRNZ and TAB), not a full career.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

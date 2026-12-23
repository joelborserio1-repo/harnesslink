import type { Metadata } from "next";
import Link from "@/components/HoverLink";
import Icon from "@/components/racing/icons";
import { getExpats, isRecent, isThisWeek, type Bred, type ExpatRun } from "@/lib/expats";
import { dayLabel, horseHref } from "@/lib/racingLinks";
import { sireHref } from "@/lib/sires";

// /racing/expats/: Expats, the Aussie and Kiwi-bred horses racing
// in the US and Canada (TAB-listed races). Who's racing this week (by day, with track, post, morning line and
// their home connections), the latest expat winners and placegetters, and
// the sires doing best abroad. One column, filtered by where they were bred.

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const feed = await getExpats();
  return {
    title: "Expats – Aussie and Kiwi horses racing overseas",
    description: "Australian and New Zealand-bred pacers and trotters racing in the United States and Canada: this week's runners, latest winners and leading sires.",
    alternates: { canonical: "/racing/expats/" },
    ...(feed.sample ? { robots: { index: false, follow: false } } : {}),
  };
}

type Props = { searchParams: Promise<{ view?: string; bred?: string }> };

const COUNTRY: Record<string, string> = { USA: "United States", CAN: "Canada" };
const money = (n: number | null, cur: string) =>
  n == null ? null : new Intl.NumberFormat("en-AU", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

function BredMark({ bred, verified }: { bred: Bred; verified: boolean }) {
  const who = bred === "NZ" ? "New Zealand-bred" : "Australian-bred";
  return (
    <span className={`inline-flex h-6 items-center rounded-[6px] px-1.5 text-[11.5px] font-bold ${bred === "NZ" ? "bg-[#111827] text-white" : "bg-[#0F5132] text-[#FFD34E]"}`}
      title={verified ? who : `${who} (from the A/N suffix)`}>
      {bred}
    </span>
  );
}

function Horse({ x }: { x: ExpatRun }) {
  return x.horse_id ? (
    <Link href={horseHref(x.horse_id)} className="font-bold uppercase text-navy hover:text-blue">{x.horse}</Link>
  ) : (
    <b className="uppercase text-navy">{x.horse}</b>
  );
}

export default async function ExpatsPage({ searchParams }: Props) {
  const feed = await getExpats();
  const sp = await searchParams;
  const view = sp.view === "results" ? "results" : "upcoming";
  const bred: Bred | null = sp.bred === "AU" || sp.bred === "NZ" ? sp.bred : null;
  const runs = feed.runs.filter((x) => !bred || x.bred === bred);
  const upcoming = runs.filter((x) => isThisWeek(x)).sort((a, b) => a.date.localeCompare(b.date) || a.track.localeCompare(b.track) || a.race_number - b.race_number);
  const results = runs.filter((x) => isRecent(x)).sort((a, b) => b.date.localeCompare(a.date) || a.result!.position - b.result!.position);
  const wins = results.filter((x) => x.result!.position === 1);

  const days = [...new Set(upcoming.map((x) => x.date))];
  const sires = [...runs.reduce((m, x) => {
    if (!x.sire) return m;
    const s = m.get(x.sire) ?? { runners: new Set<string>(), starts: 0, wins: 0 };
    s.runners.add(x.horse);
    if (x.result) { s.starts++; if (x.result.position === 1) s.wins++; }
    return m.set(x.sire, s);
  }, new Map<string, { runners: Set<string>; starts: number; wins: number }>())]
    .map(([name, s]) => ({ name, runners: s.runners.size, starts: s.starts, wins: s.wins }))
    .sort((a, b) => b.wins - a.wins || b.runners - a.runners)
    .slice(0, 6);

  const href = (v: string, b: Bred | null) => `/racing/expats/?view=${v}${b ? `&bred=${b}` : ""}`;
  const seg = (on: boolean) =>
    `flex h-10 items-center gap-2 rounded-[9px] px-4 text-[15px] font-semibold transition ${on ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`;

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-5 py-6">
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]"><Icon name="flag" size={16} />Bloodlines · <Link href="/racing/sires/" className="hover:text-navy">Sires</Link></p>
            <h1 className="mt-1 font-display text-[40px] font-bold uppercase leading-none text-navy sm:text-[52px]">Expats</h1>
            <p className="mt-2 max-w-[62ch] text-[16px] text-[#33415A]">
              Aussie and Kiwi-bred horses racing in the United States and Canada: who&apos;s on this week, who just won, and the sires behind them.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-y-3 border-t border-line pt-4 sm:max-w-[640px] sm:divide-x sm:divide-line">
            {[
              ["Racing this week", upcoming.length],
              ["Winners, last 7 days", wins.length],
              ["Countries", new Set(upcoming.map((x) => x.country)).size],
            ].map(([k, v]) => (
              <div key={k} className="sm:px-5 sm:first:pl-0">
                <dt className="text-[13px] text-[#5B6B85]">{k}</dt>
                <dd className="font-display text-[30px] font-bold leading-tight text-navy">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2.5">
            <nav aria-label="View" className="flex rounded-[12px] bg-[#EEF1F6] p-1">
              <Link href={href("upcoming", bred)} className={seg(view === "upcoming")} aria-current={view === "upcoming" ? "page" : undefined}><Icon name="calendar" size={17} />This week</Link>
              <Link href={href("results", bred)} className={seg(view === "results")} aria-current={view === "results" ? "page" : undefined}><Icon name="podium" size={17} />Results</Link>
            </nav>
            <nav aria-label="Bred in" className="flex rounded-[12px] bg-[#EEF1F6] p-1">
              <Link href={href(view, null)} className={seg(!bred)}>All</Link>
              <Link href={href(view, "AU")} className={seg(bred === "AU")}>AU</Link>
              <Link href={href(view, "NZ")} className={seg(bred === "NZ")}>NZ</Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="wrap flex flex-col gap-8 py-7">
        {feed.sample && (
          <p className="flex items-center gap-2 rounded-[12px] border border-[#E7C873] bg-[#FFF8E5] px-4 py-3 text-[14.5px] text-[#6B4E00]">
            <Icon name="note" size={18} />Preview with sample data. The daily overseas feed isn&apos;t connected yet; horse names here are invented.
          </p>
        )}

        {view === "upcoming" ? (
          days.length === 0 ? (
            <p className="rounded-[14px] bg-white px-5 py-10 text-center text-[15px] text-muted">No expats entered for the next week yet. Fields usually land in the feed the day before.</p>
          ) : (
            days.map((d) => (
              <section key={d} aria-label={dayLabel(d, { weekday: "long", day: "numeric", month: "long" })}>
                <h2 className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy">
                  <Icon name="calendar" size={22} />{dayLabel(d, { weekday: "long", day: "numeric", month: "long" })}
                </h2>
                <ol className="grid gap-3 md:grid-cols-2">
                  {upcoming.filter((x) => x.date === d).map((x) => (
                    <li key={`${x.horse}-${x.track}-${x.race_number}`} className="flex flex-col gap-3 rounded-[14px] border border-line bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2"><Horse x={x} /><BredMark bred={x.bred} verified={x.verified} /></div>
                          {x.sire && <p className="mt-0.5 text-[13.5px] text-[#5B6B85]">by <Link href={sireHref(x.sire)} className="font-semibold text-[#33415A] hover:text-blue hover:underline">{x.sire}</Link>{x.dam ? ` out of ${x.dam}` : ""}</p>}
                        </div>
                        {x.result ? (
                          <span className="text-right">
                            <span className={`grid h-11 w-11 place-items-center rounded-full text-[14px] font-bold ${x.result.position === 1 ? "bg-[#D9A53A] text-[#1d1500]" : "bg-[#EEF1F6] text-navy"}`}>{ordinal(x.result.position)}</span>
                          </span>
                        ) : x.odds && (
                          <span className="text-right">
                            <span className="block rounded-[10px] bg-[#E8ECF4] px-2.5 py-1.5 text-[16px] font-bold tabular-nums text-navy">{x.odds}</span>
                            <span className="text-[11px] text-muted">Win, fixed</span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13.5px] text-[#33415A]">
                        <span className="flex items-center gap-1.5"><Icon name="pin" size={15} className="text-[#5B6B85]" /><b>{x.track}</b> · {COUNTRY[x.country] ?? x.country}</span>
                        <span className="flex items-center gap-1.5"><Icon name="clock" size={15} className="text-[#5B6B85]" />R{x.race_number}{x.post_time ? ` · ${x.post_time} Sydney` : ""}</span>
                        {x.post && <span className="flex items-center gap-1.5"><Icon name="gate" size={15} className="text-[#5B6B85]" />Post {x.post}</span>}
                        {x.purse && <span className="flex items-center gap-1.5"><Icon name="coins" size={15} className="text-[#5B6B85]" />{money(x.purse, x.currency)}</span>}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2.5 text-[13px] text-[#33415A]">
                        {x.race_name && <span className="w-full text-[#5B6B85]">{x.race_name}</span>}
                        {x.driver && <span className="flex items-center gap-1.5"><Icon name="helmet" size={15} className="text-[#5B6B85]" />{x.driver}</span>}
                        {x.trainer && <span className="flex items-center gap-1.5"><Icon name="stable" size={15} className="text-[#5B6B85]" />{x.trainer}</span>}
                        {x.home_trainer && <span className="flex items-center gap-1.5"><Icon name="flag" size={15} className="text-[#5B6B85]" />Formerly {x.home_trainer}</span>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))
          )
        ) : (
          <section aria-label="Results">
            {results.length === 0 ? (
              <p className="rounded-[14px] bg-white px-5 py-10 text-center text-[15px] text-muted">No expat results in the last seven days.</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {results.map((x) => {
                  const p = x.result!.position;
                  return (
                    <li key={`${x.horse}-${x.date}`} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] border border-line bg-white p-3.5">
                      <span className={`grid h-11 w-11 place-items-center rounded-full text-[15px] font-bold ${p === 1 ? "bg-[#D9A53A] text-[#1d1500]" : p === 2 ? "bg-[#B8C0CC] text-[#1F2937]" : p === 3 ? "bg-[#C08457] text-white" : "bg-[#EEF0F3] text-[#5B6B85]"}`}>{ordinal(p)}</span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2"><Horse x={x} /><BredMark bred={x.bred} verified={x.verified} /></span>
                        <span className="mt-0.5 block text-[13px] text-[#5B6B85]">
                          {x.track}, {COUNTRY[x.country] ?? x.country} · R{x.race_number} · {dayLabel(x.date, { weekday: "short", day: "numeric", month: "short" })}{x.sire && <> · by <Link href={sireHref(x.sire)} className="hover:text-blue hover:underline">{x.sire}</Link></>}
                        </span>
                      </span>
                      <span className="text-right text-[13.5px] tabular-nums text-[#33415A]">
                        {x.result!.time && <span className="flex items-center justify-end gap-1"><Icon name="stopwatch" size={14} />{x.result!.time}</span>}
                        {x.result!.earnings != null && <b className="text-navy">{money(x.result!.earnings, x.currency)}</b>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        )}

        {sires.length > 0 && (
          <section aria-labelledby="sires">
            <h2 id="sires" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="trophy" size={22} />Sires abroad</h2>
            <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {sires.map((s, i) => (
                <li key={s.name}><Link href={sireHref(s.name)} className="flex h-full items-center gap-3 rounded-[12px] border border-line bg-white p-3.5 hover:border-navy">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-[14px] font-bold text-white">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15.5px] text-ink">{s.name}</b>
                    <span className="text-[13px] text-[#5B6B85]">{s.runners} {s.runners === 1 ? "expat" : "expats"} racing · {s.wins} {s.wins === 1 ? "win" : "wins"} from {s.starts}</span>
                  </span>
                </Link></li>
              ))}
            </ol>
            <Link href="/racing/sires/" className="mt-3 inline-block text-[14px] font-semibold text-blue hover:underline">All sires ›</Link>
          </section>
        )}

        <p className="text-[12px] text-muted">
          Covers TAB-listed races in the United States and Canada. AU and NZ come from the A and N suffixes on the horse&apos;s name. Sire figures count only the horses in our data.{" "}
          Overseas entries and results, updated {new Date(feed.updated).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" })} (Sydney). Race times are Sydney time.
        </p>
      </main>
    </div>
  );
}

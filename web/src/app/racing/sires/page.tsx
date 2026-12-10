import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/racing/icons";
import { getExpats, isRecent, isThisWeek } from "@/lib/expats";
import { getSires, sireHref } from "@/lib/sires";

// /racing/sires/: every sire in Alytica's sires feed (sires found in the
// imported National-site horse records), searchable, with how many of their
// Aussie and Kiwi-bred offspring are racing in North America this week.

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; page?: string }> };
const PER_PAGE = 60; // the route serves at most 100 a page

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Sires – harness racing stallions and their runners",
    description: "Harness racing sires and their offspring, including the Aussie and Kiwi-bred expats racing in the United States and Canada.",
    alternates: { canonical: "/racing/sires/" },
    // Out of search while sire records are still being reviewed.
    robots: { index: false, follow: false },
  };
}

const n = (v: number | null) => (v == null ? "–" : v.toLocaleString("en-AU"));

export default async function SiresPage({ searchParams }: Props) {
  const { q = "", page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam || "1", 10) || 1);
  const [feed, expats] = await Promise.all([getSires(q, (page - 1) * PER_PAGE, PER_PAGE), getExpats()]);

  // Sires of the expats racing or recently raced, most runners first.
  const abroad = new Map<string, { name: string; runs: number; wins: number }>();
  for (const x of expats.runs) {
    if (!x.sire || !(isThisWeek(x) || isRecent(x))) continue;
    const k = x.sire.toLowerCase();
    const s = abroad.get(k) ?? { name: x.sire, runs: 0, wins: 0 };
    s.runs++;
    if (x.result?.position === 1) s.wins++;
    abroad.set(k, s);
  }
  const top = [...abroad.values()].sort((a, b) => b.wins - a.wins || b.runs - a.runs || a.name.localeCompare(b.name)).slice(0, 9);
  const sires = feed.sires;
  const href = (p: number) => `/racing/sires/?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-5 py-6">
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]"><Icon name="stable" size={16} />Bloodlines · <Link href="/racing/expats/" className="hover:text-navy">Expats</Link></p>
            <h1 className="mt-1 font-display text-[40px] font-bold uppercase leading-none text-navy sm:text-[52px]">Sires</h1>
            <p className="mt-2 max-w-[62ch] text-[16px] text-[#33415A]">
              Stallions and their runners, including the Aussie and Kiwi-bred expats racing in the United States and Canada.
            </p>
          </div>
          <form action="/racing/sires/" className="flex max-w-[560px] gap-2">
            <label className="sr-only" htmlFor="sire-q">Find a sire</label>
            <input id="sire-q" type="search" name="q" defaultValue={q} placeholder="Find a sire, e.g. Bettor's Delight" className="h-11 min-w-0 flex-1 rounded-[10px] border border-line bg-white px-3 text-[15px] focus:border-navy focus:outline-none" />
            <button className="h-11 rounded-[10px] bg-navy px-5 text-[15px] font-bold text-white hover:bg-navy-deep">Search</button>
          </form>
        </div>
      </header>

      <main className="wrap flex flex-col gap-6 py-7">
        {feed.sample && (
          <p className="flex items-center gap-2 rounded-[12px] border border-[#E7C873] bg-[#FFF8E5] px-4 py-3 text-[14.5px] text-[#6B4E00]">
            <Icon name="note" size={18} />Preview. The sires feed isn&apos;t connected yet, so these are a few well-known sires with no figures.
          </p>
        )}

        {!q && page === 1 && top.length > 0 && (
          <section aria-labelledby="abroad">
            <h2 id="abroad" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="flag" size={22} />Sires of this week&apos;s expats</h2>
            <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {top.map((s) => (
                <li key={s.name}>
                  <Link href={sireHref(s.name)} className="flex h-full items-center gap-3 rounded-[12px] border border-[#E7C873] bg-[#FFFBF0] p-3.5 hover:border-navy">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy text-white"><Icon name="stable" size={20} /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[16px] uppercase text-navy">{s.name}</b>
                      <span className="text-[13px] text-[#5B6B85]">{s.runs} {s.runs === 1 ? "run" : "runs"} in the US and Canada{s.wins ? ` · ${s.wins} ${s.wins === 1 ? "win" : "wins"}` : ""}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}

        <h2 className="-mb-2 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="list" size={22} />{q ? <>Sires matching &ldquo;{q}&rdquo;</> : "All sires, A to Z"}</h2>
        <p className="text-[15px] text-[#33415A]" aria-live="polite">
          {q ? <Link href="/racing/sires/" className="font-semibold text-blue hover:underline">Show all sires</Link> : "Every sire named in the horse records we hold."}
          {page > 1 && ` · page ${page}`}
        </p>

        {sires.length === 0 ? (
          <p className="rounded-[14px] border border-line bg-white px-5 py-10 text-center text-[15px] text-[#33415A]">No sires match &ldquo;{q}&rdquo;.</p>
        ) : (
          <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {sires.map((s) => {
              const away = abroad.get(s.name.toLowerCase())?.runs ?? 0;
              return (
                <li key={s.slug}>
                  <Link href={sireHref(s.name)} className="flex h-full items-center gap-3 rounded-[12px] border border-line bg-white p-3.5 hover:border-navy">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#EEF1F6] text-navy"><Icon name="stable" size={20} /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[16px] uppercase text-navy">{s.name}</b>
                      <span className="text-[13px] text-[#5B6B85]">
                        {s.progeny != null ? `${n(s.progeny)} ${s.progeny === 1 ? "horse" : "horses"} in our records` : "Sire"}
                      </span>
                    </span>
                    {away > 0 && (
                      <span className="shrink-0 rounded-[8px] bg-[#FBF3E0] px-2 py-1 text-center text-[12px] font-semibold leading-tight text-[#6B4E00]">
                        <b className="block text-[16px]">{away}</b>{away === 1 ? "run" : "runs"} abroad
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        )}

        {(page > 1 || feed.more) && (
          <nav aria-label="Pages" className="flex items-center justify-between text-[15px] font-semibold">
            {page > 1 ? <Link href={href(page - 1)} className="text-blue hover:underline">← Previous</Link> : <span />}
            {feed.more ? <Link href={href(page + 1)} className="text-blue hover:underline">Next →</Link> : <span />}
          </nav>
        )}

        <p className="text-[12.5px] text-muted">
          Sires and progeny counts come from the horse records we hold, so they aren&apos;t complete breeding statistics. Expat counts are this week&apos;s entries and recent results in TAB-listed US and Canadian races.
        </p>
      </main>
    </div>
  );
}

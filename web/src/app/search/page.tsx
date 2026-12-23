import type { Metadata } from "next";
import Link from "@/components/HoverLink";
import { searchArticles, searchDirectory } from "@/lib/api";
import { searchRacing, type SearchTally } from "@/lib/harnesslink";
import { dayLabel, horseHref, personHref, raceHref } from "@/lib/racingLinks";
import { ListingCard } from "@/components/directory/DirectoryBoard";
import ArticleTile from "@/components/home/ArticleTile";
import Icon from "@/components/racing/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: q ? `Search: ${q}` : "Search",
    description: "Search Harnesslink harness racing news, horses, drivers and trainers.",
    robots: { index: false }, // search results pages shouldn't be indexed
    alternates: { canonical: "https://harnesslink.com/search/" },
  };
}

const record = (t: SearchTally | null | undefined) => (t && t.starts ? `${t.starts}: ${t.wins}-${t.placings}` : null);

// /search/: stories from Strapi, plus horses, drivers and trainers by name
// from the racing API (AU and NZ racing data), each linking to its profile.
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ articles, total }, racing, listed] = await Promise.all([
    q ? searchArticles(q, page) : Promise.resolve({ articles: [], total: 0 }),
    q && page === 1 ? searchRacing(q) : Promise.resolve({ horses: [], people: [], entries: [] }),
    q && page === 1 ? searchDirectory(q) : Promise.resolve([]),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const nextStart = (horseId: number) =>
    racing.entries
      .filter((e) => e.horse_id === horseId && !e.scratched && !e.placing && e.meeting_date >= today)
      .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date))[0];
  const found = racing.horses.length + racing.people.length;

  return (
    <div className="bg-[#F7F6F2] font-['Barlow',sans-serif]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-4 py-6">
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
              <Icon name="list" size={16} />
              Stories, horses, drivers and trainers
            </p>
            <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">Search Harnesslink</h1>
          </div>
          <form action="/search/" className="flex max-w-[720px] flex-wrap gap-2">
            <input
              type="search"
              name="q"
              defaultValue={q}
              autoFocus={!q}
              placeholder="A horse, driver, trainer, track or story"
              aria-label="Search"
              className="h-12 min-w-[14rem] flex-1 rounded-[12px] border border-line bg-white px-4 text-[16px] outline-none focus:border-navy"
            />
            <button className="h-12 shrink-0 rounded-full bg-navy px-6 text-[15px] font-semibold text-white hover:bg-blue">Search</button>
          </form>
        </div>
      </header>

      <div className="wrap flex flex-col gap-8 py-7">
        {!q && <p className="text-[15.5px] text-[#33415A]">Type at least three letters of a name to find a horse, driver or trainer, or any words to search the stories.</p>}

        {racing.horses.length > 0 && (
          <section aria-labelledby="horses" className="flex flex-col gap-3">
            <h2 id="horses" className="flex items-center gap-2.5 font-display text-[26px] font-bold uppercase leading-none text-navy">
              <Icon name="flag" size={22} />
              Horses <span className="text-[18px] text-[#5B6B85]">{racing.horses.length}</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {racing.horses.slice(0, 12).map((h) => {
                const next = nextStart(h.id);
                return (
                  <li key={h.id} className="rounded-[14px] border border-line bg-white px-5 py-4">
                    <Link href={horseHref(h.id)} className="font-display text-[22px] font-bold uppercase leading-none text-navy hover:text-blue">{h.name}</Link>
                    <p className="mt-1 text-[14px] text-[#5B6B85]">
                      {[h.colour, h.sex].filter(Boolean).join(" ")}
                      {h.sire && h.dam && <> · {h.sire} x {h.dam}</>}
                    </p>
                    <p className="mt-2 text-[14px] text-[#1B2A40]">
                      <span className="text-[#5B6B85]">Record on file</span> <b className="tabular-nums">{h.starts}: {h.wins}-{h.placings}</b>
                    </p>
                    {next && (
                      <p className="mt-1 text-[14px]">
                        <span className="text-[#5B6B85]">Next start</span>{" "}
                        <Link href={raceHref(next.race_id)} className="font-semibold text-blue hover:underline">
                          {dayLabel(next.meeting_date)} · {next.venue} R{next.race_number}
                        </Link>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {racing.people.length > 0 && (
          <section aria-labelledby="people" className="flex flex-col gap-3">
            <h2 id="people" className="flex items-center gap-2.5 font-display text-[26px] font-bold uppercase leading-none text-navy">
              <Icon name="helmet" size={22} />
              Drivers and trainers <span className="text-[18px] text-[#5B6B85]">{racing.people.length}</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {racing.people.slice(0, 12).map((p) => (
                <li key={p.id} className="rounded-[14px] border border-line bg-white px-5 py-4">
                  <Link href={personHref(p.id)} className="font-display text-[22px] font-bold uppercase leading-none text-navy hover:text-blue">{p.name}</Link>
                  {p.locality && <p className="mt-1 text-[14px] text-[#5B6B85]">{p.locality}</p>}
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-[#1B2A40]">
                    {record(p.as_driver) && <span><span className="text-[#5B6B85]">Driving</span> <b className="tabular-nums">{record(p.as_driver)}</b></span>}
                    {record(p.as_trainer) && <span><span className="text-[#5B6B85]">Training</span> <b className="tabular-nums">{record(p.as_trainer)}</b></span>}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {found > 0 && <p className="-mt-4 text-[12.5px] text-muted">Records are starts: wins-places (places include wins) from the AU and NZ racing data we hold, not full careers.</p>}

        {listed.length > 0 && (
          <section aria-labelledby="directory" className="flex flex-col gap-3">
            <h2 id="directory" className="flex items-center gap-2.5 font-display text-[26px] font-bold uppercase leading-none text-navy">
              <Icon name="stable" size={22} />
              In the directory <span className="text-[18px] text-[#5B6B85]">{listed.length}</span>
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {listed.slice(0, 8).map((l) => <li key={l.id}><ListingCard l={l} /></li>)}
            </ul>
          </section>
        )}

        {q && (
          <section aria-labelledby="stories" className="flex flex-col gap-3">
            <h2 id="stories" className="flex items-center gap-2.5 font-display text-[26px] font-bold uppercase leading-none text-navy">
              <Icon name="note" size={22} />
              Stories <span className="text-[18px] text-[#5B6B85]">{total}</span>
            </h2>
            {articles.length === 0 ? (
              <p className="rounded-[14px] border border-line bg-white px-5 py-6 text-[15.5px] text-[#5B6B85]">No stories matched &ldquo;{q}&rdquo;.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {articles.map((a) => (
                  <ArticleTile key={a.id} article={a} card />
                ))}
              </div>
            )}
            {total > articles.length && (
              <div className="mt-2 flex justify-center gap-3">
                {page > 1 && (
                  <Link href={`/search/?q=${encodeURIComponent(q)}&page=${page - 1}`} className="flex h-11 items-center rounded-full border border-line bg-white px-5 text-[15px] font-semibold text-navy hover:border-navy">
                    ← Newer
                  </Link>
                )}
                {page * 20 < total && (
                  <Link href={`/search/?q=${encodeURIComponent(q)}&page=${page + 1}`} className="flex h-11 items-center rounded-full border border-line bg-white px-5 text-[15px] font-semibold text-navy hover:border-navy">
                    Older →
                  </Link>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

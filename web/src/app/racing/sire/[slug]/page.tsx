import type { Metadata } from "next";
import Link from "@/components/HoverLink";
import { notFound } from "next/navigation";
import Icon from "@/components/racing/icons";
import { articlePath, searchArticles } from "@/lib/api";
import { getExpats, isRecent, isThisWeek, type ExpatRun } from "@/lib/expats";
import { getSire, nameFromSlug, sireSlug } from "@/lib/sires";
import { dayLabel, horseHref } from "@/lib/racingLinks";

// /racing/sire/{slug}/: one sire. Their record in Alytica's sires feed
// (imported National-site horses only), their Aussie and Kiwi-bred offspring
// racing in the US and Canada (from the Expats feed), and Harnesslink stories
// that mention them. A sire the feed doesn't list still gets a page when
// there are expats or stories to show, kept out of search.

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (slug !== sireSlug(slug)) return null;
  const [{ sire, sample }, expats] = await Promise.all([getSire(slug), getExpats()]);
  const runs = expats.runs.filter((x) => x.sire && sireSlug(x.sire) === slug);
  const name = sire?.name ?? runs[0]?.sire ?? nameFromSlug(slug);
  const news = (await searchArticles(name).catch(() => null))?.articles.slice(0, 6) ?? [];
  if (!sire && !runs.length && !news.length) return null;
  return { sire, name, runs, news, sample: sample || expats.sample, preview: sample || expats.sample || !sire };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  if (!d) return { title: "Sire not found" };
  return {
    title: `${d.name} – sire profile and runners`,
    description: `${d.name}: harness racing sire. Offspring racing overseas, results and Harnesslink stories.`,
    alternates: { canonical: `/racing/sire/${sireSlug(d.name)}/` },
    // Out of search while origins and sire matches are still being reviewed.
    robots: { index: false, follow: false },
  };
}

const n = (v: number | null) => (v == null ? "–" : v.toLocaleString("en-AU"));
const usd = (v: number | null) => (v == null ? "–" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v));
const ordinal = (k: number) => `${k}${["th", "st", "nd", "rd"][k % 100 > 10 && k % 100 < 14 ? 0 : k % 10 < 4 ? k % 10 : 0]}`;

function Run({ x }: { x: ExpatRun }) {
  const place = x.result?.position;
  return (
    <li className="flex items-center gap-3 rounded-[12px] border border-line bg-white p-3.5">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[14px] font-bold ${place === 1 ? "bg-[#D9A53A] text-[#1d1500]" : place ? "bg-[#EEF1F6] text-navy" : "bg-navy text-white"}`}>
        {place ? ordinal(place) : `R${x.race_number}`}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          {x.horse_id ? <Link href={horseHref(x.horse_id)} className="font-bold uppercase text-navy hover:text-blue">{x.horse}</Link> : <b className="uppercase text-navy">{x.horse}</b>}
          <span className={`inline-flex h-5 items-center rounded-[6px] px-1.5 text-[11px] font-bold ${x.bred === "NZ" ? "bg-[#111827] text-white" : "bg-[#0F5132] text-[#FFD34E]"}`} title={x.bred === "NZ" ? "New Zealand-bred" : "Australian-bred"}>
            {x.bred}
          </span>
        </span>
        <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-[#5B6B85]">
          <span className="flex items-center gap-1"><Icon name="pin" size={13} />{x.track}, {x.country === "CAN" ? "Canada" : "USA"}</span>
          <span className="flex items-center gap-1"><Icon name="calendar" size={13} />{dayLabel(x.date, { weekday: "short", day: "numeric", month: "short" })}{x.post_time ? ` · ${x.post_time}` : ""}</span>
          {x.dam && <span>out of {x.dam}</span>}
        </span>
      </span>
    </li>
  );
}

export default async function SirePage({ params }: Props) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const { sire, name, runs, news } = d;
  const upcoming = runs.filter((x) => isThisWeek(x)).sort((a, b) => a.date.localeCompare(b.date));
  const results = runs.filter((x) => isRecent(x)).sort((a, b) => b.date.localeCompare(a.date));
  const wins = results.filter((x) => x.result!.position === 1).length;

  const stats: [string, string | number][] = sire
    ? [
        ["Recorded progeny", n(sire.progeny)],
        ...(sire.starters != null ? ([["Starters", n(sire.starters)]] as [string, string][]) : []),
        ...(sire.winners != null ? ([["Winners", n(sire.winners)]] as [string, string][]) : []),
        ...(sire.earnings != null ? ([["Progeny earnings", usd(sire.earnings)]] as [string, string][]) : []),
      ]
    : [];
  stats.push(["Expats racing", upcoming.length], ["Wins abroad, last 7 days", wins]);

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-5 py-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[14px] text-[#5B6B85]">
            <Link href="/racing/sires/" className="font-semibold hover:text-navy">Sires</Link><span aria-hidden="true">›</span><span>{name}</span>
          </nav>
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[14px] bg-[#EEF1F6] text-navy"><Icon name="stable" size={32} /></span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#5B6B85]">Sire{sire?.country ? ` · ${sire.country}` : ""}{sire?.foaled ? ` · foaled ${sire.foaled}` : ""}</p>
              <h1 className="font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{name}</h1>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-y-3 border-t border-line pt-4 sm:flex sm:divide-x sm:divide-line">
            {stats.map(([k, v]) => (
              <div key={k} className="sm:px-5 sm:first:pl-0">
                <dt className="text-[13px] text-[#5B6B85]">{k}</dt>
                <dd className="font-display text-[28px] font-bold leading-tight text-navy">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <main className="wrap flex flex-col gap-8 py-7">
        {d.preview && (
          <p className="flex items-center gap-2 rounded-[12px] border border-[#E7C873] bg-[#FFF8E5] px-4 py-3 text-[14.5px] text-[#6B4E00]">
            <Icon name="note" size={18} />
            {d.sample ? "Preview. The overseas feeds aren't connected yet, so runners shown here are sample data." : `${name} isn't in our sires data yet; this page shows what we do have.`}
          </p>
        )}

        <section aria-labelledby="abroad">
          <h2 id="abroad" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="flag" size={22} />Expats racing this week</h2>
          {upcoming.length === 0 ? (
            <p className="rounded-[14px] border border-line bg-white px-5 py-6 text-[15px] text-[#5B6B85]">No Aussie or Kiwi-bred {name} offspring entered in the US or Canada this week.</p>
          ) : (
            <ol className="grid gap-2.5 md:grid-cols-2">{upcoming.map((x) => <Run key={`${x.horse}-${x.date}-${x.race_number}`} x={x} />)}</ol>
          )}
        </section>

        {results.length > 0 && (
          <section aria-labelledby="results">
            <h2 id="results" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="podium" size={22} />Recent results abroad</h2>
            <ol className="grid gap-2.5 md:grid-cols-2">{results.map((x) => <Run key={`${x.horse}-${x.date}-${x.race_number}`} x={x} />)}</ol>
          </section>
        )}

        <section aria-labelledby="news">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="news" className="flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="note" size={22} />In the news</h2>
            <Link href={`/search/?q=${encodeURIComponent(name)}`} className="text-[14px] font-semibold text-blue hover:underline">All stories ›</Link>
          </div>
          {news.length === 0 ? (
            <p className="rounded-[14px] border border-line bg-white px-5 py-6 text-[15px] text-[#5B6B85]">No Harnesslink stories mention {name} yet.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {news.map((a) => (
                <li key={a.id}>
                  <Link href={articlePath(a.slug)} className="flex h-full gap-3 rounded-[12px] border border-line bg-white p-3 hover:border-navy">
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

        <p className="text-[12.5px] text-muted">
          Sire figures count only the horse records we hold, so they aren&apos;t complete breeding statistics. Overseas runs cover TAB-listed US and Canadian races; AU and NZ come from the A and N suffixes on the horse&apos;s name.
        </p>
      </main>
    </div>
  );
}

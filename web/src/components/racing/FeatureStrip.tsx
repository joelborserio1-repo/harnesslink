import Link from "next/link";
import Icon from "@/components/racing/icons";
import type { TrackPage } from "@/lib/api";

// The feature races on the Fields and Results pages: each with its news, its
// track and, when the newsroom has added it on the Track (Main events → TAB
// futures link), the TAB futures market.
const RACES: { name: string; track: string | null; news: string; when: string | null }[] = [
  { name: "Miracle Mile", track: "menangle-park-paceway", news: "/tag/miracle-mile/", when: "March" },
  { name: "Hunter Cup", track: "tabcorp-park-melton", news: "/tag/hunter-cup/", when: "February" },
  { name: "Chariots of Fire", track: "menangle-park-paceway", news: "/tag/chariots-of-fire/", when: "February" },
  { name: "Inter Dominion", track: null, news: "/tag/inter-dominion/", when: null },
  { name: "WA Pacing Cup", track: "gloucester-park", news: "/racing/australia/australian-feature-races/wa-pacing-cup/", when: "December" },
  { name: "The Eureka", track: "menangle-park-paceway", news: "/the-eureka/", when: "November" },
];

const key = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z]/g, "");

export default function FeatureStrip({ tracks }: { tracks: TrackPage[] }) {
  const events = tracks.flatMap((t) => (t.mainEvents ?? []).map((e) => ({ ...e, track: t })));
  return (
    <section aria-labelledby="fr">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 id="fr" className="flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="trophy" size={24} />Feature races &amp; futures</h2>
        <Link href="/racing/australia/australian-feature-races/" className="flex items-center gap-1 text-[14px] font-bold text-blue hover:underline">All feature races <Icon name="arrow" size={15} /></Link>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {RACES.map((r) => {
          const ev = events.find((e) => key(e.name).includes(key(r.name)) || key(r.name).includes(key(e.name)));
          const track = tracks.find((t) => t.slug === r.track) ?? ev?.track;
          const futures = ev?.tabUrl;
          return (
            <li key={r.name} className="flex w-[70%] shrink-0 snap-start flex-col gap-2.5 rounded-[14px] border border-line bg-white p-4 md:w-auto">
              <span className="flex items-start justify-between gap-2">
                <Link href={ev?.url || r.news} className="font-display text-[21px] font-bold uppercase leading-none text-navy hover:text-blue">{r.name}</Link>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[#FBF1DC] text-[#8A6414]"><Icon name="trophy" size={17} /></span>
              </span>
              <span className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-[#5B6B85]">
                {(ev?.when || r.when) && <span className="flex items-center gap-1"><Icon name="calendar" size={14} />{ev?.when || r.when}</span>}
                {track && <Link href={`/tracks/${track.slug}/`} className="flex items-center gap-1 hover:text-navy hover:underline"><Icon name="pin" size={14} />{track.name}</Link>}
              </span>
              <span className="mt-auto grid grid-cols-2 gap-1.5 text-[13.5px] font-bold">
                <Link href={ev?.newsUrl || r.news} className="flex items-center justify-center gap-1.5 rounded-[9px] bg-[#EEF1F6] py-2 text-navy hover:bg-[#E2E7F0]"><Icon name="note" size={15} />News</Link>
                {futures ? (
                  <a href={futures} target="_blank" rel="noopener noreferrer sponsored" className="flex items-center justify-center gap-1.5 rounded-[9px] bg-navy py-2 text-white hover:bg-navy-deep"><Icon name="coins" size={15} />Futures</a>
                ) : (
                  <Link href={track ? `/tracks/${track.slug}/` : "/tracks/"} className="flex items-center justify-center gap-1.5 rounded-[9px] bg-[#EEF1F6] py-2 text-navy hover:bg-[#E2E7F0]"><Icon name="track" size={15} />Track</Link>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

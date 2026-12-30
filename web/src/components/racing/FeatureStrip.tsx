import Link from "@/components/HoverLink";
import Icon from "@/components/racing/icons";
import { getNewsroomRaces, type TrackPage } from "@/lib/api";
import { countdown, upcomingFeatures } from "@/lib/featureRaces";
import { formatStakes, today as calendarToday } from "@/lib/raceCalendar";

// Feature races coming up, from the race calendar (lib/featureRaces.ts): each
// with its date and countdown, track, stakes, news and, when the newsroom has
// TAB futures market (lib/featureRaces.ts FUTURES, or the Track's Main events → TAB futures link).
const key = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z]/g, "");

export default async function FeatureStrip({ tracks }: { tracks: TrackPage[] }) {
  const races = upcomingFeatures(calendarToday(), 8, await getNewsroomRaces());
  if (!races.length) return null;
  const events = tracks.flatMap((t) => (t.mainEvents ?? []).map((e) => ({ ...e, track: t })));
  const trackFor = (name: string) => {
    const k = key(name);
    return tracks.find((t) => key(t.name).startsWith(k) || k.startsWith(key(t.name).replace(/(paceway|raceway|park)$/, "")) || String(t.venueNames || "").split(",").some((v) => key(v) === k));
  };
  return (
    <section aria-labelledby="fr">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 id="fr" className="flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="trophy" size={24} />Feature races coming up</h2>
        <Link href="/international-race-calendar/" className="flex items-center gap-1 text-[14px] font-bold text-blue hover:underline"><Icon name="calendar" size={15} />Race calendar <Icon name="arrow" size={15} /></Link>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:overflow-visible md:px-0">
        {races.map((r) => {
          const ev = events.find((e) => key(e.name).includes(key(r.name)) || key(r.name).includes(key(e.name)));
          const track = trackFor(r.track) ?? ev?.track;
          const news = ev?.newsUrl || r.news || `/search/?q=${encodeURIComponent(r.name)}`;
          const futures = ev?.tabUrl || r.futures;
          const [, mo, d] = r.date.split("-");
          const soon = !r.expected && r.days <= 7;
          return (
            <li key={`${r.name}-${r.date}`} className={`flex w-[78%] shrink-0 snap-start flex-col gap-3 rounded-[14px] border bg-white p-4 md:w-auto ${soon ? "border-[#D9A53A]" : "border-line"}`}>
              <span className="flex items-start gap-3">
                <span className={`flex w-[52px] shrink-0 flex-col items-center rounded-[10px] py-1.5 ${r.expected ? "border border-dashed border-[#B9C2D3] text-[#5B6B85]" : "bg-navy text-white"}`}>
                  <span className="text-[11px] font-semibold uppercase opacity-80">{new Date(Date.UTC(2000, Number(mo) - 1, 1)).toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" })}</span>
                  <span className="font-display text-[24px] font-bold leading-none">{r.expected ? "?" : Number(d)}</span>
                </span>
                <span className="min-w-0">
                  <Link href={ev?.url || news} className="block font-display text-[20px] font-bold uppercase leading-[1.05] text-navy hover:text-blue">{r.name}</Link>
                  <span className={`mt-1 flex items-center gap-1 text-[13px] font-semibold ${soon ? "text-[#8A6414]" : "text-[#5B6B85]"}`}><Icon name="clock" size={14} />{countdown(r)}{r.tabDate ? " · date per TAB" : ""}</span>
                </span>
                {r.grade === "G1" && <span className="ml-auto rounded-[6px] bg-[#D9A53A] px-1.5 py-0.5 text-[11.5px] font-bold text-[#1d1500]">G1</span>}
              </span>
              <span className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-[#33415A]">
                {track ? (
                  <Link href={`/tracks/${track.slug}/`} className="flex items-center gap-1 hover:text-navy hover:underline"><Icon name="pin" size={14} className="text-[#5B6B85]" />{r.track}</Link>
                ) : (
                  <span className="flex items-center gap-1"><Icon name="pin" size={14} className="text-[#5B6B85]" />{r.track}</span>
                )}
                {r.stakes && <span className="flex items-center gap-1"><Icon name="coins" size={14} className="text-[#5B6B85]" />{formatStakes(r)}</span>}
                {r.distance && <span className="flex items-center gap-1"><Icon name="ruler" size={14} className="text-[#5B6B85]" />{r.distance}{/^\d+$/.test(r.distance) ? "m" : ""}</span>}
              </span>
              <span className="mt-auto grid grid-cols-2 gap-1.5 text-[13.5px] font-bold">
                <Link href={news} className="flex items-center justify-center gap-1.5 rounded-[9px] bg-[#EEF1F6] py-2 text-navy hover:bg-[#E2E7F0]"><Icon name="note" size={15} />News</Link>
                {futures ? (
                  <a href={futures} target="_blank" rel="noopener noreferrer sponsored" title="TAB futures market (opens tab.com.au)" className="flex items-center justify-center gap-1.5 rounded-[9px] bg-navy py-2 text-white hover:bg-navy-deep"><Icon name="coins" size={15} />TAB futures</a>
                ) : (
                  <Link href={`/international-race-calendar/?q=${encodeURIComponent(r.name)}${r.expected ? "&view=all" : ""}`} className="flex items-center justify-center gap-1.5 rounded-[9px] bg-[#EEF1F6] py-2 text-navy hover:bg-[#E2E7F0]"><Icon name="calendar" size={15} />Calendar</Link>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

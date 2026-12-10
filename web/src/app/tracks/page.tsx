import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/racing/icons";
import TrackOutline from "@/components/tracks/TrackOutline";
import { listTracks, type TrackPage } from "@/lib/api";


export const metadata: Metadata = {
  title: "Harness racing tracks",
  description: "Track guides for Australia and New Zealand's metropolitan harness racing tracks: feature races, weather, track records and the shape of each track.",
  alternates: { canonical: "https://harnesslink.com/tracks/" },
};

const firstPara = (s?: string | null) => (s || "").split(/\n\s*\n/)[0]?.trim() || "";

function Facts({ t }: { t: TrackPage }) {
  return (
    <span className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13.5px] text-[#33415A]">
      {(t.region || t.country) && <span className="flex items-center gap-1"><Icon name="pin" size={14} className="text-[#5B6B85]" />{t.region || t.country}</span>}
      {t.circumference && <span className="flex items-center gap-1"><Icon name="track" size={14} className="text-[#5B6B85]" />{t.circumference}m</span>}
      {t.straight && <span className="flex items-center gap-1"><Icon name="ruler" size={14} className="text-[#5B6B85]" />{t.straight}m straight</span>}
      {t.sprintLane && <span className="flex items-center gap-1"><Icon name="bolt" size={14} className="text-[#5B6B85]" />Sprint lane</span>}
    </span>
    );
}

const isNZ = (t: TrackPage) => /^(nz|new zealand)$/i.test(String(t.country ?? "").trim()) || /new zealand|canterbury|auckland|otago|southland|waikato/i.test(String(t.region ?? ""));
const SORTS = [
  { key: "all", label: "All", test: () => true },
  { key: "au", label: "Australia", test: (t: TrackPage) => !isNZ(t) },
  { key: "nz", label: "New Zealand", test: isNZ },
] as const;

export default async function TracksPage({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  const asked = (await searchParams).country;
  const sort = SORTS.find((x) => x.key === asked) ?? SORTS[0];
  const everyTrack = await listTracks();
  const tracks = everyTrack.filter(sort.test);
  const metro = tracks.filter((t) => t.metro);
  const [premier, ...rest] = metro;
  const others = tracks.filter((t) => !t.metro);

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap py-6">
          <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]"><Icon name="track" size={16} />Racing</p>
          <h1 className="mt-1 font-display text-[40px] font-bold uppercase leading-none text-navy sm:text-[52px]">Tracks</h1>
          <p className="mt-2 max-w-[640px] text-[16px] text-[#33415A]">
            The metropolitan tracks of Australian and New Zealand harness racing: their feature races, today&rsquo;s weather, track records and the shape of each circuit.
          </p>
        </div>
      </header>

      <main className="wrap flex flex-col gap-8 py-7">
        <nav aria-label="Country" className="flex w-fit rounded-[12px] bg-[#EEF1F6] p-1">
          {SORTS.map((x) => {
            const on = x.key === sort.key;
            const count = everyTrack.filter(x.test).length;
            return (
              <Link key={x.key} href={x.key === "all" ? "/tracks/" : `/tracks/?country=${x.key}`} aria-current={on ? "page" : undefined}
                className={`flex h-10 items-center gap-2 rounded-[9px] px-4 text-[15px] font-semibold transition ${on ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`}>
                {x.label} <span className="text-[13px] font-normal text-[#5B6B85]">{count}</span>
              </Link>
            );
          })}
        </nav>
        {tracks.length === 0 && <p className="rounded-[14px] bg-white px-6 py-10 text-center text-[15px] text-[#5B6B85]">No tracks here yet.</p>}
        {premier && (
          <Link href={`/tracks/${premier.slug}/`} className="group grid gap-6 rounded-[14px] border border-line bg-white p-6 hover:border-navy sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:p-8">
            <div>
              <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#8A6414]"><Icon name="trophy" size={16} />{premier.tagline || "Premier track"}</p>
              <h2 className="mt-1 flex items-center gap-3 font-display text-[36px] font-bold uppercase leading-none text-navy"><TrackOutline track={premier} width={84} className="text-navy" />{premier.name}</h2>
              <div className="mt-2"><Facts t={premier} /></div>
              {premier.description && <p className="mt-4 text-[16px] leading-relaxed text-ink">{firstPara(premier.description)}</p>}
              <span className="mt-5 inline-flex h-11 items-center gap-2 rounded-[10px] bg-navy px-5 text-[15px] font-bold text-white group-hover:bg-navy-deep">Track guide <span aria-hidden>→</span></span>
            </div>
            {!!premier.mainEvents?.length && (
              <div className="rounded-[12px] bg-[#F4F6FA] p-4">
                <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]"><Icon name="flag" size={15} />Main events</p>
                <ul className="mt-2 divide-y divide-line">
                  {premier.mainEvents.map((e) => (
                    <li key={e.name} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="font-semibold text-ink">{e.name}</span>
                      {e.when && <span className="text-[13px] text-[#5B6B85]">{e.when}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Link>
        )}

        {rest.length > 0 && (
          <section aria-labelledby="metro-h">
            <h2 id="metro-h" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="track" size={22} />Metropolitan tracks</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((t) => (
                <Link key={t.slug} href={`/tracks/${t.slug}/`} className="group flex flex-col gap-2 rounded-[14px] border border-line bg-white p-5 hover:border-navy">
                  <span className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-[26px] font-bold uppercase leading-none text-navy">{t.name}</h3>
                    <TrackOutline track={t} width={64} className="text-navy" />
                  </span>
                  <Facts t={t} />
                  {t.description && <p className="line-clamp-3 text-[14.5px] leading-relaxed text-[#33415A]">{firstPara(t.description)}</p>}
                  {!!t.mainEvents?.length && (
                    <p className="mt-auto flex items-start gap-1.5 border-t border-line pt-2.5 text-[13.5px] text-[#33415A]">
                      <Icon name="trophy" size={15} className="mt-0.5 shrink-0 text-[#8A6414]" />{t.mainEvents.map((e) => e.name).join(", ")}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section aria-labelledby="other-h">
            <h2 id="other-h" className="mb-3 flex items-center gap-2 font-display text-[24px] font-bold uppercase text-navy"><Icon name="pin" size={22} />Other tracks</h2>
            <ul className="grid gap-x-6 rounded-[14px] border border-line bg-white px-5 py-2 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((t) => (
                <li key={t.slug} className="border-b border-line py-2.5 last:border-b-0">
                  <Link href={`/tracks/${t.slug}/`} className="inline-flex items-center gap-2 font-semibold text-navy hover:text-blue hover:underline"><TrackOutline track={t} width={34} className="text-navy" />{t.name}</Link>
                  {t.region && <span className="text-[13.5px] text-[#5B6B85]"> · {t.region}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

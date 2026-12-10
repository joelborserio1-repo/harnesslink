import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrack } from "@/lib/api";
import type { Race } from "@/lib/analysis";
import { trackWeather } from "@/lib/trackWeather";
import TrackGuide from "@/components/analysis/TrackGuide";
import TrackWeatherPanel from "@/components/tracks/TrackWeatherPanel";
import TrackRecords from "@/components/tracks/TrackRecords";
import TrackMapSvg from "@/components/tracks/TrackMapSvg";
import TrackOutline from "@/components/tracks/TrackOutline";
import WindLab from "@/components/tracks/WindLab";

export const revalidate = 300;

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const t = await getTrack((await params).slug);
  if (!t) return {};
  const lead = (t.description || "").split(/\n\s*\n/)[0]?.trim();
  return {
    title: `${t.name} track guide`,
    description: lead ? lead.slice(0, 160) : `${t.name}: feature races, weather, track records and the shape of the track.`,
    alternates: { canonical: `https://harnesslink.com/tracks/${t.slug}/` },
  };
}

const DIR = { anticlockwise: "Anticlockwise", clockwise: "Clockwise" } as const;
const STATUS = { metro: "Metropolitan", provincial: "Provincial", country: "Country" } as const;

export default async function TrackPage({ params }: Params) {
  const t = await getTrack((await params).slug);
  if (!t) notFound();
  const lat = Number(t.latitude), lng = Number(t.longitude);
  const weather = Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? await trackWeather(lat, lng) : null;
  const place = (t.venueNames || "").split(",")[0]?.trim() || t.name;

  const mobile = (t.starts || []).filter((s) => s.mobile).map((s) => s.distance).sort((a, b) => a - b);
  const standing = (t.starts || []).filter((s) => s.standing).map((s) => s.distance).sort((a, b) => a - b);
  const facts = [
    ["Circumference", t.circumference ? `${t.circumference}m` : null],
    ["Home straight", t.straight ? `${t.straight}m` : null],
    ["Direction", t.direction ? DIR[t.direction] : null],
    ["Sprint lane", t.sprintLane == null ? null : t.sprintLane ? "Yes" : "No"],
    ["Radius on turns", t.turnRadius ? `${t.turnRadius}m` : null],
    ["Field max. (mobile)", t.fieldLimitMobile ? `${t.fieldLimitMobile} runners` : null],
    ["Front line (mobile)", t.frontLineMobile ? String(t.frontLineMobile) : null],
    ["Mobile distances", mobile.length ? mobile.map((d) => `${d}m`).join(", ") : null],
    ["Standing distances", standing.length ? standing.map((d) => `${d}m`).join(", ") : null],
    ["Status", t.status ? STATUS[t.status] : null],
    ["TAB code", t.tabCode || null],
    ["Short name", t.abbreviation || null],
  ].filter(([, v]) => v) as [string, string][];

  // The oval is drawn with every start distance the newsroom lists for the track.
  const startRaces = (t.starts || []).flatMap((s) => [
    ...(s.mobile ? [{ distance: s.distance, start: "mobile" }] : []),
    ...(s.standing ? [{ distance: s.distance, start: "standing" }] : []),
    ...(!s.mobile && !s.standing ? [{ distance: s.distance, start: null }] : []),
  ]) as unknown as Race[];

  const paras = (t.description || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const records = t.records || [];

  return (
    <div className="hl-track bg-[#F7F6F2] font-['Barlow',sans-serif]">
      <header className="border-b border-line bg-white">
        <div className="wrap py-6">
          <nav className="flex items-center gap-1.5 text-[14px] text-[#5B6B85]" aria-label="Breadcrumb">
            <Link href="/tracks/" className="hover:text-navy hover:underline">Tracks</Link> <span aria-hidden="true">›</span> <span className="text-ink">{t.name}</span>
          </nav>
          <h1 className="mt-1 flex items-center gap-4 font-display text-[40px] font-bold uppercase leading-none text-navy sm:text-[54px]"><TrackOutline track={t} width={76} className="text-navy" />{t.name}</h1>
          <p className="mt-2 text-[15px] font-semibold text-[#8A6414]">
            {[t.tagline, t.status ? STATUS[t.status] : t.metro ? "Metropolitan" : null, [t.region, t.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>
      <div className="wrap py-7">

      {/* The 3D track first: the picture readers come for. */}
      {/* Drawn only with both measurements: the oval is built from them. */}
      {t.mapSvg ? (
        <div className="mb-7">
          <TrackMapSvg svg={t.mapSvg} name={t.name} />
        </div>
      ) : t.circumference && t.straight ? (
        <div className="mb-7">
          <TrackGuide track={t} races={startRaces} showInfo={false} showRecords={false} showHead={false} />
        </div>
      ) : null}

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-7">
          {paras.length > 0 && (
            <section className="sheet px-6 py-6 sm:px-8">
              <div className="prose-article">
                {paras.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          )}

          <TrackRecords records={records} />

          {!!t.mainEvents?.length && (
            <section className="sheet px-6 py-6 sm:px-8" aria-labelledby="ev-h">
              <h2 id="ev-h" className="font-display text-[26px] font-bold uppercase text-navy">Main events</h2>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {t.mainEvents.map((e) => (
                  <li key={e.name} className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4 py-3">
                    <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[color:var(--color-accent)]">{e.when || "\u00a0"}</span>
                    <div className="min-w-0">
                      {e.url ? (
                        <Link href={e.url} className="font-headline text-[19px] font-bold text-navy hover:underline">{e.name}</Link>
                      ) : (
                        <span className="font-headline text-[19px] font-bold text-navy">{e.name}</span>
                      )}
                      {e.note && <p className="text-[14px] text-muted">{e.note}</p>}
                      {(e.newsUrl || e.tabUrl) && (
                        <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] font-semibold">
                          {e.newsUrl && <Link href={e.newsUrl} className="text-navy hover:underline">Harnesslink news &rarr;</Link>}
                          {e.tabUrl && <a href={e.tabUrl} target="_blank" rel="noopener noreferrer sponsored" className="text-navy hover:underline">TAB futures market &rarr;</a>}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-7">
          {Number.isFinite(lat) && (lat || lng) ? <TrackWeatherPanel weather={weather} place={place} bearing={t.straightBearing} direction={t.direction} /> : null}
          <WindLab name={t.name} direction={t.direction} bearing={t.straightBearing} circumference={t.circumference} straight={t.straight} liveFrom={weather?.now.windFrom} liveSpeed={weather?.now.wind} />
          {facts.length > 0 && (
            <section className="sheet px-5 py-5" aria-labelledby="facts-h">
              <h2 id="facts-h" className="font-display text-[20px] font-bold uppercase text-navy">Track facts</h2>
              <dl className="mt-2 divide-y divide-line text-[14px]">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-semibold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </aside>
      </div>
      </div>
    </div>
  );
}

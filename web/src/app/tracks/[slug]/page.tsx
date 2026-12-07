import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrack } from "@/lib/api";
import type { Race } from "@/lib/analysis";
import { trackWeather } from "@/lib/trackWeather";
import TrackGuide from "@/components/analysis/TrackGuide";
import TrackWeatherPanel from "@/components/tracks/TrackWeatherPanel";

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

export default async function TrackPage({ params }: Params) {
  const t = await getTrack((await params).slug);
  if (!t) notFound();
  const lat = Number(t.latitude), lng = Number(t.longitude);
  const weather = Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? await trackWeather(lat, lng) : null;
  const place = (t.venueNames || "").split(",")[0]?.trim() || t.name;

  const facts = [
    ["Circumference", t.circumference ? `${t.circumference}m` : null],
    ["Home straight", t.straight ? `${t.straight}m` : null],
    ["Direction", t.direction ? DIR[t.direction] : null],
    ["Sprint lane", t.sprintLane == null ? null : t.sprintLane ? "Yes" : "No"],
    ["Field (mobile)", t.fieldLimitMobile ? `${t.fieldLimitMobile} runners` : null],
    ["Front line (mobile)", t.frontLineMobile ? `${t.frontLineMobile} gates` : null],
    ["Region", [t.region, t.country].filter(Boolean).join(", ") || null],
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
    <div className="wrap my-7">
      <nav className="meta mb-3" aria-label="Breadcrumb">
        <Link href="/tracks/" className="hover:underline">Tracks</Link> <span aria-hidden="true">/</span> {t.name}
      </nav>
      <header className="mb-6">
        <p className="kicker kicker-gold">{t.tagline || (t.metro ? "Metropolitan track" : "Track")}</p>
        <h1 className="font-headline mt-1 text-[38px] font-bold leading-tight text-navy sm:text-[50px]">{t.name}</h1>
        {t.region && <p className="meta mt-1">{[t.region, t.country].filter(Boolean).join(", ")}</p>}
      </header>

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

          {!!t.mainEvents?.length && (
            <section className="sheet px-6 py-6 sm:px-8" aria-labelledby="ev-h">
              <h2 id="ev-h" className="rule-head">Main events</h2>
              <ul className="mt-2 divide-y divide-line">
                {t.mainEvents.map((e) => (
                  <li key={e.name} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-4">
                    <div>
                      {e.url ? (
                        <Link href={e.url} className="font-headline text-[19px] font-bold text-navy hover:underline">{e.name}</Link>
                      ) : (
                        <span className="font-headline text-[19px] font-bold text-navy">{e.name}</span>
                      )}
                      {e.note && <p className="text-[14px] text-muted">{e.note}</p>}
                    </div>
                    {e.when && <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{e.when}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {t.circumference ? (
            <TrackGuide track={t} races={startRaces} subtitle="Start positions and track records" showInfo={false} stackRecords />
          ) : (
            records.length > 0 && (
              <section className="sheet px-6 py-6 sm:px-8" aria-labelledby="rec-h">
                <h2 id="rec-h" className="rule-head">Track records</h2>
                <table className="mt-2 w-full text-[14px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted">
                      <th className="py-1">Distance</th><th className="py-1">Mile rate</th><th className="py-1">Horse</th><th className="py-1">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-1.5">{r.distance}m {r.start === "standing" ? "SS" : "MS"}{r.gait === "trot" ? " (trot)" : ""}</td>
                        <td className="py-1.5 font-semibold">{r.mileRate}</td>
                        <td className="py-1.5">{r.horse}</td>
                        <td className="py-1.5 text-muted">{r.date ? new Date(`${r.date}T12:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )
          )}
        </div>

        <aside className="space-y-7">
          {weather !== undefined && (Number.isFinite(lat) && (lat || lng) ? <TrackWeatherPanel weather={weather} place={place} /> : null)}
          {facts.length > 0 && (
            <section className="sheet px-5 py-5" aria-labelledby="facts-h">
              <h2 id="facts-h" className="kicker">Track facts</h2>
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
  );
}

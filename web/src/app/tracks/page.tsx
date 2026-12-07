import type { Metadata } from "next";
import Link from "next/link";
import { listTracks, type TrackPage } from "@/lib/api";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Harness racing tracks",
  description: "Track guides for Australia and New Zealand's metropolitan harness racing tracks: feature races, weather, track records and the shape of each track.",
  alternates: { canonical: "https://harnesslink.com/tracks/" },
};

const facts = (t: TrackPage) =>
  [t.circumference ? `${t.circumference}m circumference` : null, t.straight ? `${t.straight}m home straight` : null, t.sprintLane ? "Sprint lane" : null].filter(Boolean).join(" · ");

const firstPara = (s?: string | null) => (s || "").split(/\n\s*\n/)[0]?.trim() || "";

export default async function TracksPage() {
  const tracks = await listTracks();
  const metro = tracks.filter((t) => t.metro);
  const [premier, ...rest] = metro;
  const others = tracks.filter((t) => !t.metro);

  return (
    <div className="wrap my-7">
      <header className="mb-6">
        <p className="kicker">Racing</p>
        <h1 className="font-headline mt-1 text-[40px] font-bold leading-none text-navy sm:text-[52px]">Tracks</h1>
        <p className="mt-3 max-w-[640px] text-[16px] text-[#4a4e57]">
          The metropolitan tracks of Australian and New Zealand harness racing: their feature races, today&rsquo;s weather, track records and the shape of each circuit.
        </p>
      </header>

      {premier && (
        <Link href={`/tracks/${premier.slug}/`} className="sheet group mb-7 grid gap-6 px-6 py-7 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:px-9">
          <div>
            <p className="kicker kicker-gold">{premier.tagline || "Premier track"}</p>
            <h2 className="font-headline mt-1 text-[34px] font-bold leading-tight text-navy group-hover:underline">{premier.name}</h2>
            <p className="meta mt-1">{[premier.region, facts(premier)].filter(Boolean).join(" · ")}</p>
            {premier.description && <p className="mt-4 text-[16px] leading-relaxed text-ink">{firstPara(premier.description)}</p>}
            <span className="btn mt-5 inline-block">Track guide</span>
          </div>
          {!!premier.mainEvents?.length && (
            <div className="border-t border-line pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
              <p className="kicker">Main events</p>
              <ul className="mt-2 divide-y divide-line">
                {premier.mainEvents.map((e) => (
                  <li key={e.name} className="flex items-baseline justify-between gap-3 py-2">
                    <span className="font-semibold text-ink">{e.name}</span>
                    {e.when && <span className="text-[13px] text-muted">{e.when}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Link>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="metro-h">
          <h2 id="metro-h" className="rule-head">Metropolitan tracks</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((t) => (
              <Link key={t.slug} href={`/tracks/${t.slug}/`} className="sheet group flex flex-col px-5 py-5">
                <p className="kicker">{t.region || t.country}</p>
                <h3 className="font-headline mt-1 text-[24px] font-bold leading-tight text-navy group-hover:underline">{t.name}</h3>
                {facts(t) && <p className="meta mt-1">{facts(t)}</p>}
                {t.description && <p className="mt-3 line-clamp-3 text-[14px] leading-relaxed text-ink">{firstPara(t.description)}</p>}
                {!!t.mainEvents?.length && (
                  <p className="mt-auto pt-3 text-[13px] text-muted">
                    <b className="font-semibold text-ink">Main events:</b> {t.mainEvents.map((e) => e.name).join(", ")}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="other-h" className="mt-9">
          <h2 id="other-h" className="rule-head">Other tracks</h2>
          <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-3">
            {others.map((t) => (
              <li key={t.slug}>
                <Link href={`/tracks/${t.slug}/`} className="font-semibold text-navy hover:underline">
                  {t.name}
                </Link>
                {t.region && <span className="text-[13px] text-muted"> · {t.region}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

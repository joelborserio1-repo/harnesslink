import type { Track } from "@/components/analysis/TrackGuide";

type Rec = NonNullable<Track["records"]>[number];

const when = (d?: string | null) =>
  d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

function Board({ title, rows }: { title: string; rows: Rec[] }) {
  const sorted = [...rows].sort((a, b) => a.distance - b.distance || (a.start === "standing" ? 1 : 0) - (b.start === "standing" ? 1 : 0));
  return (
    <div className="min-w-0">
      <h3 className="border-b-2 border-navy pb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-navy">{title}</h3>
      <ol className="divide-y divide-line">
        {sorted.map((r, i) => (
          <li key={i} className="grid grid-cols-[84px_76px_minmax(0,1fr)] items-center gap-3 py-3">
            <div>
              <p className="font-headline text-[18px] font-bold leading-none text-ink">{r.distance}m</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{r.start === "standing" ? "Standing" : "Mobile"}</p>
            </div>
            <p className="font-headline text-[22px] font-bold tabular-nums leading-none text-navy">{r.mileRate || "–"}</p>
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">
                {r.newsUrl ? (
                  <a href={r.newsUrl} className="text-navy hover:underline">{r.horse || "–"}</a>
                ) : (
                  r.horse || "–"
                )}
              </p>
              <p className="text-[12px] text-muted">{when(r.date)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Track records, pacers beside trotters: distance and start, the mile rate, the
// horse and the date it was set.
export default function TrackRecords({ records }: { records: Rec[] }) {
  const pace = records.filter((r) => r.gait === "pace");
  const trot = records.filter((r) => r.gait === "trot");
  if (!pace.length && !trot.length) return null;
  return (
    <section className="sheet px-6 py-6 sm:px-8" aria-labelledby="rec-h">
      <h2 id="rec-h" className="font-headline text-[26px] font-bold text-navy">Track records</h2>
      <p className="mt-1 text-[13px] text-muted">Mile rate is the time for each mile of the race.</p>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        {pace.length > 0 && <Board title="Pacers" rows={pace} />}
        {trot.length > 0 && <Board title="Trotters" rows={trot} />}
      </div>
    </section>
  );
}

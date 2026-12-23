"use client";

import Link from "@/components/HoverLink";
import { useMemo, useState } from "react";
import { Chevron, useDropdown } from "@/components/NavDropdown";

// The Tracks menu: every track in a large panel under the bar, grouped by
// country and state, metro tracks first in each group, with a search box that
// filters as you type (name or state). Enter opens the first match.

export type TrackLink = { name: string; slug: string; region: string | null; country: string | null; metro: boolean };

const COUNTRY: Record<string, string> = { AU: "Australia", NZ: "New Zealand" };
const STATE_ORDER = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "NT", "ACT"];

function groups(tracks: TrackLink[], q: string) {
  const s = q.trim().toLowerCase();
  const hit = tracks.filter((t) => !s || t.name.toLowerCase().includes(s) || (t.region || "").toLowerCase().includes(s) || (COUNTRY[t.country || ""] || "").toLowerCase().includes(s));
  const byCountry = new Map<string, Map<string, TrackLink[]>>();
  for (const t of hit) {
    const c = COUNTRY[t.country || ""] || t.country || "Other";
    const r = t.region || "Other";
    if (!byCountry.has(c)) byCountry.set(c, new Map());
    const m = byCountry.get(c)!;
    m.set(r, [...(m.get(r) || []), t]);
  }
  const countries = [...byCountry.entries()].sort((a, b) => (a[0] === "Australia" ? -1 : b[0] === "Australia" ? 1 : a[0].localeCompare(b[0])));
  return {
    count: hit.length,
    first: hit[0] || null,
    countries: countries.map(([c, m]) => ({
      country: c,
      regions: [...m.entries()]
        .sort((a, b) => ((STATE_ORDER.indexOf(a[0]) + 1 || 99) - (STATE_ORDER.indexOf(b[0]) + 1 || 99)) || a[0].localeCompare(b[0]))
        .map(([region, list]) => ({ region, list: list.sort((x, y) => Number(y.metro) - Number(x.metro) || x.name.localeCompare(y.name)) })),
    })),
  };
}

function Search({ q, setQ, onEnter }: { q: string; setQ: (v: string) => void; onEnter: () => void }) {
  return (
    <input
      type="search"
      value={q}
      onChange={(e) => setQ(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && onEnter()}
      placeholder="Search tracks or states…"
      aria-label="Search tracks"
      className="font-ui w-full border-b border-white/40 bg-transparent py-2 text-[16px] text-white placeholder:text-white/50 focus:border-white focus:outline-none"
    />
  );
}

function Lists({ tracks, q, onPick, columns }: { tracks: TrackLink[]; q: string; onPick: () => void; columns: boolean }) {
  const g = useMemo(() => groups(tracks, q), [tracks, q]);
  if (!g.count) return <p className="font-ui py-4 text-[15px] text-white/70">No track matches &ldquo;{q}&rdquo;.</p>;
  return (
    <div className={columns ? "grid gap-x-8 gap-y-5 [grid-template-columns:repeat(auto-fill,minmax(170px,1fr))]" : "space-y-4"}>
      {g.countries.flatMap(({ country, regions }) =>
        regions.map(({ region, list }) => (
          <div key={`${country}-${region}`}>
            <p className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] text-amber">
              {country === "Australia" ? region : `${country}${region !== "Other" ? ` · ${region}` : ""}`}
            </p>
            <ul className="mt-1.5">
              {list.map((t) => (
                <li key={t.slug}>
                  <Link href={`/tracks/${t.slug}/`} onClick={onPick} className="font-ui flex items-baseline gap-2 py-1 text-[15px] text-white hover:underline">
                    <span className={t.metro ? "font-semibold" : "font-normal text-white/85"}>{t.name}</span>
                    {t.metro && <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/50">Metro</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

const ITEM = "font-ui flex h-16 items-center gap-1.5 whitespace-nowrap px-3 text-[15px] font-semibold uppercase tracking-[0.04em] text-white hover:text-white/75 xl:px-4";

// Computers: the header item and its full-width panel.
export default function TracksMenu({ tracks }: { tracks: TrackLink[] }) {
  const { open, setOpen, hoverOpen, toggle, ref } = useDropdown();
  const [q, setQ] = useState("");
  const go = () => {
    const first = groups(tracks, q).first;
    if (first) window.location.href = `/tracks/${first.slug}/`;
  };
  return (
    <div ref={ref} onMouseEnter={hoverOpen} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-haspopup="true" aria-expanded={open} onClick={toggle} className={ITEM}>
        Tracks <Chevron className={`opacity-80 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 border-t-2 border-amber bg-navy shadow-[0_14px_28px_rgba(0,0,0,0.3)]" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <div className="wrap py-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="w-full max-w-[420px]">
                <Search q={q} setQ={setQ} onEnter={go} />
              </div>
              <Link href="/tracks/" onClick={() => setOpen(false)} className="font-ui text-[14px] font-semibold text-amber hover:underline">
                All tracks with weather, records and main events &rarr;
              </Link>
            </div>
            <div className="mt-5 max-h-[60vh] overflow-y-auto">
              <Lists tracks={tracks} q={q} onPick={() => setOpen(false)} columns />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Phones: the same search and list inside the folding menu.
export function TracksMobileList({ tracks, onPick }: { tracks: TrackLink[]; onPick: () => void }) {
  const [q, setQ] = useState("");
  return (
    <div className="space-y-3 pb-3 pl-3">
      <Search q={q} setQ={setQ} onEnter={() => {}} />
      <Lists tracks={tracks} q={q} onPick={onPick} columns={false} />
      <Link href="/tracks/" onClick={onPick} className="font-ui block text-[14px] font-semibold text-amber">
        All tracks &rarr;
      </Link>
    </div>
  );
}

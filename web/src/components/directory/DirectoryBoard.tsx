"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/racing/icons";
import type { DirectoryListingSummary } from "@/lib/api";

// One category of the directory: search and filters, the listings with a full
// profile as photo cards, then every listing A to Z. Used by /directory/
// (stallions) and /directory/{type}/.
const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, "");
const seg = (on: boolean) =>
  `h-10 rounded-[9px] px-4 text-[15px] font-semibold transition ${on ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`;

export function ListingCard({ l }: { l: DirectoryListingSummary }) {
  const stand = l.status_note || (l.gait ? l.stud_name : [l.region, l.country].filter(Boolean).join(", "));
  return (
    <Link href={l.path} className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-line bg-white hover:border-navy">
      <span className="relative block aspect-[16/10] shrink-0 bg-[#EEF1F6]">
        {l.photo?.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.photo.src} srcSet={l.photo.srcset || undefined} sizes="(max-width: 640px) 100vw, 320px" alt={l.name} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[50%_25%]" />
        ) : (
          <span className="grid h-full place-items-center text-[#A9B4C8]"><Icon name="stable" size={44} /></span>
        )}
        {l.is_featured && <span className="absolute left-3 top-3 rounded-full bg-amber px-2.5 py-1 text-[12.5px] font-bold text-[#241a00]">Featured</span>}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-4">
        <span className="flex items-baseline justify-between gap-2">
          <b className="font-display text-[23px] font-bold uppercase leading-none text-navy group-hover:text-blue">{l.name}</b>
          {l.gait && <span className="shrink-0 text-[13.5px] font-semibold text-[#5B6B85]">{l.gait}</span>}
        </span>
        {!l.sire && l.summary && <span className="line-clamp-3 text-[14.5px] text-[#33415A]">{l.summary}</span>}
        {l.sire && l.dam && <span className="text-[14px] capitalize text-[#33415A]">{l.sire.toLowerCase()} × {l.dam.toLowerCase()}</span>}
        {stand && <span className="flex items-start gap-1.5 text-[14px] text-[#5B6B85]">{!/^frozen$/i.test(stand) && <Icon name="pin" size={15} className="mt-[3px]" />}{/^frozen$/i.test(stand) ? "Frozen semen" : stand}</span>}
        {l.service_fee && <span className="mt-auto border-t border-line pt-2.5 text-[14.5px] font-semibold text-navy">{l.service_fee}</span>}
      </span>
    </Link>
  );
}

export default function DirectoryBoard({
  listings,
  plural,
  countries,
  gait: hasGait,
}: {
  listings: DirectoryListingSummary[];
  plural: string;
  countries: string[];
  gait?: boolean;
}) {
  const [q, setQ] = useState("");
  const [gait, setGait] = useState("");
  const [country, setCountry] = useState("");
  const [stud, setStud] = useState("");
  const lower = plural.toLowerCase();

  const studs = useMemo(() => [...new Set(listings.map((l) => l.stud_name).filter((s): s is string => !!s))].sort(), [listings]);
  const shown = useMemo(() => {
    const t = plain(q.trim());
    return listings.filter(
      (l) =>
        (!t || plain([l.name, l.stud_name, l.region, l.country, l.status_note, l.sire].filter(Boolean).join(" ")).includes(t)) &&
        (!gait || l.gait === gait) &&
        (!country || l.country === country) &&
        (!stud || l.stud_name === stud),
    );
  }, [listings, q, gait, country, stud]);

  // Until a category is long enough to need an A to Z, every listing gets a card.
  const short = !hasGait && listings.length <= 24;
  const full = shown.filter((l) => short || l.is_featured || l.is_paying || l.photo);
  const letters = useMemo(() => {
    const m = new Map<string, DirectoryListingSummary[]>();
    for (const l of [...shown].sort((a, b) => a.name.localeCompare(b.name))) {
      const k = /^[a-z]/i.test(l.name) ? l.name[0].toUpperCase() : "#";
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m];
  }, [shown]);
  const filtered = !!(q || gait || country || stud);
  const clear = () => { setQ(""); setGait(""); setCountry(""); setStud(""); };
  const select = "h-12 w-full min-w-0 rounded-[12px] border border-line bg-white px-3 text-[15px] font-semibold text-navy focus:border-navy focus:outline-none sm:w-auto sm:max-w-[220px]";

  return (
    <div className="flex flex-col gap-8">
      <div>
        <div className="flex flex-wrap items-center gap-2.5" role="search">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Find ${lower} by name${hasGait ? ", stud" : ""} or place`}
            aria-label={`Find ${lower}`}
            className="h-12 w-full min-w-0 rounded-[12px] border border-line bg-white px-4 text-[16px] text-ink placeholder:text-[#6B7892] focus:border-navy focus:outline-none lg:w-auto lg:flex-1"
          />
          {hasGait && (
            <div className="flex w-full rounded-[12px] bg-[#E6EAF2] p-1 sm:w-fit" role="group" aria-label="Gait">
              {[["", "All"], ["Pacer", "Pacers"], ["Trotter", "Trotters"]].map(([v, label]) => (
                <button key={v} type="button" aria-pressed={gait === v} onClick={() => setGait(v)} className={`flex-1 sm:flex-none ${seg(gait === v)}`}>{label}</button>
              ))}
            </div>
          )}
          {studs.length > 1 && (
            <select value={stud} onChange={(e) => setStud(e.target.value)} aria-label="Stud" className={select}>
              <option value="">All studs</option>
              {studs.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
          {countries.length > 1 && (
            <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country" className={select}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </div>
        <p aria-live="polite" className="mt-3 text-[15px] text-[#5B6B85]">
          {shown.length} {shown.length === 1 ? "listing" : "listings"}
          {filtered && <> · <button type="button" onClick={clear} className="font-semibold text-blue hover:underline">Clear filters</button></>}
        </p>
      </div>

      {shown.length === 0 && (
        <p className="rounded-[14px] border border-line bg-white px-5 py-10 text-center text-[15px] text-[#33415A]">No {lower} match that search.</p>
      )}

      {full.length > 0 && (
        <section aria-labelledby="full">
          <h2 id="full" className="mb-3 flex items-center gap-2.5 font-display text-[28px] font-bold uppercase leading-none text-navy"><Icon name="trophy" size={24} />{hasGait ? "Standing at stud" : short ? plural : "Full profiles"}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {full.map((l) => <li key={l.id}><ListingCard l={l} /></li>)}
          </ul>
        </section>
      )}

      {!short && letters.length > 0 && (
        <section aria-labelledby="az">
          <h2 id="az" className="mb-3 flex items-center gap-2.5 font-display text-[28px] font-bold uppercase leading-none text-navy"><Icon name="list" size={24} />{plural} A to Z</h2>
          {letters.length > 6 && (
            <nav aria-label="Jump to a letter" className="mb-4 flex flex-wrap gap-1">
              {letters.map(([k]) => (
                <a key={k} href={`#letter-${k}`} className="grid h-9 w-9 place-items-center rounded-[9px] border border-line bg-white text-[15px] font-semibold text-navy hover:border-navy">{k}</a>
              ))}
            </nav>
          )}
          <div className="gap-4 sm:columns-2 lg:columns-3">
            {letters.map(([k, rows]) => (
              <section key={k} id={`letter-${k}`} aria-label={k} className="mb-4 scroll-mt-20 break-inside-avoid overflow-hidden rounded-[14px] border border-line bg-white">
                <h3 className="border-b border-line bg-[#F7F8FB] px-4 py-2 font-display text-[22px] font-bold leading-none text-navy">{k}</h3>
                <ul className="divide-y divide-line">
                  {rows.map((l) => (
                    <li key={l.id}>
                      <Link href={l.path} className="flex min-h-[46px] items-center justify-between gap-3 px-4 py-2 hover:bg-[#F7F8FB]">
                        <span className="min-w-0">
                          <b className="block text-[16px] font-semibold text-navy">{l.name}</b>
                          {l.stud_name && <span className="block text-[13.5px] text-[#5B6B85]">{l.stud_name}</span>}
                        </span>
                        {(l.gait || l.country) && <span className="shrink-0 text-[13.5px] text-[#5B6B85]">{l.gait || l.country}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

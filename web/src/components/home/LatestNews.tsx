"use client";

import Link from "next/link";
import { useState } from "react";
import Thumb from "@/components/Thumb";
import type { ArticleSummary } from "@/lib/api";

// The homepage rail's running news list: the newest stories, filterable by
// country (starting on the reader's own, from their location), a lead story
// with its photo and standfirst, then compact rows with thumbnails and how
// long ago each was filed.

export type NewsItem = ArticleSummary & { when: string };

const TABS = [
  { key: "all", label: "All", slug: null },
  { key: "au", label: "AUS", slug: "australia" },
  { key: "nz", label: "NZ", slug: "new-zealand" },
  { key: "usa", label: "USA", slug: "usa" },
  { key: "ca", label: "CAN", slug: "canada" },
] as const;

const TONE: Record<string, string> = {
  australia: "text-[#0F5132]",
  "new-zealand": "text-[#111827]",
  usa: "text-[#B42318]",
  canada: "text-[#B42318]",
};

const inCountry = (a: ArticleSummary, slug: string | null) =>
  !slug || a.category?.slug === slug || a.categories.some((c) => c.slug === slug);

export default function LatestNews({ items, start = "all", limit = 7 }: { items: NewsItem[]; start?: string; limit?: number }) {
  const [tab, setTab] = useState<string>(TABS.some((t) => t.key === start) ? start : "all");
  const slug = TABS.find((t) => t.key === tab)?.slug ?? null;
  const list = items.filter((a) => inCountry(a, slug)).slice(0, limit);
  const [lead, ...rest] = list;
  const label = TABS.find((t) => t.key === tab)?.label;

  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-white font-['Barlow',sans-serif]">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h2 className="flex items-center gap-2 font-display text-[22px] font-bold uppercase leading-none text-navy">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D9A53A] opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#D9A53A]" />
          </span>
          Latest news
        </h2>
        {lead && <span className="text-[12.5px] text-[#5B6B85]">Updated {lead.when}</span>}
      </div>

      <div role="tablist" aria-label="Country" className="mx-4 mt-3 flex rounded-[10px] bg-[#EEF1F6] p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`h-8 flex-1 rounded-[7px] text-[13px] font-semibold transition ${tab === t.key ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!lead ? (
        <p className="px-4 py-8 text-center text-[14px] text-[#5B6B85]">No {label} stories in the latest news.</p>
      ) : (
        <>
          <Link href={lead.url} className="group mx-4 mt-3 block">
            <span className="block aspect-[16/9] overflow-hidden rounded-[10px] bg-mist">
              <Thumb image={lead.image} seed={lead.id} alt="" sizes="300px" className="transition duration-500 group-hover:scale-[1.03]" />
            </span>
            <span className={`mt-2.5 block text-[12px] font-bold uppercase tracking-[0.04em] ${TONE[lead.category?.slug ?? ""] ?? "text-[#1A4BB5]"}`}>
              {lead.category?.name}
              <span className="font-medium normal-case tracking-normal text-[#5B6B85]"> · {lead.when}</span>
            </span>
            <b className="mt-0.5 block text-[17px] leading-snug text-navy group-hover:underline">{lead.title}</b>
            {lead.excerpt && <span className="mt-1 line-clamp-2 block text-[13.5px] leading-snug text-[#33415A]">{lead.excerpt}</span>}
          </Link>

          <ol className="mt-3 divide-y divide-line border-t border-line">
            {rest.map((a) => (
              <li key={a.id}>
                <Link href={a.url} className="group flex gap-3 px-4 py-3 hover:bg-[#F7F8FB]">
                  <span className="h-[54px] w-[72px] shrink-0 overflow-hidden rounded-[8px] bg-mist">
                    <Thumb image={a.image} seed={a.id} alt="" sizes="72px" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-bold uppercase tracking-[0.04em]">
                      <span className={TONE[a.category?.slug ?? ""] ?? "text-[#1A4BB5]"}>{a.category?.name}</span>
                      <span className="font-medium normal-case tracking-normal text-[#5B6B85]"> · {a.when}</span>
                    </span>
                    <span className="line-clamp-2 text-[14.5px] font-semibold leading-snug text-navy group-hover:underline">{a.title}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}

      <Link href={tab === "all" ? "/news/" : `/news/?country=${tab}`} className="flex items-center justify-center gap-1.5 border-t border-line py-3 text-[14px] font-bold text-[#1A4BB5] hover:bg-[#F7F8FB]">
        More {tab === "all" ? "" : `${label} `}news <span aria-hidden>→</span>
      </Link>
    </section>
  );
}

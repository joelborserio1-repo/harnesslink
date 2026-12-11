"use client";

import Link from "next/link";
import { useState } from "react";
import Thumb from "@/components/Thumb";
import type { ArticleSummary } from "@/lib/api";

// The homepage's running news list beside the slider: the newest stories,
// filterable by country (starting on the reader's own, from their location),
// as rows with thumbnails and how long ago each was filed.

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
  const lead = list[0];
  const label = TABS.find((t) => t.key === tab)?.label;

  return (
    <section className="flex flex-col overflow-hidden rounded-[14px] border border-line bg-white">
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

      {list.length === 0 ? (
        <p className="flex-1 px-4 py-8 text-center text-[14px] text-[#5B6B85]">No {label} stories in the latest news.</p>
      ) : (
        <ol className="mt-3 flex-1 divide-y divide-line border-t border-line">
          {list.map((a) => (
            <li key={a.id}>
              <Link href={a.url} className="group flex gap-3 px-4 py-3 hover:bg-[#F7F8FB]">
                <span className="h-[60px] w-[88px] shrink-0 overflow-hidden rounded-[8px] bg-mist">
                  <Thumb image={a.image} seed={a.id} alt="" sizes="88px" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-bold uppercase tracking-[0.04em]">
                    <span className={TONE[a.category?.slug ?? ""] ?? "text-[#1A4BB5]"}>{a.category?.name}</span>
                    <span className="font-medium normal-case tracking-normal text-[#5B6B85]"> · {a.when}</span>
                  </span>
                  <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-navy group-hover:underline">{a.title}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <Link href={tab === "all" ? "/news/" : `/news/?country=${tab}`} className="flex items-center justify-center gap-1.5 border-t border-line py-3 text-[14px] font-bold text-[#1A4BB5] hover:bg-[#F7F8FB]">
        More {tab === "all" ? "" : `${label} `}news <span aria-hidden>→</span>
      </Link>
    </section>
  );
}

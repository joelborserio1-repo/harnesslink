"use client";

import { useEffect, useRef, useState } from "react";
import type { Thumb } from "@/lib/api";

// A story's photos when it has more than one (lead photo + Strapi "Gallery"):
// swipe on a phone, arrows or keyboard on a computer, one caption at a time.
// Plain scroll-snap, so every photo is in the page for search engines and the
// row still scrolls if scripts fail.
export default function PhotoCarousel({ photos, title }: { photos: NonNullable<Thumb>[]; title: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const to = (i + photos.length) % photos.length;
    el.scrollTo({ left: to * el.clientWidth, behavior: "smooth" });
  };

  const current = photos[Math.min(index, photos.length - 1)];
  const arrow =
    "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-navy/85 text-white hover:bg-navy";

  return (
    <figure
      className="mt-7"
      aria-roledescription="carousel"
      aria-label={`Photos: ${title}`}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
    >
      <div className="relative bg-[#0b1a33]">
        <div
          ref={track}
          tabIndex={0}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((p, i) => (
            <div
              key={p.src}
              className="flex aspect-[3/2] w-full shrink-0 snap-center items-center justify-center"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${photos.length}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.src}
                srcSet={p.srcset || undefined}
                sizes="(max-width: 768px) 100vw, 720px"
                alt={p.alt || title}
                width={p.width ?? undefined}
                height={p.height ?? undefined}
                fetchPriority={i === 0 ? "high" : undefined}
                loading={i === 0 ? undefined : "lazy"}
                className="h-full w-full object-contain"
              />
            </div>
          ))}
        </div>
        <button type="button" aria-label="Previous photo" onClick={() => go(index - 1)} className={`${arrow} left-0`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <button type="button" aria-label="Next photo" onClick={() => go(index + 1)} className={`${arrow} right-0`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <span className="absolute bottom-0 right-0 bg-navy/85 px-2.5 py-1 text-[12px] font-bold tracking-[0.08em] text-white">
          {index + 1} / {photos.length}
        </span>
      </div>
      <figcaption className="mt-2 flex items-start justify-between gap-4 text-[13px] text-muted">
        <span className="border-l-2 border-navy pl-2.5">
          {current?.caption || " "}
          {current?.credit && <span> ({current.credit})</span>}
        </span>
        <span className="flex shrink-0 gap-1.5 pt-1.5" aria-hidden="true">
          {photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
              tabIndex={-1}
              onClick={() => go(i)}
              className={`h-2 w-2 ${i === index ? "bg-navy" : "bg-navy/25"}`}
            />
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

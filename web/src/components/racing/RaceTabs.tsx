"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

// One race at a time on a meeting page. Every race is still in the HTML
// (search engines and no-JS readers see the whole meeting); the tabs only hide
// the others. #r3 in the address opens race 3, so links into a race keep working.
export type RaceTab = { n: number; sub: string; tone: "next" | "done" | "open" };

const STEP = "h-11 rounded-[10px] border border-line bg-white px-5 text-[15px] font-semibold text-navy hover:border-navy";

export default function RaceTabs({ tabs, initial, children }: { tabs: RaceTab[]; initial: number; children: ReactNode[] }) {
  const [cur, setCur] = useState(initial);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => {
      const n = Number(/^#r(\d+)$/.exec(location.hash)?.[1]);
      if (tabs.some((t) => t.n === n)) setCur(n);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [tabs]);

  const go = (n: number) => {
    setCur(n);
    history.replaceState(null, "", `#r${n}`);
    // Back to the top of the race, tabs just under the 64px site header.
    const y = top.current ? top.current.getBoundingClientRect().top + window.scrollY - 64 : 0;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: "instant" });
  };
  const i = tabs.findIndex((t) => t.n === cur);
  const prev = tabs[i - 1], next = tabs[i + 1];

  return (
    <>
      <div ref={top} />
      <nav aria-label="Races" className="sticky top-16 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div role="tablist" className="wrap flex gap-1.5 overflow-x-auto py-2 [scrollbar-width:none]">
          {tabs.map((t) => {
            const on = t.n === cur;
            return (
              <a key={t.n} href={`#r${t.n}`} role="tab" aria-selected={on}
                onClick={(ev) => { ev.preventDefault(); go(t.n); }}
                className={`flex min-w-[68px] shrink-0 flex-col items-center rounded-[10px] px-2 py-1.5 ${on ? "bg-navy text-white" : "text-navy hover:bg-[#EEF1F6]"}`}>
                <span className="text-[16px] font-bold">R{t.n}</span>
                <span className={`text-[13px] tabular-nums ${on ? "text-white/85" : t.tone === "next" ? "font-semibold text-[#8A651A]" : t.tone === "done" ? "text-[#1E7B45]" : "text-[#5B6B85]"}`}>{t.sub}</span>
              </a>
            );
          })}
        </div>
      </nav>
      <main className="wrap flex flex-col gap-4 py-6">
        {children.map((c, k) => (
          <div key={tabs[k]?.n ?? k} role="tabpanel" hidden={tabs[k]?.n !== cur}>{c}</div>
        ))}
        <div className="flex justify-between gap-3">
          {prev ? <button type="button" onClick={() => go(prev.n)} className={STEP}>← Race {prev.n}</button> : <span />}
          {next ? <button type="button" onClick={() => go(next.n)} className={STEP}>Race {next.n} →</button> : <span />}
        </div>
      </main>
    </>
  );
}

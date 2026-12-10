"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/racing/icons";

// One race at a time on a meeting page. Every race is still in the HTML
// (search engines and no-JS readers see the whole meeting); the tabs only hide
// the others. #r3 in the address opens race 3, so links into a race keep working.
export type RaceTab = { n: number; sub: string; tone: "next" | "done" | "open" };

const TONE = {
  next: "bg-[#D9A53A] text-[#1d1500]",
  done: "bg-[#E7F3EC] text-[#155C34]",
  open: "bg-[#EEF1F6] text-navy",
};

export default function RaceTabs({ tabs, initial, children }: { tabs: RaceTab[]; initial: number; children: ReactNode[] }) {
  const [cur, setCur] = useState(initial);
  const top = useRef<HTMLElement>(null);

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
    const y = top.current ? top.current.getBoundingClientRect().top + window.scrollY : 0;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: "smooth" });
  };
  const i = tabs.findIndex((t) => t.n === cur);
  const prev = tabs[i - 1], next = tabs[i + 1];

  return (
    <>
      <nav ref={top} aria-label="Races" className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div role="tablist" className="wrap flex gap-1.5 overflow-x-auto py-2 [scrollbar-width:none]">
          {tabs.map((t) => {
            const on = t.n === cur;
            return (
              <a key={t.n} href={`#r${t.n}`} role="tab" aria-selected={on}
                onClick={(ev) => { ev.preventDefault(); go(t.n); }}
                className={`flex min-w-[66px] shrink-0 flex-col items-center rounded-[10px] px-2 py-1.5 ${TONE[t.tone]} ${on ? "ring-2 ring-navy" : "hover:ring-2 hover:ring-navy/30"}`}>
                <span className="text-[15px] font-bold">R{t.n}</span>
                <span className="text-[12px] tabular-nums opacity-80">{t.sub}</span>
              </a>
            );
          })}
        </div>
      </nav>
      <main className="wrap flex flex-col gap-4 py-6">
        {children.map((c, k) => (
          <div key={tabs[k]?.n ?? k} role="tabpanel" hidden={tabs[k]?.n !== cur}>{c}</div>
        ))}
        <div className="grid grid-cols-2 gap-3">
          {prev ? (
            <button type="button" onClick={() => go(prev.n)} className="flex items-center gap-2 rounded-[12px] border border-line bg-white px-4 py-3 text-left hover:border-navy">
              <Icon name="arrow" size={16} className="rotate-180 text-navy" /><span><span className="block text-[12.5px] text-muted">Previous race</span><b className="text-[15px] text-ink">R{prev.n} · {prev.sub}</b></span>
            </button>
          ) : <span />}
          {next ? (
            <button type="button" onClick={() => go(next.n)} className="flex items-center justify-end gap-2 rounded-[12px] border border-line bg-white px-4 py-3 text-right hover:border-navy">
              <span><span className="block text-[12.5px] text-muted">Next race</span><b className="text-[15px] text-ink">R{next.n} · {next.sub}</b></span><Icon name="arrow" size={16} className="text-navy" />
            </button>
          ) : <span />}
        </div>
      </main>
    </>
  );
}

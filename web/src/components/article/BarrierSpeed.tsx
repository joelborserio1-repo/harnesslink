"use client";

import { useState } from "react";

// Barrier speed: each runner's predicted early speed from the gate (the gate is
// on the right, so bars run the way the horses do). Tap a runner to find it on
// the map. The ratings are the newsroom's own (each runner's Barrier speed).

type Cat = { label: string; w: number; cls: string; pts: number };
export const SPEEDS: Record<string, Cat> = {
  "very fast": { label: "Very fast", w: 92, cls: "vf", pts: 2 },
  "fast / very fast": { label: "Fast / very fast", w: 82, cls: "f-vf", pts: 1.5 },
  fast: { label: "Fast", w: 75, cls: "f", pts: 1 },
  "moderate / fast": { label: "Moderate / fast", w: 63, cls: "mod-f", pts: 0.5 },
  moderate: { label: "Moderate", w: 55, cls: "mod", pts: 0 },
  "moderate / restrained": { label: "Moderate / restrained", w: 45, cls: "mod-res", pts: 0 },
  "restrained / moderate": { label: "Restrained / moderate", w: 40, cls: "res-mod", pts: 0 },
  restrained: { label: "Restrained", w: 30, cls: "res", pts: 0 },
};
const ZONES: [string, number][] = [["Restrained", 22.5], ["Moderate", 55], ["Fast", 75], ["Very fast", 92.5]];
const LEGEND = ["very fast", "fast", "moderate", "restrained"];

export type SpeedRunner = { no: number; horse: string; gate: string; speed: string };

export default function BarrierSpeed({ kicker, runners }: { kicker: string; runners: SpeedRunner[] }) {
  const [fastest, setFastest] = useState(false);
  const gate = (r: SpeedRunner) => parseInt(r.gate, 10) || r.no;
  const rows = runners.filter((r) => SPEEDS[r.speed]).sort((a, b) => (fastest ? SPEEDS[b.speed].w - SPEEDS[a.speed].w : 0) || gate(a) - gate(b));
  const score = rows.reduce((n, r) => n + SPEEDS[r.speed].pts, 0);
  const pace = score >= 6 ? "Hot" : score >= 3 ? "Genuine" : "Moderate";

  function find(no: number) {
    const el = document.querySelector<HTMLElement>(`[data-map-runner="${no}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.classList.remove("spot");
    void el.offsetWidth;
    el.classList.add("spot");
  }

  return (
    <section className="speed" id="barrier-speed" aria-label="Barrier speed">
      <header className="band">
        <h3>
          <small>{kicker}</small>Barrier speed
        </h3>
        <span className="pace">
          <span>Pace</span>
          <b>{pace}</b>
        </span>
      </header>
      <div className="body">
        <div className="bs-head">
          <p>Predicted early speed for each runner from the gate. Longer bars mean more early speed. Two-tone bars sit between two ratings, leaning towards the first one named. Tap a runner to find it on the race map.</p>
          <div className="tools">
            <button type="button" className="tool" aria-pressed={!fastest} onClick={() => setFastest(false)}>
              Barrier order
            </button>
            <button type="button" className="tool" aria-pressed={fastest} onClick={() => setFastest(true)}>
              Fastest first
            </button>
          </div>
        </div>
        <div className="bs-rows">
          {rows.map((r) => {
            const c = SPEEDS[r.speed];
            return (
              <button type="button" className="bs-row" key={r.no} onClick={() => find(r.no)} aria-label={`Gate ${r.gate}, ${r.no} ${r.horse}: ${c.label}. Show on the map.`}>
                <span className="bs-plot">
                  {[45, 65, 85].map((x) => (
                    <span key={x} className="bs-grid" style={{ right: `${x}%` }} />
                  ))}
                  <span className={`bs-bar ${c.cls}`} style={{ width: `${c.w}%` }} />
                  <span className="bs-tag" style={c.w >= 52 ? { left: `calc(${100 - c.w}% + .3rem)` } : { right: `calc(${c.w}% + .4rem)` }}>
                    <span className="sc" aria-hidden="true">
                      <span>{r.no}</span>
                    </span>
                    <span className="name">{r.horse}</span>
                    <span className="cat">{c.label}</span>
                  </span>
                </span>
                <span className="bs-gate">
                  <b>{r.gate}</b>bar.
                </span>
              </button>
            );
          })}
        </div>
        <div className="bs-axis" aria-hidden="true">
          <div className="zones">
            {ZONES.map(([t, x]) => (
              <span key={t} style={{ right: `${x}%` }}>
                {t}
              </span>
            ))}
          </div>
          <span className="end">Gate</span>
        </div>
        <ul className="legend">
          {LEGEND.map((k) => (
            <li key={k}>
              <i className={`bs-bar ${SPEEDS[k].cls}`} />
              {SPEEDS[k].label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

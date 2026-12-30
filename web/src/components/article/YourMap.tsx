"use client";

import { useEffect, useRef, useState } from "react";
import { posName } from "@/lib/race-map-art";

// The race map readers can change: drag a horse to a new spot, or tap a horse
// and then tap where it should go; dropping on another horse swaps them. The
// leader is on the left. Their map is kept in their own browser only. The
// horses are drawn on the server (RaceMap.tsx) and passed in as markup.

type Lane = "rail" | "out1" | "out2";
export type MovableRunner = { no: number; horse: string; art: string; start: { lane: "rail" | "outside"; pos: number } };

const LANES: Lane[] = ["rail", "out1", "out2"];
const LABEL: Record<Lane, string> = { rail: "Rail line", out1: "Outside line", out2: "Three wide" };
const HEADS = ["Lead", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];
const where = (lane: Lane, col: number) => (lane === "out2" ? (col === 1 ? "Three wide, at the front" : "Three wide") : posName(lane === "rail" ? "rail" : "outside", col));
type Spots = Record<string, number>; // "rail-1" → saddlecloth

export default function YourMap({ id, runners, cols, band, boards }: { id: string; runners: MovableRunner[]; cols: number; band: string; boards: string }) {
  const start: Spots = {};
  for (const r of runners) start[`${r.start.lane === "rail" ? "rail" : "out1"}-${r.start.pos}`] = r.no;
  const field = Object.values(start).sort().join(",");
  const key = `hl-race-map-${id}`;
  const [map, setMap] = useState<Spots>(start);
  const [wide, setWide] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ no: number; x: number; y: number; w: number } | null>(null);
  const [said, setSaid] = useState("");
  const drag = useRef<{ no: number; x: number; y: number; w: number; moving: boolean } | null>(null);
  const byNo = new Map(runners.map((r) => [r.no, r]));

  // The reader's own map, if it still fits today's field (a scratching starts it again).
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key) || "null") as Spots | null;
      const ok = s && Object.values(s).sort().join(",") === field && Object.keys(s).every((k) => /^(rail|out1|out2)-\d+$/.test(k) && Number(k.split("-")[1]) <= cols);
      if (!ok) return;
      setMap(s);
      if (Object.keys(s).some((k) => k.startsWith("out2"))) setWide(true);
    } catch {}
  }, [key, field, cols]);

  const keyOf = (no: number, m = map) => Object.keys(m).find((k) => m[k] === no);
  function moveTo(no: number, target: string) {
    const from = keyOf(no);
    if (!from || from === target) return;
    const next = { ...map };
    const other = next[target];
    delete next[from];
    if (other) next[from] = other;
    next[target] = no;
    const [lane, col] = target.split("-");
    setMap(next);
    if (lane === "out2") setWide(true);
    setSaid(`${byNo.get(no)?.horse}: ${where(lane as Lane, Number(col))}`);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  function tap(no: number) {
    if (picked === null) setPicked(no);
    else {
      if (picked !== no) moveTo(picked, keyOf(no)!);
      setPicked(null);
    }
  }
  const slotAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-map-id="${id}"] [data-slot]`)?.dataset.slot || null;

  function keys(e: React.KeyboardEvent, no: number) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return tap(no);
    }
    if (e.key === "Escape") return setPicked(null);
    const [lane, c] = keyOf(no)!.split("-");
    let col = Number(c);
    let li = LANES.indexOf(lane as Lane);
    if (e.key === "ArrowLeft") col = Math.max(1, col - 1);
    else if (e.key === "ArrowRight") col = Math.min(cols, col + 1);
    else if (e.key === "ArrowUp") li = Math.max(0, li - 1);
    else if (e.key === "ArrowDown") li = Math.min(wide ? 2 : 1, li + 1);
    else return;
    e.preventDefault();
    moveTo(no, `${LANES[li]}-${col}`);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-map-id="${id}"] [data-map-runner="${no}"]`)?.focus());
  }

  const order = Object.entries(map)
    .map(([k, no]) => ({ lane: k.split("-")[0] as Lane, col: Number(k.split("-")[1]), no }))
    .sort((a, b) => a.col - b.col || LANES.indexOf(a.lane) - LANES.indexOf(b.lane));
  const wideUsed = order.some((o) => o.lane === "out2");
  const moved = Object.keys(start).some((k) => map[k] !== start[k]);

  return (
    <div className={`rmap is-yours${picked !== null || ghost ? " picking" : ""}`} data-map-id={id}>
      <div dangerouslySetInnerHTML={{ __html: band }} />
      <div className="bar">
        <p>Drag a runner to a new spot, or tap a runner and then tap where it should go. Dropping onto another runner swaps them.</p>
        <div className="tools">
          <button type="button" className="tool" aria-pressed={wide} disabled={wide && wideUsed} onClick={() => setWide(!wide)}>
            {wide ? "Hide three-wide line" : "Show three-wide line"}
          </button>
          <button
            type="button"
            className="tool"
            disabled={!moved}
            onClick={() => {
              setMap(start);
              setPicked(null);
              setWide(false);
              setSaid("Map reset");
              try {
                localStorage.removeItem(key);
              } catch {}
            }}
          >
            Reset map
          </button>
        </div>
      </div>
      <div className="track-wrap">
        <div className="track" style={{ "--cols": cols } as React.CSSProperties}>
          <div className="infield" aria-hidden="true" dangerouslySetInnerHTML={{ __html: boards }} />
          <div className="rail" aria-hidden="true" />
          <div className="finish" aria-hidden="true" />
          <div className="cols-head">
            {HEADS.slice(0, cols).map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
          {LANES.filter((l) => l !== "out2" || wide).map((lane) => (
            <div className="lane" key={lane}>
              <span className="lane-label">{LABEL[lane]}</span>
              {Array.from({ length: cols }, (_, i) => {
                const slot = `${lane}-${i + 1}`;
                const r = byNo.get(map[slot]);
                return (
                  <div
                    key={slot}
                    data-slot={slot}
                    className={`slot${r ? " filled" : ""}${over === slot ? " drop" : ""}`}
                    onClick={(e) => {
                      if (picked === null || (e.target as HTMLElement).closest("[data-map-runner]")) return;
                      moveTo(picked, slot);
                      setPicked(null);
                    }}
                  >
                    <span className="pos">{where(lane, i + 1)}</span>
                    {r && (
                      <div
                        role="button"
                        tabIndex={0}
                        data-map-runner={r.no}
                        aria-pressed={picked === r.no}
                        aria-label={`${r.no} ${r.horse}, ${where(lane, i + 1)}`}
                        className={`horse runner${picked === r.no ? " selected" : ""}${ghost?.no === r.no ? " dragging" : ""}`}
                        dangerouslySetInnerHTML={{ __html: r.art }}
                        onKeyDown={(e) => keys(e, r.no)}
                        onPointerDown={(e) => {
                          if (e.button) return;
                          drag.current = { no: r.no, x: e.clientX, y: e.clientY, w: e.currentTarget.offsetWidth, moving: false };
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                          const d = drag.current;
                          if (!d) return;
                          if (!d.moving && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
                          d.moving = true;
                          setGhost({ no: d.no, x: e.clientX, y: e.clientY, w: d.w });
                          setOver(slotAt(e.clientX, e.clientY));
                        }}
                        onPointerUp={(e) => {
                          const d = drag.current;
                          drag.current = null;
                          setGhost(null);
                          setOver(null);
                          if (!d) return;
                          if (!d.moving) return tap(d.no);
                          const to = slotAt(e.clientX, e.clientY);
                          setPicked(null);
                          if (to) moveTo(d.no, to);
                        }}
                        onPointerCancel={() => {
                          drag.current = null;
                          setGhost(null);
                          setOver(null);
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="order">
        <h3>Map order</h3>
        <ol>
          {order.map((o, i) => (
            <li key={o.no}>
              <span className="rank">{i + 1}</span>
              <span className="sc" aria-hidden="true">
                <span>{o.no}</span>
              </span>
              <span className="who">
                <b>{byNo.get(o.no)?.horse}</b>
                <span>{where(o.lane, o.col)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
      {ghost && <div className="ghost" style={{ left: ghost.x, top: ghost.y, width: ghost.w }} dangerouslySetInnerHTML={{ __html: byNo.get(ghost.no)?.art || "" }} />}
    </div>
  );
}

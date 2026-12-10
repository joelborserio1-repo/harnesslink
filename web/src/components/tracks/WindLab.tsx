"use client";

import { useState } from "react";
import { compassPoint, straightWind } from "@/lib/wind";

// Try the wind on a track: turn the wind and the home straight, and see how the
// runners meet it in the straight. Starts with a headwind example at 30 km/h
// (wind blowing straight up the home straight); "Today's wind" loads the live
// reading. Where the newsroom hasn't set the straight's direction yet, an
// assumed one is used and said so.
export default function WindLab({ name, direction, bearing, circumference, straight, liveFrom, liveSpeed }: {
  name: string;
  direction?: string | null;
  bearing?: number | null;
  circumference?: number | null;
  straight?: number | null;
  liveFrom?: number | null;
  liveSpeed?: number | null;
}) {
  const assumed = bearing == null;
  const [b, setB] = useState(bearing ?? 90);
  const [from, setFrom] = useState(bearing ?? 90); // wind from where they're heading: a headwind
  const [speed, setSpeed] = useState(30);
  const w = straightWind(from, speed, b, direction);
  const cw = direction === "clockwise";

  // The oval to scale, home straight along the bottom, then turned so the straight runs on bearing b.
  const C = circumference || 1000;
  const S = Math.min(straight || C * 0.22, C * 0.45);
  const R = (C - 2 * S) / (2 * Math.PI);
  const k = 150 / (S + 2 * R);
  const turn = b - (cw ? 270 : 90);
  const tone = w?.kind === "Headwind" ? "#C0262D" : w?.kind === "Tailwind" ? "#1E7B45" : "#00205E";

  return (
    <section className="sheet px-5 py-5" aria-labelledby="wl-h">
      <h2 id="wl-h" className="font-display text-[20px] font-bold uppercase text-navy">Wind on the track</h2>
      <p className="mt-1 text-[13px] text-muted">Turn the wind and see how the field meets it in the home straight at {name}.</p>

      <div className="mt-3 flex justify-center">
        <svg viewBox="-100 -100 200 200" width="220" height="220" role="img" aria-label={w?.text ?? "Wind"}>
          <circle r="96" fill="#F4F6FA" stroke="#DCE2EC" />
          {["N", "E", "S", "W"].map((c, i) => (
            <text key={c} x={86 * Math.sin((i * Math.PI) / 2)} y={4 - 86 * Math.cos((i * Math.PI) / 2)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#5B6B85">{c}</text>
          ))}
          <g transform={`rotate(${turn})`}>
            <rect x={(-(S + 2 * R) * k) / 2} y={-R * k} width={(S + 2 * R) * k} height={2 * R * k} rx={R * k} fill="#E8EDF5" stroke="#00205E" strokeWidth="2" />
            <rect x={(-(S + 2 * R) * k) / 2 + 9} y={-R * k + 9} width={(S + 2 * R) * k - 18} height={2 * R * k - 18} rx={Math.max(R * k - 9, 0)} fill="#fff" stroke="#00205E" strokeWidth="1.4" />
            {/* Home straight and the way they run down it. */}
            <path d={`M${cw ? 22 : -22} ${R * k - 4.5} H${cw ? -22 : 22}`} stroke="#D9A53A" strokeWidth="3" strokeLinecap="round" />
            <path d={`M${cw ? -22 : 22} ${R * k - 4.5} l${cw ? 7 : -7} -4 v8z`} fill="#D9A53A" />
          </g>
          <g transform={`rotate(${(from + 180) % 360})`} opacity={speed < 5 ? 0.3 : 1}>
            <path d="M0 62 V-40" stroke={tone} strokeWidth="4" strokeLinecap="round" />
            <path d="M0 -54 l10 16 h-20z" fill={tone} />
          </g>
        </svg>
      </div>

      {w && <p className="text-center text-[16px] font-bold" style={{ color: tone }}>{w.text}</p>}
      <p className="mt-0.5 text-center text-[13px] text-muted">Wind {Math.round(speed)} km/h from the {compassPoint(from)}</p>

      <div className="mt-4 flex flex-col gap-3 text-[13.5px]">
        <label className="flex flex-col gap-1">
          <span className="flex justify-between"><b className="text-ink">Wind from</b><span className="tabular-nums text-muted">{compassPoint(from)} {Math.round(from)}&deg;</span></span>
          <input type="range" min={0} max={359} value={from} onChange={(e) => setFrom(Number(e.target.value))} className="accent-[#00205E]" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="flex justify-between"><b className="text-ink">Wind speed</b><span className="tabular-nums text-muted">{Math.round(speed)} km/h</span></span>
          <input type="range" min={0} max={60} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="accent-[#00205E]" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="flex justify-between"><b className="text-ink">Home straight runs</b><span className="tabular-nums text-muted">{compassPoint(b)} {Math.round(b)}&deg;{assumed ? " (assumed)" : ""}</span></span>
          <input type="range" min={0} max={359} value={b} onChange={(e) => setB(Number(e.target.value))} className="accent-[#D9A53A]" />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-[13px] font-bold">
        <button type="button" onClick={() => { setFrom(b); setSpeed(30); }} className="rounded-[9px] bg-[#FBE9EA] px-3 py-1.5 text-[#C0262D]">Headwind example</button>
        <button type="button" onClick={() => { setFrom((b + 180) % 360); setSpeed(30); }} className="rounded-[9px] bg-[#E7F3EC] px-3 py-1.5 text-[#1E7B45]">Tailwind example</button>
        {liveFrom != null && liveSpeed != null && (
          <button type="button" onClick={() => { setFrom(Math.round(liveFrom)); setSpeed(Math.round(liveSpeed)); }} className="rounded-[9px] bg-[#EEF1F6] px-3 py-1.5 text-navy">Today&rsquo;s wind</button>
        )}
      </div>
      {assumed && <p className="mt-3 text-[12px] text-muted">The home straight&rsquo;s real direction isn&rsquo;t set for this track yet, so it&rsquo;s assumed to run east. Set it on the Track in the CMS (Straight bearing).</p>}
    </section>
  );
}

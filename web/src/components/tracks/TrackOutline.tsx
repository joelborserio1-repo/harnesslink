import type { TrackPage } from "@/lib/api";

// A small outline of a track's shape, so each track looks like itself: taken
// from the newsroom's drawn map when there is one (e.g. Redcliffe's D shape),
// otherwise drawn to scale from the circumference and home straight. The
// home straight is along the bottom, as on the track pages.
type Shape = { kind: "path"; rings: string[]; box: [number, number, number, number] } | { kind: "oval"; S: number; R: number };

function shape(t: Pick<TrackPage, "mapSvg" | "circumference" | "straight">): Shape | null {
  if (t.mapSvg) {
    // The drawing's first paths are the track's rings (outside, running line, inside).
    const rings = [...t.mapSvg.matchAll(/<path\b[^>]*\sd="(M[^"]{200,})"/g)].map((m) => m[1]).slice(0, 3);
    if (rings.length) {
      const nums = (rings[0].match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if ([x0, x1, y0, y1].every(Number.isFinite)) return { kind: "path", rings: rings.length > 2 ? [rings[0], rings[2]] : [rings[0]], box: [x0, y0, x1 - x0, y1 - y0] };
    }
  }
  const C = Number(t.circumference);
  if (!C) return null;
  const S = Math.min(Number(t.straight) || C * 0.22, C * 0.45);
  return { kind: "oval", S, R: (C - 2 * S) / (2 * Math.PI) };
}

export default function TrackOutline({ track, width = 72, className = "" }: { track: Pick<TrackPage, "mapSvg" | "circumference" | "straight" | "name">; width?: number; className?: string }) {
  const s = shape(track);
  if (!s) return null;
  const label = `${track.name} track outline`;
  if (s.kind === "path") {
    const [x, y, w, h] = s.box;
    const pad = Math.max(w, h) * 0.06;
    return (
      <svg viewBox={`${x - pad} ${y - pad} ${w + 2 * pad} ${h + 2 * pad}`} width={width} height={Math.round((width * (h + 2 * pad)) / (w + 2 * pad))} role="img" aria-label={label} className={`shrink-0 ${className}`}>
        <path d={s.rings[0]} fill="#E8EDF5" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {s.rings[1] && <path d={s.rings[1]} fill="#fff" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
    );
  }
  // Stadium oval to scale: straights S long, bends of radius R; a band for the track itself.
  const { S, R } = s;
  const band = Math.max(R * 0.32, 12);
  const W = S + 2 * R, H = 2 * R, pad = band * 0.6;
  return (
    <svg viewBox={`${-W / 2 - pad} ${-R - pad} ${W + 2 * pad} ${H + 2 * pad}`} width={width} height={Math.round((width * (H + 2 * pad)) / (W + 2 * pad))} role="img" aria-label={label} className={`shrink-0 ${className}`}>
      <rect x={-W / 2} y={-R} width={W} height={H} rx={R} fill="#E8EDF5" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <rect x={-W / 2 + band} y={-R + band} width={W - 2 * band} height={H - 2 * band} rx={R - band} fill="#fff" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path d={`M${S * 0.3} ${R - band} V${R}`} stroke="#D9A53A" strokeWidth="3" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

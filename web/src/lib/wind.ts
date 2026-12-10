// The wind as the runners meet it in the home straight. `bearing` is the
// compass direction they run down the straight (Track: straightBearing);
// `windFrom` is where the wind blows from, as weather reports give it.
export type StraightWind = { kind: "Calm" | "Headwind" | "Tailwind" | "Crosswind"; text: string; along: number; across: number };

export function straightWind(windFrom: number | null, speed: number | null, bearing: number | null | undefined, direction?: string | null): StraightWind | null {
  if (windFrom == null || speed == null || bearing == null) return null;
  const towards = (windFrom + 180) % 360;
  const along = Math.cos(((towards - bearing) * Math.PI) / 180) * speed; // + tailwind, − headwind
  const across = Math.sin(((towards - bearing) * Math.PI) / 180) * speed;
  if (speed < 5) return { kind: "Calm", text: "Little wind in the straight", along, across };
  if (Math.abs(along) >= Math.abs(across)) {
    return along < 0
      ? { kind: "Headwind", text: `Headwind in the straight, about ${Math.round(-along)} km/h`, along, across }
      : { kind: "Tailwind", text: `Tailwind in the straight, about ${Math.round(along)} km/h`, along, across };
  }
  // Wind blowing to the runners' right comes from their left: the inside on an anticlockwise track.
  const inside = direction === "clockwise" ? across < 0 : across > 0;
  return { kind: "Crosswind", text: `Crosswind in the straight from the ${inside ? "inside" : "outside"}`, along, across };
}

export function compassPoint(deg: number): string {
  return ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round(deg / 22.5) % 16];
}

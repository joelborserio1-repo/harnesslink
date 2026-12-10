import { Icon, SkyIcon, WindRose } from "@/components/analysis/RaceWeather";
import { compass, sky, type TrackWeather } from "@/lib/trackWeather";

const round = (v: number | null) => (v == null ? "–" : Math.round(v));

function dayName(date: string, i: number) {
  if (i === 0) return "Today";
  if (i === 1) return "Tomorrow";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", timeZone: "UTC" });
}

const WindIcon = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
    <path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8" fill="none" stroke="#1f5fd1" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

// Conditions at the track now (sky, temperature, wind with its direction,
// rain chance, humidity), then the next four days. Icons as on the form guide.
// The wind as the runners meet it in the home straight. `bearing` is the
// compass direction they run down the straight (Track: straightBearing).
export function straightWind(windFrom: number | null, speed: number | null, bearing: number | null | undefined, direction?: string | null) {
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
  const fromLeft = across > 0;
  const inside = direction === "clockwise" ? !fromLeft : fromLeft;
  return { kind: "Crosswind", text: `Crosswind in the straight from the ${inside ? "inside" : "outside"}`, along, across };
}

/** The home straight as an arrow on a compass, with the wind blowing across it. */
function Orientation({ bearing, windFrom }: { bearing: number; windFrom: number | null }) {
  return (
    <svg viewBox="0 0 100 100" width="92" height="92" role="img" aria-label={`Home straight runs ${compass(bearing)}`}>
      <circle cx="50" cy="50" r="46" fill="#F4F6FA" stroke="#DCE2EC" />
      {["N", "E", "S", "W"].map((c, i) => (
        <text key={c} x={50 + 38 * Math.sin((i * Math.PI) / 2)} y={54 - 38 * Math.cos((i * Math.PI) / 2)} textAnchor="middle" fontSize="10" fontWeight="700" fill="#5B6B85">{c}</text>
      ))}
      <g transform={`rotate(${bearing} 50 50)`}>
        <rect x="45" y="24" width="10" height="52" rx="5" fill="#00205E" />
        <path d="M50 14 l9 13 h-18z" fill="#00205E" />
      </g>
      {windFrom != null && (
        <g transform={`rotate(${(windFrom + 180) % 360} 50 50)`}>
          <path d="M50 70 V36" stroke="#D9A53A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 30 l6 9 h-12z" fill="#D9A53A" />
        </g>
      )}
    </svg>
  );
}

export default function TrackWeatherPanel({ weather, place, bearing, direction }: { weather: TrackWeather; place: string; bearing?: number | null; direction?: string | null }) {
  if (!weather) {
    return (
      <section className="sheet px-5 py-5" aria-labelledby="tw-h">
        <h2 id="tw-h" className="kicker">Weather</h2>
        <p className="mt-2 text-[14px] text-muted">The forecast for {place} isn&rsquo;t available right now.</p>
      </section>
    );
  }
  const n = weather.now;
  const today = weather.days[0];
  return (
    <section className="sheet px-5 py-5" aria-labelledby="tw-h">
      <h2 id="tw-h" className="kicker">Weather at {place}</h2>

      <div className="mt-3 flex items-center gap-3">
        <SkyIcon code={n.code} size={64} />
        <div>
          <p className="font-headline text-[44px] font-bold leading-none text-navy">{round(n.temp)}&deg;</p>
          <p className="mt-1 text-[14px] font-semibold text-ink">{sky(n.code)}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-3 border-y border-line py-3">
        <WindRose from={n.windFrom} speed={n.wind} />
        <div className="text-[14px]">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            {WindIcon} {round(n.wind)} km/h from the {compass(n.windFrom) || "–"}
          </p>
          <p className="mt-0.5 text-[13px] text-muted">Gusts to {round(n.gusts)} km/h</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 border-b border-line pb-3">
        {bearing != null ? <Orientation bearing={bearing} windFrom={n.windFrom} /> : null}
        <div className="text-[14px]">
          <p className="font-semibold text-ink">{direction === "clockwise" ? "Races clockwise" : "Races anticlockwise"}</p>
          {bearing != null ? (
            <>
              <p className="mt-0.5 text-[13px] text-muted">Home straight runs {compass(bearing)} ({bearing}&deg;)</p>
              {(() => {
                const w = straightWind(n.windFrom, n.wind, bearing, direction);
                return w ? <p className={`mt-1.5 font-semibold ${w.kind === "Headwind" ? "text-red" : w.kind === "Tailwind" ? "text-[#1E7B45]" : "text-navy"}`}>{w.text}</p> : null;
              })()}
            </>
          ) : (
            <p className="mt-0.5 text-[13px] text-muted">The home straight&rsquo;s direction isn&rsquo;t set yet, so we can&rsquo;t show the headwind.</p>
          )}
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-[12px] text-muted">
        <div>
          <dt className="flex justify-center">{Icon.thermo}</dt>
          <dd className="mt-0.5"><b className="block text-[15px] text-ink">{round(n.feels)}&deg;</b>feels like</dd>
        </div>
        <div>
          <dt className="flex justify-center">{Icon.drop}</dt>
          <dd className="mt-0.5"><b className="block text-[15px] text-ink">{today?.rainChance == null ? "–" : `${today.rainChance}%`}</b>rain today</dd>
        </div>
        <div>
          <dt className="flex justify-center">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M12 4c3 4 5 6.6 5 9.2A5 5 0 0 1 7 13.2C7 10.6 9 8 12 4z" fill="none" stroke="#1f5fd1" strokeWidth="1.6" /><path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5" stroke="#7ec3ef" strokeWidth="1.6" fill="none" /></svg>
          </dt>
          <dd className="mt-0.5"><b className="block text-[15px] text-ink">{round(n.humidity)}%</b>humidity</dd>
        </div>
      </dl>

      <ul className="mt-4 divide-y divide-line border-t border-line">
        {weather.days.map((d, i) => (
          <li key={d.date} className="grid grid-cols-[72px_32px_1fr_auto] items-center gap-2 py-2 text-[13px]">
            <span className="font-semibold text-ink">{dayName(d.date, i)}</span>
            <SkyIcon code={d.code} size={28} />
            <span className="text-muted">{d.rainChance == null ? "" : `${d.rainChance}% rain`}</span>
            <span className="tabular-nums text-ink">
              <b>{round(d.max)}&deg;</b> <span className="text-muted">{round(d.min)}&deg;</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-muted">Forecast from Open-Meteo, updated every 30 minutes.</p>
    </section>
  );
}

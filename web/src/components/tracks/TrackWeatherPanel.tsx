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
export default function TrackWeatherPanel({ weather, place }: { weather: TrackWeather; place: string }) {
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

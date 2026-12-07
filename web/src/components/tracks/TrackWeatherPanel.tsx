import { compass, sky, type TrackWeather } from "@/lib/trackWeather";

const round = (v: number | null) => (v == null ? "–" : Math.round(v));

function dayName(date: string, i: number) {
  if (i === 0) return "Today";
  if (i === 1) return "Tomorrow";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", timeZone: "UTC" });
}

// Conditions at the track now, then the next four days.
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
  return (
    <section className="sheet px-5 py-5" aria-labelledby="tw-h">
      <h2 id="tw-h" className="kicker">Weather at {place}</h2>
      <div className="mt-3 flex items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="font-headline text-[44px] font-bold leading-none text-navy">{round(n.temp)}&deg;</p>
          <p className="mt-1 text-[14px] font-semibold text-ink">{sky(n.code)}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-right text-[13px] text-muted">
          <dt>Feels like</dt>
          <dd className="font-semibold text-ink">{round(n.feels)}&deg;</dd>
          <dt>Wind</dt>
          <dd className="font-semibold text-ink">
            {round(n.wind)} km/h {compass(n.windFrom)}
          </dd>
          <dt>Gusts</dt>
          <dd className="font-semibold text-ink">{round(n.gusts)} km/h</dd>
          <dt>Humidity</dt>
          <dd className="font-semibold text-ink">{round(n.humidity)}%</dd>
        </dl>
      </div>
      <table className="mt-3 w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted">
            <th className="py-1 font-semibold">Day</th>
            <th className="py-1 font-semibold">Sky</th>
            <th className="py-1 text-right font-semibold">Max / min</th>
            <th className="py-1 text-right font-semibold">Rain</th>
          </tr>
        </thead>
        <tbody>
          {weather.days.map((d, i) => (
            <tr key={d.date} className="border-t border-line">
              <td className="py-1.5 font-semibold text-ink">{dayName(d.date, i)}</td>
              <td className="py-1.5 text-ink">{sky(d.code)}</td>
              <td className="py-1.5 text-right tabular-nums text-ink">
                {round(d.max)}&deg; / {round(d.min)}&deg;
              </td>
              <td className="py-1.5 text-right tabular-nums text-muted">{d.rainChance == null ? "–" : `${d.rainChance}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] text-muted">Forecast from Open-Meteo, updated every 30 minutes.</p>
    </section>
  );
}

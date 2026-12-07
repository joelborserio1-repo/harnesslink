// Weather at a track for its Tracks page: conditions now and the next four
// days, from Open-Meteo (free, no key; the form guide's race-night weather uses
// the same service). Cached for 30 minutes. Fail-soft: null when unavailable.

export type TrackDay = { date: string; code: number | null; max: number | null; min: number | null; rainChance: number | null; rain: number | null; wind: number | null };
export type TrackWeather = {
  now: { temp: number | null; feels: number | null; code: number | null; wind: number | null; gusts: number | null; windFrom: number | null; humidity: number | null };
  days: TrackDay[];
  timezone: string;
} | null;

export async function trackWeather(lat: number, lng: number): Promise<TrackWeather> {
  const q = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,relative_humidity_2m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max",
    timezone: "auto",
    forecast_days: "4",
    wind_speed_unit: "kmh",
  });
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const d = await res.json();
    const c = d.current || {};
    const n = (v: unknown) => (typeof v === "number" ? v : null);
    return {
      now: {
        temp: n(c.temperature_2m),
        feels: n(c.apparent_temperature),
        code: n(c.weather_code),
        wind: n(c.wind_speed_10m),
        gusts: n(c.wind_gusts_10m),
        windFrom: n(c.wind_direction_10m),
        humidity: n(c.relative_humidity_2m),
      },
      days: (d.daily?.time || []).map((date: string, i: number) => ({
        date,
        code: n(d.daily.weather_code?.[i]),
        max: n(d.daily.temperature_2m_max?.[i]),
        min: n(d.daily.temperature_2m_min?.[i]),
        rainChance: n(d.daily.precipitation_probability_max?.[i]),
        rain: n(d.daily.precipitation_sum?.[i]),
        wind: n(d.daily.wind_speed_10m_max?.[i]),
      })),
      timezone: d.timezone || "Australia/Sydney",
    };
  } catch {
    return null;
  }
}

// WMO weather codes in plain words.
export function sky(code: number | null): string {
  if (code == null) return "–";
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Cloudy";
  if (code <= 48) return "Fog";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  return "Thunderstorms";
}

export function compass(deg: number | null): string {
  if (deg == null) return "";
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
}

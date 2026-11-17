// Weather from Open-Meteo, falling back to MET Norway. Both are free with no API key.
// Open-Meteo sometimes doesn't answer requests from shared cloud servers (e.g. Vercel).
export type Weather = { summary: string; emoji: string; tempNow: number; tempMax: number; tempMin: number; rainChance: number };

const CODES: Record<number, [string, string]> = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"], 3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Rime fog", "🌫️"], 51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"],
  61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"], 71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"], 80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"], 82: ["Violent showers", "⛈️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Thunderstorm with hail", "⛈️"],
};

export function describeCode(code: number): [string, string] {
  return CODES[code] ?? ["Unknown", "🌡️"];
}

async function openMeteo(lat: number, lon: number, tz: string): Promise<Weather> {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), timezone: tz,
    current: "temperature_2m,weather_code",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
    forecast_days: "1",
  }).toString();
  const r = await fetch(u, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
  const j = await r.json();
  const [summary, emoji] = describeCode(j.daily.weather_code[0]);
  return {
    summary, emoji,
    tempNow: Math.round(j.current.temperature_2m),
    tempMax: Math.round(j.daily.temperature_2m_max[0]),
    tempMin: Math.round(j.daily.temperature_2m_min[0]),
    rainChance: j.daily.precipitation_probability_max[0] ?? 0,
  };
}

/** MET Norway symbol codes (e.g. "lightrainshowers_day") → label + emoji. */
export function describeMetSymbol(code: string): [string, string] {
  const c = code.replace(/_(day|night|polartwilight)$/, "");
  if (c.includes("thunder")) return ["Thunderstorm", "⛈️"];
  if (c.includes("snow")) return [c.startsWith("heavy") ? "Heavy snow" : c.startsWith("light") ? "Light snow" : "Snow", "🌨️"];
  if (c.includes("sleet")) return ["Sleet", "🌨️"];
  if (c.includes("rain")) {
    const label = c.startsWith("heavy") ? "Heavy rain" : c.startsWith("light") ? "Light rain" : "Rain";
    return [c.includes("showers") ? `${label} showers` : label, c.startsWith("light") ? "🌦️" : "🌧️"];
  }
  return ({ clearsky: ["Clear sky", "☀️"], fair: ["Mainly clear", "🌤️"], partlycloudy: ["Partly cloudy", "⛅"], cloudy: ["Overcast", "☁️"], fog: ["Fog", "🌫️"] } as Record<string, [string, string]>)[c] ?? ["Unknown", "🌡️"];
}

type MetEntry = {
  time: string;
  data: {
    instant: { details: { air_temperature: number } };
    next_1_hours?: { summary: { symbol_code: string }; details: { precipitation_amount?: number } };
    next_6_hours?: { summary: { symbol_code: string }; details: { precipitation_amount?: number } };
  };
};

/** Turns MET Norway's hourly forecast into today's summary (exported for tests). */
export function summariseMet(series: MetEntry[], tz: string, now = new Date()): Weather {
  const day = (iso: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));
  const today = day(now);
  const upcoming = series.filter((e) => new Date(e.time).getTime() >= now.getTime() - 3_600_000);
  if (!upcoming.length) throw new Error("MET Norway returned no forecast");
  const todays = upcoming.filter((e) => day(e.time) === today);
  const temps = (todays.length ? todays : upcoming.slice(0, 12)).map((e) => e.data.instant.details.air_temperature);
  const next12 = upcoming.slice(0, 12).filter((e) => e.data.next_1_hours);
  const wet = next12.filter((e) => (e.data.next_1_hours!.details.precipitation_amount ?? 0) >= 0.1).length;
  const first = upcoming[0];
  const symbol = first.data.next_1_hours?.summary.symbol_code ?? first.data.next_6_hours?.summary.symbol_code ?? "cloudy";
  const [summary, emoji] = describeMetSymbol(symbol);
  return {
    summary, emoji,
    tempNow: Math.round(first.data.instant.details.air_temperature),
    tempMax: Math.round(Math.max(...temps)),
    tempMin: Math.round(Math.min(...temps)),
    // MET's free feed has no rain probability; use the share of the next 12 hours with rain.
    rainChance: next12.length ? Math.round((wet / next12.length) * 100) : 0,
  };
}

async function metNorway(lat: number, lon: number, tz: string): Promise<Weather> {
  const u = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  // MET Norway requires an identifying User-Agent.
  const r = await fetch(u, { headers: { "User-Agent": "anvinia-dashboard/1.0" }, next: { revalidate: 1800 }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`MET Norway ${r.status}`);
  const j = await r.json();
  return summariseMet(j.properties.timeseries, tz);
}

const memo = new Map<string, { at: number; value: Weather }>();

export async function getWeather(lat: number, lon: number, tz: string): Promise<Weather> {
  const key = `${lat},${lon},${tz}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.value;
  let value: Weather;
  try {
    value = await openMeteo(lat, lon, tz);
  } catch (first) {
    try { value = await metNorway(lat, lon, tz); }
    catch (second) { throw new Error(`${(first as Error).message}; fallback: ${(second as Error).message}`); }
  }
  memo.set(key, { at: Date.now(), value });
  return value;
}

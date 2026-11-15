// Open-Meteo: free, no API key.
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

export async function getWeather(lat: number, lon: number, tz: string): Promise<Weather> {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), timezone: tz,
    current: "temperature_2m,weather_code",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
    forecast_days: "1",
  }).toString();
  const r = await fetch(u, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(6000) });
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

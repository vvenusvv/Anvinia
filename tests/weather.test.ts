import { describe, expect, it } from "vitest";
import { describeMetSymbol, summariseMet } from "@/lib/integrations/weather";

const hour = (time: string, t: number, symbol = "cloudy", rain = 0) => ({
  time,
  data: { instant: { details: { air_temperature: t } }, next_1_hours: { summary: { symbol_code: symbol }, details: { precipitation_amount: rain } } },
});

describe("MET Norway fallback", () => {
  it("maps symbol codes", () => {
    expect(describeMetSymbol("clearsky_day")).toEqual(["Clear sky", "☀️"]);
    expect(describeMetSymbol("lightrainshowers_night")).toEqual(["Light rain showers", "🌦️"]);
    expect(describeMetSymbol("heavyrainandthunder")[0]).toBe("Thunderstorm");
  });
  it("summarises today in the local timezone", () => {
    // Hong Kong is UTC+8: 2026-11-15 local runs 2026-11-14T16:00Z .. 2026-11-15T16:00Z
    const series = [
      hour("2026-11-15T02:00:00Z", 21.4, "partlycloudy_day"),
      hour("2026-11-15T05:00:00Z", 25.6, "lightrain", 0.4),
      hour("2026-11-15T10:00:00Z", 19.2, "cloudy", 0.2),
      hour("2026-11-15T17:00:00Z", 15.0), // tomorrow locally: excluded from min/max
    ];
    const w = summariseMet(series, "Asia/Hong_Kong", new Date("2026-11-15T02:10:00Z"));
    expect(w).toMatchObject({ summary: "Partly cloudy", tempNow: 21, tempMax: 26, tempMin: 19, rainChance: 50 });
  });
});

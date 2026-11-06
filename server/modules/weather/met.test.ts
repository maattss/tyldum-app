import { describe, expect, test } from "vite-plus/test";
import { metWeather, parseForecast } from "./met.js";

/** A forecast hour as MET's compact format writes it. */
function hour(time: string, temperature: number, symbol: string, precipitation = 0, wind = 4.2) {
  return {
    time,
    data: {
      instant: { details: { air_temperature: temperature, wind_speed: wind } },
      next_1_hours: {
        summary: { symbol_code: symbol },
        details: { precipitation_amount: precipitation },
      },
    },
  };
}

const body = {
  properties: {
    timeseries: [
      hour("2026-11-06T08:00:00Z", 5.1, "cloudy"),
      hour("2026-11-06T09:00:00Z", 6.4, "lightrain", 0.4),
      hour("2026-11-06T10:00:00Z", 7.6, "rain", 1.2),
      hour("2026-11-06T11:00:00Z", 8.2, "rain", 2),
      // The next day in Norway (00:00 Oslo time is 23:00 UTC in November).
      hour("2026-11-06T23:00:00Z", 2.9, "clearsky_night"),
      // Further out MET only gives six-hour steps; those have no next hour and are skipped.
      {
        time: "2026-11-08T00:00:00Z",
        data: { instant: { details: { air_temperature: 1 } } },
      },
    ],
  },
};

describe("the forecast", () => {
  test("starts at the current hour and sums the rest of today", () => {
    const forecast = parseForecast(body, "Bergen", new Date("2026-11-06T09:20:00Z"))!;

    expect(forecast.now).toEqual({
      time: "2026-11-06T09:00:00Z",
      temperature: 6,
      symbol: "lightrain",
      precipitation: 0.4,
      windSpeed: 4,
    });
    expect(forecast.hours.map((each) => each.temperature)).toEqual([8, 8, 3]);
    expect(forecast.today).toEqual({ min: 6, max: 8, precipitation: 3.6 });
  });

  test("is nothing when MET's answer is not what it should be", () => {
    expect(parseForecast({ type: "Feature" }, "Bergen", new Date())).toBeNull();
    expect(parseForecast(body, "Bergen", new Date("2026-11-09T00:00:00Z"))).toBeNull();
  });

  test("names the app to MET and is fetched once for a while", async () => {
    const calls: RequestInit[] = [];
    const weather = metWeather(async (_url, init) => {
      calls.push(init!);
      return Response.json(body);
    });

    await weather();
    await weather();

    expect(calls).toHaveLength(1);
    expect(new Headers(calls[0]!.headers).get("user-agent")).toMatch(/tyldum\.app/);
  });
});

import { z } from "zod";
import type { Forecast, WeatherHour } from "../../../src/modules/weather/contract.js";

/** Bergen sentrum: Mats lives there, and the app is his alone. */
export const BERGEN = { place: "Bergen", lat: 60.39, lon: 5.32 } as const;

const URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact";

/** MET asks every client to say who it is, with a way to reach the owner. */
const USER_AGENT = "tyldum.app github.com/maattss/tyldum-app";

const step = z.object({
  time: z.string(),
  data: z.object({
    instant: z.object({
      details: z.object({ air_temperature: z.number(), wind_speed: z.number().optional() }),
    }),
    next_1_hours: z
      .object({
        summary: z.object({ symbol_code: z.string() }),
        details: z.object({ precipitation_amount: z.number().optional() }),
      })
      .optional(),
    next_6_hours: z
      .object({
        summary: z.object({ symbol_code: z.string() }),
        details: z.object({ precipitation_amount: z.number().optional() }),
      })
      .optional(),
  }),
});

const compact = z.object({ properties: z.object({ timeseries: z.array(step) }) });

/** The day (YYYY-MM-DD) an instant falls on in Norway. */
function osloDay(time: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(Date.parse(time));
}

/**
 * Read MET's compact forecast into what home shows. Hours before the current one are
 * skipped, since the forecast is cached and may have been fetched a while ago.
 */
export function parseForecast(body: unknown, place: string, now: Date): Forecast | null {
  const parsed = compact.safeParse(body);

  if (!parsed.success) {
    return null;
  }

  const hourStart = now.getTime() - (now.getTime() % 3_600_000);
  const steps = parsed.data.properties.timeseries.filter(
    (each) => Date.parse(each.time) >= hourStart && each.data.next_1_hours,
  );
  const hours: WeatherHour[] = steps.map((each) => ({
    time: each.time,
    temperature: Math.round(each.data.instant.details.air_temperature),
    symbol: each.data.next_1_hours!.summary.symbol_code,
    precipitation: each.data.next_1_hours!.details.precipitation_amount ?? 0,
  }));
  const first = hours[0];

  if (!first) {
    return null;
  }

  const day = osloDay(first.time);
  const rest = hours.filter((hour) => osloDay(hour.time) === day);
  const temperatures = rest.map((hour) => hour.temperature);

  return {
    place,
    now: { ...first, windSpeed: Math.round(steps[0]!.data.instant.details.wind_speed ?? 0) },
    hours: hours.slice(1, 7),
    today: {
      min: Math.min(...temperatures),
      max: Math.max(...temperatures),
      precipitation: Math.round(rest.reduce((sum, hour) => sum + hour.precipitation, 0) * 10) / 10,
    },
  };
}

export type WeatherSource = () => Promise<Forecast | null>;

/**
 * MET's forecast for Bergen, kept for 15 minutes per function instance: MET updates
 * hourly at most and asks clients not to fetch more often than they need.
 */
export function metWeather(fetchImpl: typeof fetch = fetch): WeatherSource {
  let cached: { at: number; body: unknown } | null = null;

  return async () => {
    const now = Date.now();

    if (!cached || now - cached.at > 15 * 60_000) {
      const response = await fetchImpl(`${URL}?lat=${BERGEN.lat}&lon=${BERGEN.lon}`, {
        signal: AbortSignal.timeout(8_000),
        headers: { "user-agent": USER_AGENT, accept: "application/json" },
      });

      if (!response.ok) {
        throw new Error(`MET answered ${response.status}`);
      }

      cached = { at: now, body: await response.json() };
    }

    return parseForecast(cached.body, BERGEN.place, new Date(now));
  };
}

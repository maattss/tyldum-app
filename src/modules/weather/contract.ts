/**
 * The weather on home: now, the next hours and the rest of today, read from MET Norway
 * (Yr's data) by the API. Shared by the API and the SPA, so no Node imports here.
 */
export type WeatherHour = {
  /** ISO time the hour starts. */
  time: string;
  temperature: number;
  /** MET's symbol code, like "lightrain" or "partlycloudy_day". */
  symbol: string;
  /** Millimetres in the hour. */
  precipitation: number;
};

export type Forecast = {
  place: string;
  now: WeatherHour & { windSpeed: number };
  /** The next six hours after now. */
  hours: WeatherHour[];
  /** The rest of today in Norway, now included. */
  today: { min: number; max: number; precipitation: number };
};

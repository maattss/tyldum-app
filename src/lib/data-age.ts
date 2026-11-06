import type { Query } from "@tanstack/react-query";
import { intlLocale, type Locale } from "./i18n/locale";

/**
 * When the oldest answer on screen was fetched: what an offline page is as old as. Only
 * answers a page uses now (with observers) and that have data count.
 */
export function oldestShownAt(
  queries: Pick<Query, "state" | "getObserversCount">[],
): number | null {
  const times = queries
    .filter((query) => query.getObserversCount() > 0 && query.state.data !== undefined)
    .map((query) => query.state.dataUpdatedAt)
    .filter((time) => time > 0);

  return times.length > 0 ? Math.min(...times) : null;
}

/** "14:02" today, "6 Nov, 14:02" (or "6. nov., 14:02") before. */
export function formatShownAt(time: number, locale: Locale, now = Date.now()): string {
  const date = new Date(time);
  const today = new Date(now).toDateString() === date.toDateString();

  return new Intl.DateTimeFormat(intlLocale(locale), {
    ...(today ? {} : { day: "numeric", month: "short" }),
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

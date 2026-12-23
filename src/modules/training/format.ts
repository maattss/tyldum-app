import { intlLocale, type Locale } from "@/lib/i18n/locale";
import { fromIsoDate, type IsoDate } from "./domain/dates";

/** "Mon 13 Oct" / "man. 13. okt.": a workout's day, short enough for a phone row. */
export function formatDay(iso: IsoDate, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(fromIsoDate(iso));
}

/** "13 Oct" / "13. okt." */
export function formatShortDate(iso: IsoDate, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(
    fromIsoDate(iso),
  );
}

/** "62.5" / "62,5": a number as this language writes it, without trailing zeros. */
export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(value);
}

/** "62,5 kg", or "+5 kg" when the weight is added to the body (pull-ups with a belt). */
export function formatWeight(kg: number, locale: Locale, added = false): string {
  return `${added ? "+" : ""}${formatNumber(kg, locale)} kg`;
}

/** "1:30" for a rest or "45 min" for a session, from seconds. */
export function formatDuration(seconds: number): string {
  if (seconds >= 600) {
    return `${Math.round(seconds / 60)} min`;
  }

  const minutes = Math.floor(seconds / 60);

  return `${minutes}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
}

/** "5 km" or "800 m". */
export function formatDistance(meters: number, locale: Locale): string {
  return meters >= 1000 ? `${formatNumber(meters / 1000, locale)} km` : `${meters} m`;
}

/** "5:21 /km", from seconds a kilometre. */
export function formatPace(pace: number): string {
  return `${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, "0")} /km`;
}

type Targets = {
  targetSets: number | null;
  targetReps: string | null;
  targetWeightKg: number | null;
  targetRpe: number | null;
  targetDurationSeconds: number | null;
  targetDistanceMeters: number | null;
};

/** What an exercise asks for, in one line: "4 × 5 · 100 kg · RPE 7", or "30 min · 5 km". */
export function describeTargets(
  targets: Targets,
  locale: Locale,
  { added = false }: { added?: boolean } = {},
): string {
  const parts: string[] = [];

  // "4 × 5" for reps, "3 × 0:45" for a hold, where the duration is per set.
  const perSet =
    targets.targetReps ??
    (targets.targetDurationSeconds ? formatDuration(targets.targetDurationSeconds) : null);

  if (targets.targetSets) {
    parts.push(
      perSet
        ? `${targets.targetSets} × ${perSet}`
        : `${targets.targetSets} ${locale === "no" ? "sett" : targets.targetSets === 1 ? "set" : "sets"}`,
    );
  }

  if (targets.targetWeightKg) {
    parts.push(formatWeight(targets.targetWeightKg, locale, added));
  }

  if (targets.targetRpe) {
    parts.push(`RPE ${formatNumber(targets.targetRpe, locale)}`);
  }

  if (targets.targetDurationSeconds && !(targets.targetSets && !targets.targetReps)) {
    parts.push(formatDuration(targets.targetDurationSeconds));
  }

  if (targets.targetDistanceMeters) {
    parts.push(formatDistance(targets.targetDistanceMeters, locale));
  }

  return parts.join(" · ");
}

/**
 * A number typed on a phone, either language's decimal mark accepted: "62,5" and "62.5"
 * are both 62.5. Empty is null; anything that is not a number is NaN.
 */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(/\s/g, "").replace(",", ".");

  if (trimmed === "") {
    return null;
  }

  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

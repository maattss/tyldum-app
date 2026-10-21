import { useState } from "react";
import { Chips } from "@/components/chips";
import { TrendChart } from "@/modules/budget/components/charts";
import { MINUS_SIGN, type Ore } from "@/modules/budget/domain/money";
import { chartDays, RANGES, type Range } from "@/modules/budget/domain/timeline";
import { type Locale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";

const en = {
  period: "Period",
  ranges: { "1m": "1 month", "3m": "3 months", "1y": "1 year", all: "All" },
  change: (amount: string, percent: string | null) =>
    percent === null ? `${amount} in the period` : `${amount} (${percent}) in the period`,
  nothing: "Nothing recorded yet.",
};

const no: typeof en = {
  period: "Periode",
  ranges: { "1m": "1 måned", "3m": "3 måneder", "1y": "1 år", all: "Alt" },
  change: (amount: string, percent: string | null) =>
    percent === null ? `${amount} i perioden` : `${amount} (${percent}) i perioden`,
  nothing: "Ingenting registrert ennå.",
};

const messages = { en, no };

function dateFormat(locale: Locale, withYear: boolean): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "2-digit" } : {}),
    timeZone: "UTC",
  });
}

/**
 * A value over time with a choice of period: a point a day (a week over long spans), on
 * an axis fitted to the values, and the change over the period under the choice. For net
 * worth, an asset or the shares and funds; what moves daily moves here, the rest steps
 * with its month.
 */
export function ValueChart({
  name,
  description,
  color,
  first,
  today,
  valueOn,
  initial = "1y",
  upIsGood = true,
}: {
  name: string;
  description: string;
  color: string;
  /** The first day with a value, or null when there is none. */
  first: string | null;
  today: string;
  valueOn: (date: string) => Ore | null;
  initial?: Range;
  /** False for what is owed, where a fall is the good news. */
  upIsGood?: boolean;
}) {
  const [range, setRange] = useState<Range>(initial);
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const days = chartDays(range, today, first);
  const values = days.map(valueOn);
  const format = dateFormat(locale, days.length > 0 && days[0]!.slice(0, 4) !== today.slice(0, 4));
  const known = values.filter((value): value is Ore => value !== null);
  const start = known[0];
  const end = known[known.length - 1];
  const change = start === undefined || end === undefined ? null : end - start;
  const percent =
    change === null || start === undefined || start <= 0
      ? null
      : `${change > 0 ? "+" : change < 0 ? MINUS_SIGN : ""}${new Intl.NumberFormat(
          locale === "no" ? "nb-NO" : "en-GB",
          { maximumFractionDigits: 1 },
        ).format(Math.abs((change / start) * 100))} %`;

  if (first === null) {
    return <p className="text-muted-foreground text-sm">{t.nothing}</p>;
  }

  return (
    <div className="space-y-3">
      <Chips
        label={t.period}
        value={range}
        onChange={setRange}
        options={RANGES.map((value) => ({ value, label: t.ranges[value] }))}
      />
      {change !== null && known.length > 1 && (
        <p
          className={cn(
            "text-sm tabular-nums",
            change === 0
              ? "text-muted-foreground"
              : change > 0 === upIsGood
                ? "text-good"
                : "text-bad",
          )}
        >
          {t.change(
            `${change > 0 ? "+" : change < 0 ? MINUS_SIGN : ""}${kr(Math.abs(change))}`,
            percent,
          )}
        </p>
      )}
      <TrendChart
        name={name}
        description={description}
        color={color}
        zoom
        points={days.map((date, index) => ({
          label: format.format(Date.parse(`${date}T00:00:00Z`)),
          ore: values[index] ?? null,
        }))}
      />
    </div>
  );
}

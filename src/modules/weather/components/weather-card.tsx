import { useQuery } from "@tanstack/react-query";
import { Droplets, Wind } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { api, okJson } from "@/lib/api/client";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { describeSymbol } from "../symbols";

const en = {
  range: (min: number, max: number) => `${min}° to ${max}° today`,
  rain: (mm: string) => `${mm} mm`,
  wind: (speed: number) => `${speed} m/s`,
  source: "Yr, from MET Norway",
};

const no: typeof en = {
  range: (min: number, max: number) => `${min}° til ${max}° i dag`,
  rain: (mm: string) => `${mm} mm`,
  wind: (speed: number) => `${speed} m/s`,
  source: "Yr, fra Meteorologisk institutt",
};

const messages = { en, no };

/**
 * The weather in Bergen on home: now, the rest of today, and the next six hours. Fetched
 * at most every ten minutes; if MET does not answer, home simply goes without it.
 */
export function WeatherCard() {
  const weather = useQuery({
    queryKey: ["weather"],
    queryFn: async () => (await okJson(api.api.weather.$get())).forecast,
    staleTime: 10 * 60_000,
    retry: 1,
  });
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (weather.isPending) {
    return <Skeleton className="h-[148px] rounded-card" />;
  }

  if (weather.isError) {
    return null;
  }

  const { place, now, hours, today } = weather.data;
  const { icon: Icon, label } = describeSymbol(now.symbol);
  const hour = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit" });
  const decimal = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 });

  return (
    <section
      className="bg-card animate-in fade-in rounded-card p-5 duration-500"
      aria-label={`${place}: ${now.temperature}°, ${label[locale]}`}
    >
      <div className="flex items-center gap-4">
        <Icon className="text-highlight size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            <span className="figure text-4xl">{now.temperature}°</span>
            <span className="truncate font-medium">{label[locale]}</span>
          </p>
          <p className="text-muted-foreground truncate text-sm">
            {place} · {t.range(today.min, today.max)}
          </p>
        </div>
        <div className="text-muted-foreground shrink-0 space-y-1 text-right text-sm tabular-nums">
          <p className="flex items-center justify-end gap-1">
            <Droplets className="size-3.5" />
            {t.rain(decimal.format(today.precipitation))}
          </p>
          <p className="flex items-center justify-end gap-1">
            <Wind className="size-3.5" />
            {t.wind(now.windSpeed)}
          </p>
        </div>
      </div>

      {hours.length > 0 && (
        <ol className="mt-4 grid grid-cols-6 gap-1 border-t pt-3">
          {hours.map((each) => {
            const { icon: HourIcon, label: hourLabel } = describeSymbol(each.symbol);

            return (
              <li key={each.time} className="flex flex-col items-center gap-1 text-sm">
                <span className="text-muted-foreground text-xs tabular-nums">
                  {hour.format(new Date(each.time))}
                </span>
                <HourIcon className="size-5" />
                <span className="sr-only">{hourLabel[locale]}</span>
                <span className="font-medium tabular-nums">{each.temperature}°</span>
              </li>
            );
          })}
        </ol>
      )}
      {/* MET's data is free under CC BY 4.0, which asks for the source to be named. */}
      <p className="text-muted-foreground/70 mt-3 text-right text-[11px]">{t.source}</p>
    </section>
  );
}

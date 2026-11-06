import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { YearMonth } from "../domain/year-month";

const en = {
  close: (month: string) => `Close ${month}`,
  closeHint: "Filled in from the budget; confirm or change what differed.",
};

const no: typeof en = {
  close: (month: string) => `Avslutt ${month}`,
  closeHint: "Fylt inn fra budsjettet; bekreft eller endre det som avvek.",
};

const messages = { en, no };

/** A month's name alone, "oktober". */
export function monthName(at: YearMonth, locale: "en" | "no"): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: "long", timeZone: "UTC" }).format(
    Date.UTC(at.year, at.month - 1, 15),
  );
}

/**
 * The way to close a month that is over but not recorded: to its month page, where income
 * and spending wait filled in from the budget. On home and on the overview.
 */
export function CloseMonthLink({ at, className }: { at: YearMonth; className?: string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <Link
      to={`/budget/month?year=${at.year}&month=${at.month}`}
      className={cn(
        "press border-highlight/40 bg-highlight/5 flex items-center gap-3 rounded-xl border px-3.5 py-3",
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="text-highlight block font-medium first-letter:uppercase">
          {t.close(monthName(at, locale))}
        </span>
        <span className="text-muted-foreground block text-[13px]">{t.closeHint}</span>
      </span>
      <ChevronRight className="text-highlight size-5 shrink-0" />
    </Link>
  );
}

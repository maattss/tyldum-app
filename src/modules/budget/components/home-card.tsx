import { ArrowDownRight, ArrowUpRight, ChevronRight, PiggyBank } from "lucide-react";
import { Link } from "react-router";
import { HomeCard } from "@/components/home-card";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";
import { planFor } from "../domain/budget-items";
import { latestChange } from "../domain/portfolio";
import { householdItems } from "../domain/rental";
import {
  addMonths,
  currentYearMonth,
  monthKey,
  monthWindow,
  type YearMonth,
} from "../domain/year-month";
import { budgetMessages } from "../messages";
import { useAssets, useBudgetItems, useFinances, useRentals } from "../queries";
import { AmountsToggle } from "./amounts-toggle";

const en = {
  label: "Budget",
  sinceLast: "since the month before",
  freeThisMonth: (month: string) => `Free to spend in ${month}`,
  close: (month: string) => `Close ${month}`,
  closeHint: "Filled in from the budget; confirm or change what differed.",
};

const no: typeof en = {
  label: "Budsjett",
  sinceLast: "siden måneden før",
  freeThisMonth: (month: string) => `Fritt å bruke i ${month}`,
  close: (month: string) => `Avslutt ${month}`,
  closeHint: "Fylt inn fra budsjettet; bekreft eller endre det som avvek.",
};

const messages = { en, no };

function monthName(at: YearMonth, locale: "en" | "no"): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: "long", timeZone: "UTC" }).format(
    Date.UTC(at.year, at.month - 1, 15),
  );
}

/**
 * Net worth and its latest change, what is free to spend this month, and, until last
 * month is recorded, the way to close it. Amounts stay behind the shared eye.
 */
export default function BudgetHomeCard() {
  const assets = useAssets();
  const finances = useFinances();
  const items = useBudgetItems();
  const rentals = useRentals();
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  if (assets.isPending || finances.isPending || items.isPending) {
    return <Skeleton className="h-44 rounded-card" />;
  }

  if (assets.isError || finances.isError || items.isError) {
    return null;
  }

  const now = currentYearMonth();
  const previous = addMonths(now, -1);
  const { portfolio } = assets.data;
  const delta = latestChange(portfolio.netWorthSeries(monthWindow(now, 12)));
  const plan = planFor(householdItems(items.data, portfolio, rentals.data?.events ?? [], now), now);
  const previousClosed = finances.data.some((row) => monthKey(row) === monthKey(previous));
  const Arrow = delta !== null && delta < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <HomeCard
      to="/budget"
      icon={PiggyBank}
      label={t.label}
      aside={<AmountsToggle className="-my-1 size-9" />}
    >
      <Link to="/budget" className="tap -m-2 block rounded-xl p-2">
        <p className="text-muted-foreground text-sm">{common.netWorth}</p>
        <p className="figure mt-1 truncate text-4xl">{kr(portfolio.netWorth(now))}</p>
        {delta !== null && delta !== 0 && (
          <p
            className={cn(
              "mt-1.5 flex items-center gap-1 text-sm",
              delta > 0 ? "text-good" : "text-bad",
            )}
          >
            <Arrow className="size-4" />
            <span className="tabular-nums">{kr(Math.abs(delta))}</span>
            <span className="text-muted-foreground">{t.sinceLast}</span>
          </p>
        )}
      </Link>

      {plan.income > 0 && (
        <div className="mt-4 flex items-baseline justify-between gap-3 border-t pt-3 text-sm">
          <span className="text-muted-foreground">{t.freeThisMonth(monthName(now, locale))}</span>
          <span className="font-medium tabular-nums">{kr(plan.free)}</span>
        </div>
      )}

      {!previousClosed && (
        <Link
          to={`/budget/month?year=${previous.year}&month=${previous.month}`}
          className="press border-highlight/40 bg-highlight/5 mt-4 flex items-center gap-3 rounded-xl border px-3.5 py-3"
        >
          <span className="min-w-0 flex-1">
            <span className="text-highlight block font-medium first-letter:uppercase">
              {t.close(monthName(previous, locale))}
            </span>
            <span className="text-muted-foreground block text-[13px]">{t.closeHint}</span>
          </span>
          <ChevronRight className="text-highlight size-5 shrink-0" />
        </Link>
      )}
    </HomeCard>
  );
}

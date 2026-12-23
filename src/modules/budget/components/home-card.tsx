import { ArrowDownRight, ArrowUpRight, PiggyBank } from "lucide-react";
import { Link } from "react-router";
import { HomeCard } from "@/components/home-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";
import { planFor } from "../domain/budget-items";
import { lastMove } from "../domain/portfolio";
import { householdItems } from "../domain/rental";
import {
  addMonths,
  currentYearMonth,
  monthKey,
  monthName,
  monthWindow,
} from "../domain/year-month";
import { budgetMessages } from "../messages";
import { useAssets, useBudgetItems, useFinances, useRentals } from "../queries";
import { AmountsToggle } from "./amounts-toggle";
import { CloseMonthLink } from "./close-month-link";

const en = {
  label: "Budget",
  since: (month: string) => `since ${month}`,
  freeThisMonth: (month: string) => `Free to spend in ${month}`,
};

const no: typeof en = {
  label: "Budsjett",
  since: (month: string) => `siden ${month}`,
  freeThisMonth: (month: string) => `Fritt å bruke i ${month}`,
};

const messages = { en, no };

/**
 * Net worth and its latest change, what is free to spend this month, and, until last
 * month is recorded, the way to close it. Amounts stay behind the shared eye.
 */
export default function BudgetHomeCard() {
  const assets = useAssets();
  const finances = useFinances();
  const items = useBudgetItems();
  const rentals = useRentals();
  const { kr, visible } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  if (assets.isPending || finances.isPending || items.isPending || rentals.isPending) {
    return <Skeleton className="h-44 rounded-card" />;
  }

  if (assets.isError || finances.isError || items.isError) {
    return null;
  }

  const now = currentYearMonth();
  const previous = addMonths(now, -1);
  const { portfolio } = assets.data;
  const window = monthWindow(now, 12);
  const move = lastMove(portfolio.netWorthSeries(window));
  const delta = move?.delta ?? null;
  const since = move ? window[move.fromIndex] : undefined;
  // Without the rentals (an empty month, a one-off cost) the month's figure would be wrong,
  // so it is left out.
  const plan = rentals.isError
    ? null
    : planFor(householdItems(items.data, portfolio, rentals.data.events, now), now);
  const previousClosed = finances.data.some((row) => monthKey(row) === monthKey(previous));
  const Arrow = delta !== null && delta < 0 ? ArrowDownRight : ArrowUpRight;
  const netWorth = portfolio.netWorth(now);
  // As a share of where it was, which says how it went without saying how much there is,
  // so it shows with the amounts hidden too.
  const before = delta === null ? 0 : netWorth - delta;
  const percent =
    delta !== null && before > 0
      ? new Intl.NumberFormat(locale === "no" ? "nb-NO" : "en-GB", {
          style: "percent",
          maximumFractionDigits: 1,
          signDisplay: "exceptZero",
        }).format(delta / before)
      : null;

  return (
    <HomeCard
      to="/budget"
      icon={PiggyBank}
      label={t.label}
      aside={<AmountsToggle className="-my-1 size-9" />}
    >
      <Link to="/budget" className="tap -m-2 block rounded-xl p-2">
        <p className="text-muted-foreground text-sm">{common.netWorth}</p>
        <p className="figure mt-1 truncate text-4xl">{kr(netWorth)}</p>
        {delta !== null && delta !== 0 && (visible || percent) && (
          <p
            className={cn(
              "mt-1.5 flex items-center gap-1 text-sm",
              delta > 0 ? "text-good" : "text-bad",
            )}
          >
            <Arrow className="size-4" />
            {visible && <span className="tabular-nums">{kr(Math.abs(delta))}</span>}
            {percent && <span className="tabular-nums">{visible ? `(${percent})` : percent}</span>}
            {since && (
              <span className="text-muted-foreground">{t.since(monthName(since, locale))}</span>
            )}
          </p>
        )}
      </Link>

      {plan !== null && plan.income > 0 && (
        <div className="mt-4 flex items-baseline justify-between gap-3 border-t pt-3 text-sm">
          <span className="text-muted-foreground">{t.freeThisMonth(monthName(now, locale))}</span>
          <span className="font-medium tabular-nums">{kr(plan.free)}</span>
        </div>
      )}

      {!previousClosed && <CloseMonthLink at={previous} className="mt-4" />}
    </HomeCard>
  );
}

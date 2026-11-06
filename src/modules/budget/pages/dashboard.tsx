import { PencilLine } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AllocationBar } from "@/modules/budget/components/allocation-bar";
import { AssetIcon } from "@/modules/budget/components/asset-icon";
import { CashFlowChart } from "@/modules/budget/components/charts";
import { ValueChart } from "@/modules/budget/components/value-chart";
import { StatGrid, StatTile } from "@/modules/budget/components/stat-tile";
import { ValuationAmount } from "@/modules/budget/components/valuation-amount";
import { CloseMonthLink } from "@/modules/budget/components/close-month-link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MonthlyFinance } from "@/modules/budget/contract";
import { useAssets, useFinances } from "@/modules/budget/queries";
import {
  cashFlowSeries,
  compareWithPreviousMonth,
  savings,
} from "@/modules/budget/domain/cash-flow";
import { MINUS_SIGN, type Ore } from "@/modules/budget/domain/money";
import {
  latestChange,
  type Portfolio,
  type PortfolioAsset,
} from "@/modules/budget/domain/portfolio";
import { isStockAccount, stockHoldings } from "@/modules/budget/domain/stocks";
import {
  addMonths,
  currentYearMonth,
  monthKey,
  monthLabel,
  monthName,
  monthWindow,
  type YearMonth,
} from "@/modules/budget/domain/year-month";
import { assetTypeLine, budgetMessages, tickMonthFormat } from "@/modules/budget/messages";
import { type Locale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";
import { AmountsToggle } from "../components/amounts-toggle";
import { PageHeader } from "@/components/page-header";

/**
 * How many months the charts cover. A constant, not a setting: the window is a design
 * decision, and as page state it would only ever have been an input nobody validated.
 */
const CHART_MONTHS = 12;

const en = {
  title: "Overview",
  enterThisMonth: "Enter this month",
  enterShort: "Enter",
  loadFailed: "Could not load your data. Try reloading.",
  sincePrevious: "since previous recorded month",
  includesEstimates: "includes estimated values",
  vsLastMonth: "vs last month",
  netWorthCaption:
    "Assets minus liabilities: shares and funds day by day, the rest with each month's value",
  netWorthDescription: "Net worth over time",
  incomeAndSpending: "Income & spending",
  perMonth: (months: number) => `Per month, last ${months} months`,
  allocation: "Allocation",
  allocationCaption: "What you own, by type, this month",
  whatYouOwn: "What you own",
  whatYouOwe: "What you owe",
  nothingOwned: "Nothing owned recorded yet.",
  nothingOwed: "Nothing owed recorded yet.",
  addOne: "Add one.",
  recentMonths: "Recent months",
  noMonths: "No months recorded yet.",
  month: "Month",
  stocks: "Stocks & funds",
  accounts: (count: number) => `${count} ${count === 1 ? "account" : "accounts"}`,
  today: "today",
};

const no: typeof en = {
  title: "Oversikt",
  enterThisMonth: "Fyll inn denne måneden",
  enterShort: "Fyll inn",
  loadFailed: "Kunne ikke hente dataene dine. Prøv å laste inn siden på nytt.",
  sincePrevious: "siden forrige registrerte måned",
  includesEstimates: "inkluderer estimerte verdier",
  vsLastMonth: "mot forrige måned",
  netWorthCaption:
    "Eiendeler minus gjeld: aksjer og fond dag for dag, resten med hver måneds verdi",
  netWorthDescription: "Formue over tid",
  incomeAndSpending: "Inntekt og utgifter",
  perMonth: (months: number) => `Per måned, siste ${months} måneder`,
  allocation: "Fordeling",
  allocationCaption: "Hva du eier, etter type, denne måneden",
  whatYouOwn: "Hva du eier",
  whatYouOwe: "Hva du skylder",
  nothingOwned: "Ingen eiendeler registrert ennå.",
  nothingOwed: "Ingen gjeld registrert ennå.",
  addOne: "Legg til en.",
  recentMonths: "Siste måneder",
  noMonths: "Ingen måneder registrert ennå.",
  month: "Måned",
  stocks: "Aksjer og fond",
  accounts: (count: number) => `${count} ${count === 1 ? "konto" : "kontoer"}`,
  today: "i dag",
};

const messages = { en, no };

function tickLabel({ year, month }: YearMonth, locale: Locale): string {
  return tickMonthFormat(locale).format(Date.UTC(year, month - 1, 1));
}

export function DashboardPage() {
  const assets = useAssets();
  const finances = useFinances();
  const now = currentYearMonth();
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <div className="max-w-5xl">
      <PageHeader title={t.title} subtitle={monthLabel(now, locale)}>
        <div className="flex items-center gap-2">
          <AmountsToggle />
          <Button asChild variant="outline">
            <Link to="/budget/month">
              <PencilLine />
              {/* Short on a phone, where the full label would crowd the title. */}
              <span className="md:hidden">{t.enterShort}</span>
              <span className="hidden md:inline">{t.enterThisMonth}</span>
            </Link>
          </Button>
        </div>
      </PageHeader>

      {assets.isPending || finances.isPending ? (
        <div className="space-y-6">
          <Skeleton className="h-32" />
          <Skeleton className="h-72" />
        </div>
      ) : assets.isError || finances.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : (
        <Overview now={now} portfolio={assets.data.portfolio} finances={finances.data} />
      )}
    </div>
  );
}

function Overview({
  now,
  portfolio,
  finances,
}: {
  now: YearMonth;
  portfolio: Portfolio;
  finances: MonthlyFinance[];
}) {
  const window = monthWindow(now, CHART_MONTHS);
  const netWorthSeries = portfolio.netWorthSeries(window);
  // The latest recorded month, since the current one is recorded only once it is over:
  // tiles at zero with a notice all month said nothing.
  const latest = [...finances].sort((a, b) => monthKey(a) - monthKey(b)).at(-1);
  const shown: YearMonth = latest ? { year: latest.year, month: latest.month } : now;
  const cashFlow = compareWithPreviousMonth(finances, shown);
  const previous = addMonths(now, -1);
  const previousClosed = finances.some((row) => monthKey(row) === monthKey(previous));
  const { locale } = useLocale();
  const inMonth = (label: string) => `${label} · ${monthName(shown, locale)}`;
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  return (
    <>
      {/* One hero figure per view, and net worth is what this app is for. */}
      <div className="grid gap-4 lg:grid-cols-3">
        <StatTile
          label={common.netWorth}
          ore={portfolio.netWorth(now)}
          // Between the two most recent recorded months, not adjacent slots: a gap would
          // otherwise report all of net worth as this month's gain.
          delta={latestChange(netWorthSeries)}
          deltaLabel={t.sincePrevious}
          caption={
            portfolio.includesEstimates(portfolio.all, now) ? t.includesEstimates : undefined
          }
          hero
        />
        <StatGrid className="lg:col-span-2">
          <StatTile
            label={inMonth(common.income)}
            ore={cashFlow.current?.incomeOre ?? 0}
            delta={cashFlow.incomeChange}
            deltaLabel={t.vsLastMonth}
          />
          <StatTile
            label={inMonth(common.spending)}
            ore={cashFlow.current?.spendingOre ?? 0}
            delta={cashFlow.spendingChange}
            deltaLabel={t.vsLastMonth}
            upIsGood={false}
          />
          <StatTile
            label={inMonth(common.saved)}
            ore={cashFlow.current ? savings(cashFlow.current) : 0}
            delta={cashFlow.savingsChange}
            deltaLabel={t.vsLastMonth}
          />
        </StatGrid>
      </div>

      {!previousClosed && <CloseMonthLink at={previous} className="mt-4" />}

      {/* One series, so the heading names it and no legend is needed. */}
      <Panel className="mt-8" title={common.netWorth} caption={t.netWorthCaption}>
        <ValueChart
          name={common.netWorth}
          description={t.netWorthDescription}
          // One line with nothing to tell apart, so the app's own brass; the charts with
          // several series keep their contrasting colours.
          color="var(--highlight)"
          first={portfolio.firstDate(portfolio.all)}
          today={portfolio.today}
          valueOn={(date) => portfolio.totalOn(portfolio.all, date)}
        />
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Panel
          className="lg:col-span-3"
          title={t.incomeAndSpending}
          caption={t.perMonth(CHART_MONTHS)}
        >
          <CashFlowChart
            points={cashFlowSeries(finances, window).map(({ at, incomeOre, spendingOre }) => ({
              label: tickLabel(at, locale),
              incomeOre,
              spendingOre,
            }))}
          />
        </Panel>
        <Panel className="lg:col-span-2" title={t.allocation} caption={t.allocationCaption}>
          <AllocationBar slices={portfolio.allocation(now)} />
        </Panel>
      </div>

      {/* What net worth is made of, split the way it is calculated: the groups are summed
          with opposite signs, so they are shown apart. */}
      <div className="mt-6 grid items-start gap-6 sm:grid-cols-2">
        <HoldingsPanel
          title={common.assets}
          caption={t.whatYouOwn}
          group={portfolio.owned()}
          total={portfolio.ownedTotal(now)}
          sign=""
          empty={t.nothingOwned}
          now={now}
          portfolio={portfolio}
        />
        <HoldingsPanel
          title={common.liabilities}
          caption={t.whatYouOwe}
          group={portfolio.owed()}
          total={portfolio.owedTotal(now)}
          sign={MINUS_SIGN}
          empty={t.nothingOwed}
          now={now}
          portfolio={portfolio}
        />
      </div>

      <RecentMonths finances={finances} />
    </>
  );
}

function Panel({
  title,
  caption,
  className,
  action,
  children,
}: {
  title: string;
  caption?: string;
  className?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn("border-t pt-5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="section-title">{title}</h2>
        {action}
      </div>
      {caption && <p className="text-muted-foreground text-sm">{caption}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function HoldingsPanel({
  title,
  caption,
  group,
  total,
  sign,
  empty,
  now,
  portfolio,
}: {
  title: string;
  caption: string;
  group: PortfolioAsset[];
  total: Ore;
  sign: string;
  empty: string;
  now: YearMonth;
  portfolio: Portfolio;
}) {
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <Panel
      title={title}
      caption={caption}
      action={
        <span className="font-medium tabular-nums">
          {total > 0 ? sign : ""}
          {kr(total)}
        </span>
      }
    >
      {group.length === 0 ? (
        <p className="text-sm">
          {empty}{" "}
          <Link to="/budget/assets" className="underline underline-offset-4">
            {t.addOne}
          </Link>
        </p>
      ) : (
        <div className="divide-y">
          {group.map((asset) =>
            isStockAccount(asset) ? (
              // Every share and fund account adds up to one line, where the first one was.
              asset === group.find(isStockAccount) && (
                <StocksRow key="stocks" portfolio={portfolio} now={now} />
              )
            ) : (
              <Link
                key={asset.id}
                to={`/budget/assets/${asset.id}`}
                className="tap hover:text-highlight flex min-h-14 items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <AssetIcon type={asset.type} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{asset.name}</div>
                  <div className="text-muted-foreground truncate text-sm">
                    {assetTypeLine(asset, locale)}
                  </div>
                </div>
                <div className="shrink-0 text-sm">
                  <ValuationAmount valuation={portfolio.shareOf(asset, now)} />
                </div>
              </Link>
            ),
          )}
        </div>
      )}
    </Panel>
  );
}

/** Every share and fund account as one line, opening the holding's own page. */
function StocksRow({ portfolio, now }: { portfolio: Portfolio; now: YearMonth }) {
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const holdings = stockHoldings(portfolio, now);

  if (holdings === null) {
    return null;
  }

  const { dayChangeOre } = holdings;

  return (
    <Link
      to="/budget/stocks"
      className="tap hover:text-highlight flex min-h-14 items-center gap-3 py-3 first:pt-0 last:pb-0"
    >
      <AssetIcon type="stock" size="sm" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{t.stocks}</div>
        <div className="text-muted-foreground truncate text-sm">
          {t.accounts(holdings.accounts.length)}
          {dayChangeOre !== null && dayChangeOre !== 0 && (
            <>
              {" · "}
              <span className={dayChangeOre > 0 ? "text-good" : "text-bad"}>
                {t.today} {dayChangeOre > 0 ? "+" : MINUS_SIGN}
                {kr(Math.abs(dayChangeOre))}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="shrink-0 text-sm font-medium tabular-nums">{kr(holdings.valueOre)}</div>
    </Link>
  );
}

/**
 * The last six months of cash flow as a table: every charted number is reachable here as
 * text, so nothing is gated behind a hover.
 */
function RecentMonths({ finances }: { finances: MonthlyFinance[] }) {
  const { kr } = useAmounts();
  const recent = finances.slice(0, 6);
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  return (
    <Panel className="mt-6" title={t.recentMonths}>
      {recent.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.noMonths}</p>
      ) : (
        <Table className="min-w-[30rem]">
          <TableHeader>
            <TableRow>
              <TableHead>{t.month}</TableHead>
              <TableHead className="text-right">{common.income}</TableHead>
              <TableHead className="text-right">{common.spending}</TableHead>
              <TableHead className="text-right">{common.saved}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recent.map((month) => (
              <TableRow key={`${month.year}-${month.month}`}>
                <TableCell className="font-medium">
                  <Link
                    to={`/budget/month?year=${month.year}&month=${month.month}`}
                    className="-my-2 block py-2 hover:underline"
                  >
                    {monthLabel(month, locale)}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{kr(month.incomeOre)}</TableCell>
                <TableCell className="text-right tabular-nums">{kr(month.spendingOre)}</TableCell>
                <TableCell
                  className={cn("text-right tabular-nums", savings(month) < 0 && "text-bad")}
                >
                  {kr(savings(month))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

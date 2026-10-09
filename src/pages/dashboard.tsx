import { Info, PencilLine } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AllocationBar } from "@/components/allocation-bar";
import { AssetIcon } from "@/components/asset-icon";
import { CashFlowChart } from "@/components/cash-flow-chart";
import { StatTile } from "@/components/stat-tile";
import { TrendChart } from "@/components/trend-chart";
import { ValuationAmount } from "@/components/valuation-amount";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import type { MonthlyFinance } from "@/lib/api/contract";
import { useAssets, useFinances } from "@/lib/api/queries";
import { assetType } from "@/lib/domain/asset-type";
import { cashFlowSeries, compareWithPreviousMonth, savings } from "@/lib/domain/cash-flow";
import { formatKr, MINUS_SIGN, type Ore } from "@/lib/domain/money";
import { latestChange, type Portfolio, type PortfolioAsset } from "@/lib/domain/portfolio";
import { currentYearMonth, monthLabel, monthWindow, type YearMonth } from "@/lib/domain/year-month";
import { cn } from "@/lib/utils";

/**
 * How many months the charts cover. A constant, not a setting: the window is a design
 * decision, and as page state it would only ever have been an input nobody validated.
 */
const CHART_MONTHS = 12;

/** "Oct", for axis ticks. en-US because en-GB abbreviates September to "Sept". */
const tickMonth = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

function tickLabel({ year, month }: YearMonth): string {
  return tickMonth.format(Date.UTC(year, month - 1, 1));
}

export function DashboardPage() {
  const assets = useAssets();
  const finances = useFinances();
  const now = currentYearMonth();

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm">{monthLabel(now)}</p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/month">
            <PencilLine />
            Enter this month
          </Link>
        </Button>
      </div>

      {assets.isPending || finances.isPending ? (
        <div className="space-y-6">
          <Skeleton className="h-32" />
          <Skeleton className="h-72" />
        </div>
      ) : assets.isError || finances.isError ? (
        <p className="text-destructive text-sm">Could not load your data. Try reloading.</p>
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
  const cashFlow = compareWithPreviousMonth(finances, now);

  return (
    <>
      {/* One hero figure per view, and net worth is what this app is for. */}
      <div className="grid gap-4 lg:grid-cols-3">
        <StatTile
          label="Net worth"
          ore={portfolio.netWorth(now)}
          // Between the two most recent recorded months, not adjacent slots: a gap would
          // otherwise report all of net worth as this month's gain.
          delta={latestChange(netWorthSeries)}
          deltaLabel="since previous recorded month"
          caption={
            portfolio.includesEstimates(portfolio.all, now)
              ? "includes estimated values"
              : undefined
          }
          hero
        />
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2">
          <StatTile
            label="Income"
            ore={cashFlow.current?.incomeOre ?? 0}
            delta={cashFlow.incomeChange}
            deltaLabel="vs last month"
          />
          <StatTile
            label="Spending"
            ore={cashFlow.current?.spendingOre ?? 0}
            delta={cashFlow.spendingChange}
            deltaLabel="vs last month"
            upIsGood={false}
          />
          <StatTile
            label="Saved"
            ore={cashFlow.current ? savings(cashFlow.current) : 0}
            delta={cashFlow.savingsChange}
            deltaLabel="vs last month"
          />
        </div>
      </div>

      {cashFlow.current === undefined && (
        <Alert className="mt-4">
          <Info />
          <AlertTitle>Nothing entered for this month yet</AlertTitle>
          <AlertDescription>
            Income, spending and saved stay at zero until you record this month's cash flow.
          </AlertDescription>
        </Alert>
      )}

      {/* One series, so the heading names it and no legend is needed. */}
      <Panel
        className="mt-8"
        title="Net worth"
        caption={`Assets minus liabilities, last ${CHART_MONTHS} months`}
      >
        <TrendChart
          name="Net worth"
          description={`Net worth over the last ${CHART_MONTHS} months`}
          color="var(--viz-1)"
          points={window.map((at, index) => ({
            label: tickLabel(at),
            ore: netWorthSeries[index] ?? null,
          }))}
        />
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Panel
          className="lg:col-span-3"
          title="Income & spending"
          caption={`Per month, last ${CHART_MONTHS} months`}
        >
          <CashFlowChart
            points={cashFlowSeries(finances, window).map(({ at, incomeOre, spendingOre }) => ({
              label: tickLabel(at),
              incomeOre,
              spendingOre,
            }))}
          />
        </Panel>
        <Panel
          className="lg:col-span-2"
          title="Allocation"
          caption="What you own, by type, this month"
        >
          <AllocationBar slices={portfolio.allocation(now)} />
        </Panel>
      </div>

      {/* What net worth is made of, split the way it is calculated: the groups are summed
          with opposite signs, so they are shown apart. */}
      <div className="mt-6 grid items-start gap-6 sm:grid-cols-2">
        <HoldingsPanel
          title="Assets"
          caption="What you own"
          group={portfolio.owned()}
          total={portfolio.ownedTotal(now)}
          sign=""
          empty="Nothing owned recorded yet."
          now={now}
          portfolio={portfolio}
        />
        <HoldingsPanel
          title="Liabilities"
          caption="What you owe"
          group={portfolio.owed()}
          total={portfolio.owedTotal(now)}
          sign={MINUS_SIGN}
          empty="Nothing owed recorded yet."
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
    <section className={cn("bg-card rounded-xl border p-5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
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
  return (
    <Panel
      title={title}
      caption={caption}
      action={
        <span className="font-medium tabular-nums">
          {total > 0 ? sign : ""}
          {formatKr(total)}
        </span>
      }
    >
      {group.length === 0 ? (
        <p className="text-sm">
          {empty}{" "}
          <Link to="/assets" className="underline underline-offset-4">
            Add one.
          </Link>
        </p>
      ) : (
        <div className="divide-y">
          {group.map((asset) => (
            <div key={asset.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <AssetIcon type={asset.type} size="sm" />
              <div className="min-w-0 flex-1">
                <Link
                  to={`/assets/${asset.id}`}
                  className="block truncate text-sm font-medium hover:underline"
                >
                  {asset.name}
                </Link>
                <div className="text-muted-foreground text-sm">{assetType(asset.type).label}</div>
              </div>
              <div className="text-sm">
                <ValuationAmount valuation={portfolio.valuationOf(asset, now)} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/**
 * The last six months of cash flow as a table: every charted number is reachable here as
 * text, so nothing is gated behind a hover.
 */
function RecentMonths({ finances }: { finances: MonthlyFinance[] }) {
  const recent = finances.slice(0, 6);

  return (
    <Panel className="mt-6" title="Recent months">
      {recent.length === 0 ? (
        <p className="text-muted-foreground text-sm">No months recorded yet.</p>
      ) : (
        <Table className="min-w-[30rem]">
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Income</TableHead>
              <TableHead className="text-right">Spending</TableHead>
              <TableHead className="text-right">Saved</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recent.map((month) => (
              <TableRow key={`${month.year}-${month.month}`}>
                <TableCell className="font-medium">
                  <Link
                    to={`/month?year=${month.year}&month=${month.month}`}
                    className="hover:underline"
                  >
                    {monthLabel(month)}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatKr(month.incomeOre)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatKr(month.spendingOre)}
                </TableCell>
                <TableCell
                  className={cn("text-right tabular-nums", savings(month) < 0 && "text-bad")}
                >
                  {formatKr(savings(month))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

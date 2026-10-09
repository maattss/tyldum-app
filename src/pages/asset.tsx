import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router";
import { AssetIcon } from "@/components/asset-icon";
import { EstimateCard } from "@/components/estimate-card";
import { Sparkline } from "@/components/sparkline";
import { StatTile } from "@/components/stat-tile";
import { TrendChart } from "@/components/trend-chart";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type AssetWithDetails, useAssets } from "@/lib/api/queries";
import { assetType } from "@/lib/domain/asset-type";
import { chronological, historyRows, isGoodChange } from "@/lib/domain/history";
import { formatKr } from "@/lib/domain/money";
import type { Portfolio } from "@/lib/domain/portfolio";
import { currentYearMonth, monthLabel } from "@/lib/domain/year-month";
import { cn } from "@/lib/utils";
import { NotFoundPage } from "@/pages/not-found";

/** "Oct 26", short enough for an axis tick. en-US because en-GB writes "Sept". */
const shortMonth = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});

export function AssetPage() {
  const { id } = useParams();
  const assets = useAssets();

  if (assets.isPending) {
    return <Skeleton className="h-96 max-w-4xl" />;
  }

  if (assets.isError) {
    return <p className="text-destructive text-sm">Could not load this asset. Try reloading.</p>;
  }

  // The list is already cached from the assets page, so this needs no request of its own.
  // An id that is not one of the user's assets is simply not found, like any bad URL.
  const asset = assets.data.assets.find((candidate) => String(candidate.id) === id);

  return asset === undefined ? (
    <NotFoundPage />
  ) : (
    <AssetDetail asset={asset} portfolio={assets.data.portfolio} />
  );
}

function AssetDetail({ asset, portfolio }: { asset: AssetWithDetails; portfolio: Portfolio }) {
  const { label, isLiability, seriesSlot } = assetType(asset.type);
  const color = `var(--viz-${seriesSlot})`;
  const values = chronological(asset.values);
  const rows = historyRows(asset.values);
  const latest = rows[0];
  const now = portfolio.valuationOf(asset, currentYearMonth());
  const { hash } = useLocation();

  // React Router does not scroll to #fragments, so links to #estimate would land at the top.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

  return (
    <div className="max-w-4xl">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/assets">Assets</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{asset.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex items-start gap-4">
        <AssetIcon type={asset.type} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{asset.name}</h1>
          <p className="text-muted-foreground text-sm">
            {label}
            {isLiability && (
              <>
                {" · "}
                <span className="text-bad">Counts against net worth</span>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {now.source === "estimated" && latest ? (
          <StatTile
            label="Value now"
            ore={now.ore}
            delta={now.ore - latest.ore}
            deltaLabel={`estimated since ${monthLabel(latest)}`}
            upIsGood={!isLiability}
          />
        ) : (
          <StatTile
            label="Latest value"
            ore={latest?.ore ?? 0}
            delta={latest?.change ?? null}
            deltaLabel="vs previous recorded month"
            upIsGood={!isLiability}
          />
        )}
        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground text-sm">Months recorded</div>
          <div className="mt-1 text-2xl font-semibold">{values.length}</div>
          {latest && (
            <div className="text-muted-foreground mt-1.5 text-sm">Latest {monthLabel(latest)}</div>
          )}
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground text-sm">Trend</div>
          <div className="mt-2">
            <Sparkline values={values.map((value) => value.ore)} color={color} />
          </div>
        </div>
      </div>

      <EstimateCard asset={asset} portfolio={portfolio} />

      <section className="bg-card mt-6 rounded-xl border p-5">
        <h2 className="font-medium">Value history</h2>
        <p className="text-muted-foreground text-sm">
          Every month you have recorded a value for this asset.
        </p>
        {values.length === 0 ? (
          <p className="mt-4 text-sm">
            No values recorded yet.{" "}
            <Link to="/month" className="underline underline-offset-4">
              Enter one for this month.
            </Link>
          </p>
        ) : (
          <div className="mt-4">
            <TrendChart
              name={asset.name}
              description={`${asset.name} value history`}
              color={color}
              points={values.map((value) => ({
                label: shortMonth.format(Date.UTC(value.year, value.month - 1, 1)),
                ore: value.ore,
              }))}
            />
          </div>
        )}
      </section>

      {rows.length > 0 && (
        <section className="bg-card mt-6 rounded-xl border p-5">
          <h2 className="mb-3 font-medium">Recorded values</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead className="text-right">Change</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const good = isGoodChange(row.change, isLiability);

                return (
                  <TableRow key={`${row.year}-${row.month}`}>
                    <TableCell className="font-medium">
                      <Link
                        to={`/month?year=${row.year}&month=${row.month}`}
                        className="hover:underline"
                      >
                        {monthLabel(row)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatKr(row.ore)}</TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        good === null ? "text-muted-foreground" : good ? "text-good" : "text-bad",
                      )}
                    >
                      {row.change === null
                        ? "—"
                        : `${row.change > 0 ? "+" : row.change < 0 ? "−" : ""}${formatKr(Math.abs(row.change))}`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}

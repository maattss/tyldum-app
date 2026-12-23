import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router";
import { AssetIcon } from "@/modules/budget/components/asset-icon";
import { EstimateCard } from "@/modules/budget/components/estimate-card";
import { LoanCard } from "@/modules/budget/components/loan-card";
import { Holdings } from "@/modules/budget/components/holdings";
import { ValueDialog } from "@/modules/budget/components/value-dialog";
import { Sparkline } from "@/modules/budget/components/sparkline";
import { StatGrid, StatTile } from "@/modules/budget/components/stat-tile";
import { ValueChart } from "@/modules/budget/components/value-chart";
import { BackLink } from "@/components/back-link";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type AssetWithDetails, useAssets } from "@/modules/budget/queries";
import { assetType } from "@/modules/budget/domain/asset-type";
import { chronological, historyRows, isGoodChange } from "@/modules/budget/domain/history";
import {
  isPartlyOwned,
  type Portfolio,
  shareBp,
  sharePercent,
} from "@/modules/budget/domain/portfolio";
import { currentYearMonth, monthLabel } from "@/modules/budget/domain/year-month";
import { assetTypeLine, budgetMessages } from "@/modules/budget/messages";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { NotFoundPage } from "@/pages/not-found";
import { DeleteAssetButton, EditAssetDialog } from "./assets";
import { useAmounts } from "../amounts";
import { AmountsToggle } from "../components/amounts-toggle";

const en = {
  loadFailed: "Could not load this asset. Try reloading.",
  countsAgainst: "Counts against net worth",
  valueNow: "Value now",
  estimatedSince: (month: string) => `estimated since ${month}`,
  atMarket: (date: string) => `at closing prices, ${date}`,
  latestValue: "Latest value",
  vsPrevious: "vs previous recorded month",
  monthsRecorded: "Months recorded",
  latest: (month: string) => `Latest ${month}`,
  trend: "Trend",
  valueHistory: "Development",
  valueHistoryHint:
    "What the whole asset was worth: the values you entered, and between them its prices, estimate or repayment.",
  noValues: "No values recorded yet.",
  enterOne: "Enter one for this month.",
  historyDescription: (name: string) => `${name} value history`,
  recordedValues: "Recorded values",
  month: "Month",
  value: "Value",
  change: "Change",
  yourShare: (share: string, amount: string) =>
    `Your share, ${share} %, is ${amount}. That is what counts in net worth; the figures below are for the whole.`,
};

const no: typeof en = {
  loadFailed: "Kunne ikke hente denne eiendelen. Prøv å laste inn siden på nytt.",
  countsAgainst: "Trekker fra formuen",
  valueNow: "Verdi nå",
  estimatedSince: (month: string) => `estimert siden ${month.toLowerCase()}`,
  atMarket: (date: string) => `etter sluttkurs ${date}`,
  latestValue: "Siste verdi",
  vsPrevious: "mot forrige registrerte måned",
  monthsRecorded: "Måneder registrert",
  latest: (month: string) => `Sist ${month.toLowerCase()}`,
  trend: "Trend",
  valueHistory: "Utvikling",
  valueHistoryHint:
    "Hva hele eiendelen var verdt: verdiene du har skrevet inn, og mellom dem kursene, estimatet eller nedbetalingen.",
  noValues: "Ingen verdier registrert ennå.",
  enterOne: "Fyll inn en for denne måneden.",
  historyDescription: (name: string) => `Verdihistorikk for ${name}`,
  recordedValues: "Registrerte verdier",
  month: "Måned",
  value: "Verdi",
  change: "Endring",
  yourShare: (share: string, amount: string) =>
    `Din andel, ${share} %, er ${amount}. Det er den som teller i formuen; tallene under gjelder hele.`,
};

const messages = { en, no };

export function AssetPage() {
  const { id } = useParams();
  const assets = useAssets();
  const t = useMessages(messages);

  if (assets.isPending) {
    return <Skeleton className="h-96 max-w-5xl" />;
  }

  if (assets.isError) {
    return <p className="text-destructive text-sm">{t.loadFailed}</p>;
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
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { isLiability, seriesSlot } = assetType(asset.type);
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
    <div className="max-w-5xl">
      {/* Edit and delete live here, beside the way back, rather than on the list's rows. */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <BackLink to="/budget/assets" label={common.assets} history className="mb-0" />
        <div className="flex">
          <EditAssetDialog asset={asset} />
          <DeleteAssetButton asset={asset} />
        </div>
      </div>

      <div className="flex items-start gap-4">
        <AssetIcon type={asset.type} size="lg" />
        <div className="min-w-0 flex-1">
          {/* Truncating cuts at the line's edge, so room for the descenders. */}
          <h1 className="-mb-1 truncate pb-1 page-title">{asset.name}</h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            {assetTypeLine(asset, locale)}
            {isLiability && (
              <>
                {" · "}
                <span className="text-bad">{t.countsAgainst}</span>
              </>
            )}
          </p>
        </div>
        <AmountsToggle className="shrink-0" />
      </div>

      {isPartlyOwned(asset) && (
        <p className="text-muted-foreground mt-4 text-sm">
          {t.yourShare(
            sharePercent(shareBp(asset)),
            kr(portfolio.shareOf(asset, currentYearMonth()).ore),
          )}
        </p>
      )}

      <StatGrid className="mt-6">
        {now.source === "market" ? (
          <StatTile
            label={t.valueNow}
            ore={now.ore}
            caption={t.atMarket(
              new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              }).format(Date.parse(`${now.asOf}T00:00:00Z`)),
            )}
            upIsGood={!isLiability}
          />
        ) : now.source === "estimated" && latest ? (
          <StatTile
            label={t.valueNow}
            ore={now.ore}
            delta={now.ore - latest.ore}
            deltaLabel={t.estimatedSince(monthLabel(latest, locale))}
            upIsGood={!isLiability}
          />
        ) : (
          <StatTile
            label={t.latestValue}
            ore={latest?.ore ?? 0}
            delta={latest?.change ?? null}
            deltaLabel={t.vsPrevious}
            upIsGood={!isLiability}
          />
        )}
        <div className="bg-card min-w-0 rounded-card p-4">
          <div className="text-muted-foreground text-[13px]">{t.monthsRecorded}</div>
          <div className="font-heading mt-1 text-xl font-semibold">{values.length}</div>
          {latest && (
            <div className="text-muted-foreground mt-1.5 text-xs">
              {t.latest(monthLabel(latest, locale))}
            </div>
          )}
        </div>
        <div className="bg-card min-w-0 overflow-hidden rounded-card p-4">
          <div className="text-muted-foreground text-[13px]">{t.trend}</div>
          <div className="mt-2">
            <Sparkline values={values.map((value) => value.ore)} color={color} />
          </div>
        </div>
      </StatGrid>

      {(asset.trades ?? []).length === 0 && (
        <div className="mt-4">
          <ValueDialog asset={asset} portfolio={portfolio} />
        </div>
      )}

      <EstimateCard asset={asset} portfolio={portfolio} />
      <LoanCard asset={asset} portfolio={portfolio} />
      {asset.type === "stock" && <Holdings asset={asset} portfolio={portfolio} />}

      <section className="mt-8 border-t pt-6">
        <h2 className="section-title">{t.valueHistory}</h2>
        <p className="text-muted-foreground text-sm">{t.valueHistoryHint}</p>
        {values.length === 0 && (asset.trades ?? []).length === 0 ? (
          <p className="mt-4 text-sm">
            {t.noValues}{" "}
            <Link to="/budget/month" className="underline underline-offset-4">
              {t.enterOne}
            </Link>
          </p>
        ) : (
          <div className="mt-4">
            <ValueChart
              name={asset.name}
              description={t.historyDescription(asset.name)}
              color={color}
              first={portfolio.firstDate([asset])}
              today={portfolio.today}
              valueOn={(date) => portfolio.valueOn(asset, date)}
              upIsGood={!isLiability}
            />
          </div>
        )}
      </section>

      {rows.length > 0 && (
        <section className="mt-8 border-t pt-6">
          <h2 className="mb-3 section-title">{t.recordedValues}</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.month}</TableHead>
                <TableHead className="text-right">{t.value}</TableHead>
                <TableHead className="text-right">{t.change}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const good = isGoodChange(row.change, isLiability);

                return (
                  <TableRow key={`${row.year}-${row.month}`}>
                    <TableCell className="font-medium">
                      <Link
                        to={`/budget/month?year=${row.year}&month=${row.month}`}
                        className="-my-2 block py-2 hover:underline"
                      >
                        {monthLabel(row, locale)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{kr(row.ore)}</TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        good === null ? "text-muted-foreground" : good ? "text-good" : "text-bad",
                      )}
                    >
                      {row.change === null
                        ? "—"
                        : `${row.change > 0 ? "+" : row.change < 0 ? "−" : ""}${kr(Math.abs(row.change))}`}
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

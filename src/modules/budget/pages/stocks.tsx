import { AssetIcon } from "@/modules/budget/components/asset-icon";
import { TrendChart } from "@/modules/budget/components/charts";
import { StatGrid, StatTile } from "@/modules/budget/components/stat-tile";
import { BackLink } from "@/components/back-link";
import { ListRow } from "@/components/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssets } from "@/modules/budget/queries";
import { MINUS_SIGN, type Ore } from "@/modules/budget/domain/money";
import {
  isPartlyOwned,
  type Portfolio,
  shareBp,
  sharePercent,
} from "@/modules/budget/domain/portfolio";
import {
  isStockAccount,
  type StockAccount,
  type StockPosition,
  stockHoldings,
} from "@/modules/budget/domain/stocks";
import { currentYearMonth, monthWindow } from "@/modules/budget/domain/year-month";
import { tickMonthFormat } from "@/modules/budget/messages";
import { type Locale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { NotFoundPage } from "@/pages/not-found";
import { useAmounts } from "../amounts";
import { AmountsToggle } from "../components/amounts-toggle";

/** As on the overview: a design decision, not a setting. */
const CHART_MONTHS = 12;

const en = {
  title: "Stocks & funds",
  overview: "Overview",
  loadFailed: "Could not load your accounts. Try reloading.",
  accounts: (count: number) => `${count} ${count === 1 ? "account" : "accounts"}`,
  valueNow: "Value now",
  atMarket: (date: string) => `at closing prices, ${date}`,
  today: "Today",
  todayCaption: "since the close before",
  noChange: "needs two closes",
  returnLabel: "Return",
  sinceBought: (percent: string) => `${percent} since bought`,
  noReturn: "no trades priced yet",
  development: "Development",
  developmentCaption: (months: number) => `Every account together, last ${months} months`,
  developmentDescription: (months: number) => `Stocks and funds over the last ${months} months`,
  units: (units: string, stock: boolean) => `${units} ${stock ? "shares" : "units"}`,
  todayShort: "today",
  noPrice: "no price yet",
  typedValue: "a value typed for this month",
  noTrades: "no trades entered",
  yourShare: (share: string) => `your share, ${share} %`,
};

const no: typeof en = {
  title: "Aksjer og fond",
  overview: "Oversikt",
  loadFailed: "Kunne ikke hente kontoene dine. Prøv å laste inn siden på nytt.",
  accounts: (count: number) => `${count} ${count === 1 ? "konto" : "kontoer"}`,
  valueNow: "Verdi nå",
  atMarket: (date: string) => `etter sluttkurs ${date}`,
  today: "I dag",
  todayCaption: "siden forrige sluttkurs",
  noChange: "trenger to sluttkurser",
  returnLabel: "Avkastning",
  sinceBought: (percent: string) => `${percent} siden kjøp`,
  noReturn: "ingen handler med kurs ennå",
  development: "Utvikling",
  developmentCaption: (months: number) => `Alle kontoene samlet, siste ${months} måneder`,
  developmentDescription: (months: number) => `Aksjer og fond de siste ${months} månedene`,
  units: (units: string, stock: boolean) => `${units} ${stock ? "aksjer" : "andeler"}`,
  todayShort: "i dag",
  noPrice: "ingen kurs ennå",
  typedValue: "verdi skrevet inn for denne måneden",
  noTrades: "ingen handler lagt inn",
  yourShare: (share: string) => `din andel, ${share} %`,
};

const messages = { en, no };

function intlLocale(locale: Locale): string {
  return locale === "no" ? "nb-NO" : "en-GB";
}

function formatDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(Date.parse(`${date}T00:00:00Z`));
}

/** "+12,3 %", against what the change is measured from; null without a base. */
function percentOf(change: Ore, base: Ore, locale: Locale): string | null {
  if (base <= 0) {
    return null;
  }

  const percent = new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: 1,
  }).format(Math.abs((change / base) * 100));

  return `${sign(change)}${percent} %`;
}

function sign(ore: Ore): string {
  return ore > 0 ? "+" : ore < 0 ? MINUS_SIGN : "";
}

function tone(ore: Ore): string {
  return ore > 0 ? "text-good" : ore < 0 ? "text-bad" : "text-muted-foreground";
}

export function StocksPage() {
  const assets = useAssets();
  const t = useMessages(messages);

  if (assets.isPending) {
    return <Skeleton className="h-96 max-w-3xl" />;
  }

  if (assets.isError) {
    return <p className="text-destructive text-sm">{t.loadFailed}</p>;
  }

  const holdings = stockHoldings(assets.data.portfolio, currentYearMonth());

  return holdings === null ? (
    <NotFoundPage />
  ) : (
    <Stocks portfolio={assets.data.portfolio} holdings={holdings} />
  );
}

function Stocks({
  portfolio,
  holdings,
}: {
  portfolio: Portfolio;
  holdings: NonNullable<ReturnType<typeof stockHoldings>>;
}) {
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const window = monthWindow(currentYearMonth(), CHART_MONTHS);
  const series = portfolio.valueSeries(portfolio.owned().filter(isStockAccount), window);
  const tick = tickMonthFormat(locale);
  const valuations = holdings.accounts.map((account) => account.valuation);
  // The oldest close the value rests on, when every account is priced.
  const asOf = valuations.every((valuation) => valuation.source === "market")
    ? valuations.reduce<string | undefined>(
        (oldest, valuation) =>
          valuation.asOf !== undefined && (oldest === undefined || valuation.asOf < oldest)
            ? valuation.asOf
            : oldest,
        undefined,
      )
    : undefined;
  const { dayChangeOre, returnOre, costOre } = holdings;

  return (
    <div className="max-w-3xl">
      <BackLink to="/budget" label={t.overview} history />

      <div className="flex items-start gap-4">
        <AssetIcon type="stock" size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate page-title">{t.title}</h1>
          <p className="text-muted-foreground text-sm">{t.accounts(holdings.accounts.length)}</p>
        </div>
        <AmountsToggle className="shrink-0" />
      </div>

      <StatGrid className="mt-6">
        <StatTile
          label={t.valueNow}
          ore={holdings.valueOre}
          caption={asOf === undefined ? undefined : t.atMarket(formatDate(asOf, locale))}
        />
        <StatTile
          label={t.today}
          ore={dayChangeOre ?? 0}
          caption={
            dayChangeOre === null ? (
              t.noChange
            ) : (
              <span className={tone(dayChangeOre)}>
                {percentOf(dayChangeOre, holdings.valueOre - dayChangeOre, locale) ??
                  t.todayCaption}
              </span>
            )
          }
        />
        <StatTile
          label={t.returnLabel}
          ore={returnOre ?? 0}
          caption={
            returnOre === null ? (
              t.noReturn
            ) : (
              <span className={tone(returnOre)}>
                {t.sinceBought(percentOf(returnOre, costOre, locale) ?? "")}
              </span>
            )
          }
        />
      </StatGrid>

      <section className="mt-8 border-t pt-5">
        <h2 className="font-medium">{t.development}</h2>
        <p className="text-muted-foreground text-sm">{t.developmentCaption(CHART_MONTHS)}</p>
        <div className="mt-4">
          <TrendChart
            name={t.title}
            description={t.developmentDescription(CHART_MONTHS)}
            color="var(--viz-3)"
            points={window.map((at, index) => ({
              label: tick.format(Date.UTC(at.year, at.month - 1, 1)),
              ore: series[index] ?? null,
            }))}
          />
        </div>
      </section>

      {holdings.accounts.map((account) => (
        <Account key={account.asset.id} account={account} kr={kr} />
      ))}
    </div>
  );
}

function Account({ account, kr }: { account: StockAccount; kr: (ore: Ore) => string }) {
  const t = useMessages(messages);
  const { asset, valuation, positions } = account;
  const notes = [
    isPartlyOwned(asset) ? t.yourShare(sharePercent(shareBp(asset))) : null,
    valuation.source === "recorded" ? t.typedValue : null,
    positions.length === 0 ? t.noTrades : null,
  ].filter((note) => note !== null);

  return (
    <section className="mt-8 border-t pt-2">
      <ListRow
        to={`/budget/assets/${asset.id}`}
        title={<span className="font-medium">{asset.name}</span>}
        meta={notes.length > 0 ? notes.join(" · ") : undefined}
        trailing={
          <Performance
            valueOre={valuation.ore}
            // Against a typed value the positions' return would not add up.
            returnOre={valuation.source === "market" ? account.returnOre : null}
            costOre={account.costOre}
            kr={kr}
          />
        }
      />
      {positions.length > 0 && (
        <div className="divide-y border-t pl-4">
          {positions.map((position) => (
            <Position key={position.instrumentId} position={position} kr={kr} />
          ))}
        </div>
      )}
    </section>
  );
}

function Position({ position, kr }: { position: StockPosition; kr: (ore: Ore) => string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const units = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 4 }).format(
    position.units,
  );
  const { dayChangeOre, valueOre } = position;

  return (
    <ListRow
      title={position.instrument?.name ?? "?"}
      meta={
        <>
          {t.units(units, (position.instrument?.kind ?? "stock") === "stock")}
          {" · "}
          {valueOre === null ? (
            t.noPrice
          ) : dayChangeOre === null ? (
            formatDate(position.priceDate ?? "", locale)
          ) : (
            <span className={tone(dayChangeOre)}>
              {t.todayShort}{" "}
              {percentOf(dayChangeOre, valueOre - dayChangeOre, locale) ??
                `${sign(dayChangeOre)}${kr(Math.abs(dayChangeOre))}`}
            </span>
          )}
        </>
      }
      trailing={
        <Performance
          valueOre={valueOre}
          returnOre={valueOre === null ? null : valueOre - position.costOre}
          costOre={position.costOre}
          kr={kr}
        />
      }
    />
  );
}

/** The value, and under it the return on what was paid, in kroner and per cent. */
function Performance({
  valueOre,
  returnOre,
  costOre,
  kr,
}: {
  valueOre: Ore | null;
  returnOre: Ore | null;
  costOre: Ore;
  kr: (ore: Ore) => string;
}) {
  const { locale } = useLocale();

  if (valueOre === null) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }

  const percent = returnOre === null ? null : percentOf(returnOre, costOre, locale);

  return (
    <span className="shrink-0 text-right">
      <span className="block font-medium tabular-nums">{kr(valueOre)}</span>
      {returnOre !== null && (
        <span className={cn("block text-[13px] tabular-nums", tone(returnOre))}>
          {sign(returnOre)}
          {kr(Math.abs(returnOre))}
          {percent !== null && ` (${percent})`}
        </span>
      )}
    </span>
  );
}

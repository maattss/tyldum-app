import { ChevronLeft, ChevronRight } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { AmountsToggle } from "@/modules/budget/components/amounts-toggle";
import { AssetIcon } from "@/modules/budget/components/asset-icon";
import { MoneyInput } from "@/modules/budget/components/money-input";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { MonthlyFinance } from "@/modules/budget/contract";
import {
  useAssets,
  useFinances,
  useSaveCashFlow,
  useSaveMonthValues,
} from "@/modules/budget/queries";
import type { Valuation } from "@/modules/budget/domain/estimate";
import { formatNumber, MINUS_SIGN, type Ore } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import {
  applyShare,
  type Portfolio,
  type PortfolioAsset,
  recordedValueIn,
  shareBp,
} from "@/modules/budget/domain/portfolio";
import {
  addMonths,
  currentYearMonth,
  isRealMonth,
  monthKey,
  monthLabel,
  type YearMonth,
} from "@/modules/budget/domain/year-month";
import {
  type CashFlowDraft,
  draftOre,
  readCashFlow,
  readMonthValues,
} from "@/modules/budget/forms/month";
import { useAmounts } from "@/modules/budget/amounts";
import { assetTypeLine, budgetMessages, localizeError } from "@/modules/budget/messages";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

const en = {
  title: "Month",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  cashFlow: "Cash flow",
  assetValues: "Asset values",
  assetValuesHint:
    "What each asset was worth this month. A faded ≈ figure is what the budget assumes if you leave a field empty: your last value, or its automatic estimate. It is not saved. Enter the whole asset's value even where you own a share; totals count your share.",
  noAssets: "No assets yet.",
  addOneFirst: "Add one first.",
  savedLabel: "Saved:",
  netWorthLabel: "Net worth:",
  valuesSaved: "Values saved",
  saveValues: "Save values",
  valueOf: (name: string) => `Value of ${name} this month`,
  loadFailed: "Could not load this. Try reloading the page.",
};

const no: typeof en = {
  title: "Måned",
  previousMonth: "Forrige måned",
  nextMonth: "Neste måned",
  cashFlow: "Kontantstrøm",
  assetValues: "Verdier",
  assetValuesHint:
    "Hva hver eiendel var verdt denne måneden. Et svakt ≈-tall er det budsjettet regner med hvis du lar feltet stå tomt: siste verdi, eller det automatiske estimatet. Det blir ikke lagret. Skriv verdien av hele eiendelen også der du eier en andel; summene teller din andel.",
  noAssets: "Ingen eiendeler ennå.",
  addOneFirst: "Legg til en først.",
  savedLabel: "Spart:",
  netWorthLabel: "Formue:",
  valuesSaved: "Verdiene er lagret",
  saveValues: "Lagre verdier",
  valueOf: (name: string) => `Verdien av ${name} denne måneden`,
  loadFailed: "Kunne ikke hente dette. Prøv å laste inn siden på nytt.",
};

const messages = { en, no };

/**
 * The month from ?year=&month=, or the current month if they are missing or nonsense.
 *
 * The address bar is user input. ?month=99 once overflowed into a different year.
 */
function useMonthFromUrl(): YearMonth {
  const [params] = useSearchParams();
  const at = { year: Number(params.get("year")), month: Number(params.get("month")) };

  return isRealMonth(at) ? at : currentYearMonth();
}

function monthHref(at: YearMonth): string {
  return `/budget/month?year=${at.year}&month=${at.month}`;
}

export function MonthPage() {
  const at = useMonthFromUrl();
  const finances = useFinances();
  const assets = useAssets();
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title}>
        <AmountsToggle />
      </PageHeader>

      <nav className="mb-8 flex items-center gap-4" aria-label={t.title}>
        <Button asChild variant="outline" size="icon" aria-label={t.previousMonth}>
          <Link to={monthHref(addMonths(at, -1))}>
            <ChevronLeft />
          </Link>
        </Button>
        <h2 className="min-w-40 text-center text-lg font-medium">{monthLabel(at, locale)}</h2>
        <Button asChild variant="outline" size="icon" aria-label={t.nextMonth}>
          <Link to={monthHref(addMonths(at, 1))}>
            <ChevronRight />
          </Link>
        </Button>
      </nav>

      <section className="max-w-md">
        <h2 className="mb-4 font-medium">{t.cashFlow}</h2>
        {finances.isPending ? (
          <Skeleton className="h-40" />
        ) : finances.isError ? (
          <LoadError />
        ) : (
          // A fresh form per month, so nothing typed carries over to a different month.
          <CashFlowForm
            key={monthKey(at)}
            at={at}
            saved={finances.data.find((row) => monthKey(row) === monthKey(at))}
          />
        )}
      </section>

      <section className="mt-12">
        <h2 className="font-medium">{t.assetValues}</h2>
        <p className="text-muted-foreground mb-4 text-sm">{t.assetValuesHint}</p>
        {assets.isPending ? (
          <Skeleton className="h-40" />
        ) : assets.isError ? (
          <LoadError />
        ) : assets.data.assets.length === 0 ? (
          <p className="text-sm">
            {t.noAssets}{" "}
            <Link to="/budget/assets" className="underline underline-offset-4">
              {t.addOneFirst}
            </Link>
          </p>
        ) : (
          <AssetValuesForm
            key={`${monthKey(at)}:${assets.data.assets.map((asset) => asset.id).join(",")}`}
            at={at}
            assets={assets.data.assets}
            portfolio={assets.data.portfolio}
          />
        )}
      </section>
    </div>
  );
}

function CashFlowForm({ at, saved }: { at: YearMonth; saved: MonthlyFinance | undefined }) {
  const [draft, setDraft] = useState<CashFlowDraft>(() => ({
    income: toInputValue(saved?.incomeOre ?? null),
    spending: toInputValue(saved?.spendingOre ?? null),
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof CashFlowDraft, string>>>({});
  const save = useSaveCashFlow(at);
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  const savings = draftOre(draft.income) - draftOre(draft.spending);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readCashFlow(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    save.mutate(result.input, {
      onSuccess: () => toast.success(common.savedToast),
      onError: () => toast.error(common.saveFailed),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {(["income", "spending"] as const).map((field) => (
        <div key={field} className="space-y-2">
          <Label htmlFor={field}>{common[field]}</Label>
          <MoneyInput
            id={field}
            value={draft[field]}
            onValueChange={(value) => setDraft((current) => ({ ...current, [field]: value }))}
            aria-invalid={errors[field] !== undefined}
            aria-describedby={errors[field] ? `${field}-error` : undefined}
          />
          <FieldError id={`${field}-error`} message={errors[field]} />
        </div>
      ))}

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm">
          {t.savedLabel} <Amount ore={savings} />
        </p>
        <Button type="submit" disabled={save.isPending}>
          {common.save}
        </Button>
      </div>
    </form>
  );
}

function AssetValuesForm({
  at,
  assets,
  portfolio,
}: {
  at: YearMonth;
  assets: PortfolioAsset[];
  portfolio: Portfolio;
}) {
  // Prefilled with what was recorded for this month only, never a carried-forward value:
  // saving would write a figure the user never typed back as though they had.
  const [drafts, setDrafts] = useState<Record<number, string>>(() =>
    Object.fromEntries(assets.map((asset) => [asset.id, toInputValue(recordedValueIn(asset, at))])),
  );
  const [errors, setErrors] = useState<Record<number, string>>({});
  const save = useSaveMonthValues(at);
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { kr } = useAmounts();

  // Values are typed for the whole asset; totals and net worth count the user's share.
  const totalOf = (group: PortfolioAsset[]): Ore =>
    group.reduce(
      (total, asset) => total + applyShare(draftOre(drafts[asset.id]), shareBp(asset)),
      0,
    );

  // Grouped because what you own and what you owe pull net worth in opposite directions;
  // one alphabetical list would put a mortgage next to the flat it cancels out.
  const sections = [
    { heading: common.assets, group: portfolio.owned(), sign: "" },
    { heading: common.liabilities, group: portfolio.owed(), sign: MINUS_SIGN },
  ].filter((section) => section.group.length > 0);

  const netWorth = totalOf(portfolio.owned()) - totalOf(portfolio.owed());

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readMonthValues(
      assets.map((asset) => asset.id),
      drafts,
    );

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    save.mutate(result.input, {
      onSuccess: () => toast.success(t.valuesSaved),
      onError: () => toast.error(common.saveFailed),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {sections.map(({ heading, group, sign }) => (
        <div key={heading}>
          <h3 className="mb-2 text-sm font-medium">{heading}</h3>
          <div className="bg-card divide-y overflow-hidden rounded-[20px]">
            {group.map((asset) => (
              // Stacked on a phone, side by side from sm up, so the field gets the whole
              // width when there is none to spare.
              <div
                key={asset.id}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <AssetIcon type={asset.type} size="sm" />
                  <div className="min-w-0">
                    <Link
                      to={`/budget/assets/${asset.id}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {asset.name}
                    </Link>
                    <div className="text-muted-foreground text-sm">
                      {assetTypeLine(asset, locale)}
                    </div>
                  </div>
                </div>
                <div className="sm:w-44">
                  <MoneyInput
                    value={drafts[asset.id] ?? ""}
                    onValueChange={(value) =>
                      setDrafts((current) => ({ ...current, [asset.id]: value }))
                    }
                    // What the budget assumes for an empty field, shown but never saved.
                    placeholder={assumedPlaceholder(portfolio.valuationOf(asset, at))}
                    aria-label={t.valueOf(asset.name)}
                    aria-invalid={errors[asset.id] !== undefined}
                  />
                  <FieldError message={errors[asset.id]} />
                </div>
              </div>
            ))}
            <div className="bg-muted/50 flex items-baseline justify-between px-4 py-3 text-sm">
              <span>{common.total}</span>
              <span className="font-medium tabular-nums">
                {sign}
                {kr(totalOf(group))}
              </span>
            </div>
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          {t.netWorthLabel} <Amount ore={netWorth} />
        </p>
        <Button type="submit" disabled={save.isPending}>
          {t.saveValues}
        </Button>
      </div>
    </form>
  );
}

/**
 * The figure the budget uses for a month the user left empty: the last value carried forward,
 * or an estimate. Shown faded in the empty field so the user can see it, but as a
 * placeholder it is never submitted, so leaving the field empty still records nothing.
 */
function assumedPlaceholder(valuation: Valuation): string | undefined {
  return valuation.source === "carried" ||
    valuation.source === "estimated" ||
    valuation.source === "market"
    ? `≈ ${formatNumber(valuation.ore)}`
    : undefined;
}

/** An amount, in the warning colour when negative. */
function Amount({ ore }: { ore: Ore }) {
  const { kr } = useAmounts();

  return (
    <span className={cn("font-medium tabular-nums", ore < 0 && "text-destructive")}>{kr(ore)}</span>
  );
}

function FieldError({ id, message }: { id?: string; message: string | undefined }) {
  const { locale } = useLocale();

  return message === undefined ? null : (
    <p id={id} className="text-destructive mt-1 text-sm">
      {localizeError(message, locale)}
    </p>
  );
}

function LoadError() {
  const t = useMessages(messages);

  return <p className="text-destructive text-sm">{t.loadFailed}</p>;
}

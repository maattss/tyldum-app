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
  useBudgetItems,
  useFinances,
  useRentals,
  useSaveCashFlow,
  useSaveMonthValues,
} from "@/modules/budget/queries";
import {
  type BudgetItem,
  isDueIn,
  type MonthPlan,
  planFor,
} from "@/modules/budget/domain/budget-items";
import type { Valuation } from "@/modules/budget/domain/estimate";
import { householdItems } from "@/modules/budget/domain/rental";
import { formatNumber, MINUS_SIGN, type Ore } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import {
  applyShare,
  automaticSetup,
  isAutomatic,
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
  type Edits,
  readCashFlow,
  readMonthValues,
  withEdit,
  withoutSaved,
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
  budget: "Budget",
  budgetHint:
    "This month's fixed items against what you recorded. Budgeted spending is the fixed costs plus what is free to spend, so all but the planned saving.",
  noItems: "No fixed items yet.",
  addItems: "Add them.",
  editItems: "Fixed items →",
  planned: "Budget",
  actual: "Actual",
  notRecorded: "–",
  fixedCostsFree: (costs: string, free: string) => `Fixed costs ${costs}, free to spend ${free}.`,
  dueThisMonth: (bills: string) => `Due this month: ${bills}.`,
  assetValues: "Asset values",
  assetValuesHint:
    "Shares and funds, loans with their terms and homes or cars with an estimate keep themselves up to date; override one on its own page. Enter the rest when they change: an empty field keeps the last value, shown faded, and saves nothing. Enter the whole asset's value even where you own a share; totals count your share.",
  noAssets: "No assets yet.",
  addOneFirst: "Add one first.",
  savedLabel: "Saved:",
  netWorthLabel: "Net worth:",
  valuesSaved: "Values saved",
  saveValues: "Save values",
  valueOf: (name: string) => `Value of ${name} this month`,
  sourceMarket: (date: string) => `from the holdings, prices of ${date}`,
  sourceLoan: "paid down by its terms",
  sourceEstimate: "estimated",
  sourceRecorded: "overridden this month",
  sourceCarried: "last value",
  setUpEstimate: "Turn on the estimate",
  setUpLoan: "Add the repayment plan",
  loadFailed: "Could not load this. Try reloading the page.",
  prefilled: "Filled in from the budget. Change what was different this month, then confirm.",
  confirm: "Confirm month",
  notPrefilled:
    "Could not load everything in the budget, so nothing is filled in. Reload the page, or type the amounts.",
};

const no: typeof en = {
  title: "Måned",
  previousMonth: "Forrige måned",
  nextMonth: "Neste måned",
  cashFlow: "Kontantstrøm",
  budget: "Budsjett",
  budgetHint:
    "Månedens faste poster mot det du har registrert. Budsjetterte utgifter er de faste kostnadene pluss det som er fritt å bruke, altså alt utenom planlagt sparing.",
  noItems: "Ingen faste poster ennå.",
  addItems: "Legg dem til.",
  editItems: "Faste poster →",
  planned: "Budsjett",
  actual: "Faktisk",
  notRecorded: "–",
  fixedCostsFree: (costs: string, free: string) =>
    `Faste kostnader ${costs}, fritt å bruke ${free}.`,
  dueThisMonth: (bills: string) => `Forfaller denne måneden: ${bills}.`,
  assetValues: "Verdier",
  assetValuesHint:
    "Aksjer og fond, lån med nedbetalingsplan og bolig eller bil med estimat holder seg oppdatert selv; overstyr dem på eiendelens side. Fyll inn resten når de endrer seg: et tomt felt beholder siste verdi, vist svakt, og lagrer ingenting. Skriv verdien av hele eiendelen også der du eier en andel; summene teller din andel.",
  noAssets: "Ingen eiendeler ennå.",
  addOneFirst: "Legg til en først.",
  savedLabel: "Spart:",
  netWorthLabel: "Formue:",
  valuesSaved: "Verdiene er lagret",
  saveValues: "Lagre verdier",
  valueOf: (name: string) => `Verdien av ${name} denne måneden`,
  sourceMarket: (date: string) => `fra beholdningen, kurs ${date}`,
  sourceLoan: "nedbetalt etter planen",
  sourceEstimate: "estimert",
  sourceRecorded: "overstyrt denne måneden",
  sourceCarried: "siste verdi",
  setUpEstimate: "Slå på estimat",
  setUpLoan: "Legg inn nedbetalingsplan",
  loadFailed: "Kunne ikke hente dette. Prøv å laste inn siden på nytt.",
  prefilled: "Fylt inn fra budsjettet. Endre det som var annerledes denne måneden, og bekreft.",
  confirm: "Bekreft måneden",
  notPrefilled:
    "Kunne ikke hente hele budsjettet, så ingenting er fylt inn. Last inn siden på nytt, eller skriv inn beløpene.",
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
  const items = useBudgetItems();
  const rentals = useRentals();
  const assets = useAssets();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const loading = finances.isPending || items.isPending || assets.isPending || rentals.isPending;
  // The month's budget, or null without everything it is built from: a loan's term or a
  // rental's empty month left out would make a wrong figure that looks right.
  const month =
    items.data && assets.data && rentals.data
      ? householdItems(items.data, assets.data.portfolio, rentals.data.events, at)
      : null;

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title}>
        <AmountsToggle />
      </PageHeader>

      <nav className="mb-8 flex max-w-md items-center justify-between gap-4" aria-label={t.title}>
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

      {/* Side by side from lg up, where the column is wide enough for both. */}
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-10">
        <section className="max-w-md lg:max-w-none">
          <h2 className="mb-4 section-title">{t.cashFlow}</h2>
          {/* Everything the budget is built from, so the filled-in figures are whole. */}
          {loading ? (
            <Skeleton className="h-40" />
          ) : finances.isError ? (
            <LoadError />
          ) : (
            // A fresh form per month, so nothing typed carries over to a different month.
            <CashFlowForm
              key={monthKey(at)}
              at={at}
              saved={finances.data.find((row) => monthKey(row) === monthKey(at))}
              plan={month && planFor(month, at)}
              refreshing={
                finances.isFetching || items.isFetching || assets.isFetching || rentals.isFetching
              }
            />
          )}
        </section>

        <section className="max-w-md lg:max-w-none">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="section-title">{t.budget}</h2>
            <Link
              to="/budget/items"
              className="text-highlight text-sm underline-offset-4 hover:underline"
            >
              {t.editItems}
            </Link>
          </div>
          <p className="text-muted-foreground mb-4 text-sm">{t.budgetHint}</p>
          {loading ? (
            <Skeleton className="h-32" />
          ) : month === null || finances.isError ? (
            <LoadError />
          ) : items.data?.length === 0 &&
            !assets.data?.portfolio.owed().some((asset) => asset.loan) ? (
            <p className="text-sm">
              {t.noItems}{" "}
              <Link to="/budget/items" className="underline underline-offset-4">
                {t.addItems}
              </Link>
            </p>
          ) : (
            <BudgetAgainstActual
              at={at}
              // With each loan's term, and the rentals' empty months and one-off costs.
              items={month}
              saved={finances.data.find((row) => monthKey(row) === monthKey(at))}
            />
          )}
        </section>
      </div>

      <section className="mt-12">
        <h2 className="section-title">{t.assetValues}</h2>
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

/**
 * Income and spending for the month. A month not yet recorded starts filled in from the
 * budget (income from the fixed items, spending as all but the planned saving), marked as
 * such, so closing an ordinary month is one tap: only what differed needs typing.
 */
function CashFlowForm({
  at,
  saved,
  plan,
  refreshing,
}: {
  at: YearMonth;
  saved: MonthlyFinance | undefined;
  plan: MonthPlan | null;
  /** Fresh answers are on their way, and what shows may be the phone's older copy. */
  refreshing: boolean;
}) {
  const prefilled = saved === undefined && plan !== null && plan.income > 0;
  const base: CashFlowDraft = prefilled
    ? { income: toInputValue(plan.income), spending: toInputValue(plan.income - plan.saving) }
    : {
        income: toInputValue(saved?.incomeOre ?? null),
        spending: toInputValue(saved?.spendingOre ?? null),
      };
  // Only what was typed is kept; the rest follows what is saved (see Edits).
  const [edits, setEdits] = useState<Edits<keyof CashFlowDraft>>({});
  const draft: CashFlowDraft = { ...base, ...edits };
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
      onSuccess: () => {
        setEdits((current) => withoutSaved(current, edits));
        toast.success(common.savedToast);
      },
      onError: () => toast.error(common.saveFailed),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {prefilled && (
        <p className="border-highlight/40 bg-highlight/5 rounded-xl border px-3 py-2.5 text-sm">
          {t.prefilled}
        </p>
      )}
      {saved === undefined && plan === null && (
        <p className="text-destructive text-sm">{t.notPrefilled}</p>
      )}
      {(["income", "spending"] as const).map((field) => (
        <div key={field} className="space-y-2">
          <Label htmlFor={field}>{common[field]}</Label>
          <MoneyInput
            id={field}
            value={draft[field]}
            onValueChange={(value) =>
              setEdits((current) => withEdit(current, field, value, base[field]))
            }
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
        {/* Both amounts are sent, so not before the fresh ones are in: the month may have been
            confirmed or changed on another device. */}
        <Button type="submit" pending={save.isPending} disabled={refreshing}>
          {prefilled ? t.confirm : common.save}
        </Button>
      </div>
    </form>
  );
}

/**
 * The month's budget beside what was recorded: income, spending and saved. Spending is
 * budgeted as everything but the planned saving, since what is free to spend is meant to
 * be spent; saving more than planned is the good kind of miss.
 */
function BudgetAgainstActual({
  at,
  items,
  saved,
}: {
  at: YearMonth;
  items: BudgetItem[];
  saved: MonthlyFinance | undefined;
}) {
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { kr } = useAmounts();
  const plan = planFor(items, at);
  const irregular = items.filter((item) => item.cadence !== "monthly" && isDueIn(item, at));
  const rows: { label: string; planned: Ore; actual: Ore | null; worse: boolean }[] = [
    {
      label: common.income,
      planned: plan.income,
      actual: saved?.incomeOre ?? null,
      worse: saved !== undefined && saved.incomeOre < plan.income,
    },
    {
      label: common.spending,
      planned: plan.income - plan.saving,
      actual: saved?.spendingOre ?? null,
      worse: saved !== undefined && saved.spendingOre > plan.income - plan.saving,
    },
    {
      label: common.saved,
      planned: plan.saving,
      actual: saved === undefined ? null : saved.incomeOre - saved.spendingOre,
      worse: saved !== undefined && saved.incomeOre - saved.spendingOre < plan.saving,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="bg-card overflow-hidden rounded-card text-sm">
        <div className="text-muted-foreground grid grid-cols-[1fr_auto_auto] gap-x-6 px-4 pt-3 pb-1 text-xs">
          <span />
          <span className="w-24 text-right">{t.planned}</span>
          <span className="w-24 text-right">{t.actual}</span>
        </div>
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-6 px-4 py-2.5"
          >
            <span>{row.label}</span>
            <span className="w-24 text-right tabular-nums">{kr(row.planned)}</span>
            <span
              className={cn(
                "w-24 text-right font-medium tabular-nums",
                row.worse && "text-destructive",
              )}
            >
              {row.actual === null ? t.notRecorded : kr(row.actual)}
            </span>
          </div>
        ))}
      </div>
      <p className="text-muted-foreground text-sm">
        {t.fixedCostsFree(kr(plan.costs), kr(plan.free))}
        {irregular.length > 0 &&
          ` ${t.dueThisMonth(irregular.map((item) => `${item.name} ${kr(item.amountOre)}`).join(", "))}`}
      </p>
    </div>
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
  // Only the assets that do not keep themselves up to date are asked for.
  const typed = assets.filter((asset) => !isAutomatic(asset));
  // Shows what was recorded for this month only, never a carried-forward value:
  // saving would write a figure the user never typed back as though they had.
  const savedText = (asset: PortfolioAsset) => toInputValue(recordedValueIn(asset, at));
  // Only what was typed is kept, and sent; the rest follows what is saved (see Edits).
  const [edits, setEdits] = useState<Edits<number>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});
  const save = useSaveMonthValues(at);
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { kr } = useAmounts();

  // What each asset counts for this month as the form stands: the value typed, or else
  // what the budget assumes. Typed for the whole asset; totals count the user's share.
  const shareOf = (asset: PortfolioAsset): Ore => {
    const draft = edits[asset.id] ?? savedText(asset);

    return draft.trim() === ""
      ? portfolio.shareOf(asset, at).ore
      : applyShare(draftOre(draft), shareBp(asset));
  };
  const totalOf = (group: PortfolioAsset[]): Ore =>
    group.reduce((total, asset) => total + shareOf(asset), 0);

  // Grouped because what you own and what you owe pull net worth in opposite directions;
  // one alphabetical list would put a mortgage next to the flat it cancels out.
  const sections = [
    { heading: common.assets, group: portfolio.owned(), sign: "" },
    { heading: common.liabilities, group: portfolio.owed(), sign: MINUS_SIGN },
  ].filter((section) => section.group.length > 0);

  const netWorth = totalOf(portfolio.owned()) - totalOf(portfolio.owed());

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readMonthValues(edits);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    save.mutate(result.input, {
      onSuccess: () => {
        setEdits((current) => withoutSaved(current, edits));
        toast.success(t.valuesSaved);
      },
      onError: () => toast.error(common.saveFailed),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {sections.map(({ heading, group, sign }) => (
        <div key={heading}>
          <h3 className="mb-2 text-sm font-medium">{heading}</h3>
          <div className="bg-card divide-y overflow-hidden rounded-card">
            {group.map((asset) => {
              const automatic = isAutomatic(asset);
              const setup = automaticSetup(asset);

              return (
                // Stacked on a phone, side by side from sm up, so the field gets the whole
                // width when there is none to spare. An automatic asset keeps one line.
                <div
                  key={asset.id}
                  className={cn(
                    "flex gap-2 p-4",
                    automatic
                      ? "items-center gap-4"
                      : "flex-col sm:flex-row sm:items-center sm:gap-4",
                  )}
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
                        {automatic
                          ? sourceLine(asset, portfolio.valuationOf(asset, at), t, locale)
                          : assetTypeLine(asset, locale)}
                      </div>
                    </div>
                  </div>
                  {automatic ? (
                    <span className="shrink-0 font-medium tabular-nums">
                      {kr(portfolio.valuationOf(asset, at).ore)}
                    </span>
                  ) : (
                    <div className="sm:w-44">
                      <MoneyInput
                        value={edits[asset.id] ?? savedText(asset)}
                        onValueChange={(value) =>
                          setEdits((current) =>
                            withEdit(current, asset.id, value, savedText(asset)),
                          )
                        }
                        // What the budget assumes for an empty field, shown but never saved.
                        placeholder={assumedPlaceholder(portfolio.valuationOf(asset, at))}
                        aria-label={t.valueOf(asset.name)}
                        aria-invalid={errors[asset.id] !== undefined}
                      />
                      <FieldError message={errors[asset.id]} />
                      {setup && (
                        <Link
                          to={`/budget/assets/${asset.id}#${setup}`}
                          className="text-muted-foreground hover:text-foreground mt-1 inline-flex min-h-11 items-center text-[13px] underline underline-offset-4 sm:min-h-0"
                        >
                          {setup === "estimate" ? t.setUpEstimate : t.setUpLoan}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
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
        {typed.length > 0 && (
          <Button type="submit" pending={save.isPending}>
            {t.saveValues}
          </Button>
        )}
      </div>
    </form>
  );
}

/** Where an automatic asset's value this month comes from. */
function sourceLine(
  asset: PortfolioAsset,
  valuation: Valuation,
  t: typeof en,
  locale: string,
): string {
  switch (valuation.source) {
    case "market":
      return t.sourceMarket(
        new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }).format(Date.parse(`${valuation.asOf ?? ""}T00:00:00Z`)),
      );
    case "estimated":
      return asset.loan ? t.sourceLoan : t.sourceEstimate;
    case "recorded":
      return t.sourceRecorded;
    default:
      return t.sourceCarried;
  }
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

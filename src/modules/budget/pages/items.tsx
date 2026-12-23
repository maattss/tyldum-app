import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Chips } from "@/components/chips";
import { PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { type Locale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "@/modules/budget/amounts";
import { AmountsToggle } from "@/modules/budget/components/amounts-toggle";
import { MoneyInput } from "@/modules/budget/components/money-input";
import { StatGrid, StatTile } from "@/modules/budget/components/stat-tile";
import {
  averagePlan,
  loanItems,
  type BudgetItem,
  type Cadence,
  COST_CATEGORIES,
  type CostCategory,
  forecast,
  type ItemKind,
  monthlyShare,
  netPay,
  ordinaryNetPay,
  sortItems,
} from "@/modules/budget/domain/budget-items";
import type { Ore } from "@/modules/budget/domain/money";
import type { Portfolio } from "@/modules/budget/domain/portfolio";
import { type RentalEvent, withRentalEvents } from "@/modules/budget/domain/rental";
import {
  currentYearMonth,
  monthKey,
  monthLabel,
  type YearMonth,
} from "@/modules/budget/domain/year-month";
import {
  draftOf,
  emptyDraft,
  type ItemDraft,
  type ItemErrors,
  payslipPreview,
  readItem,
  usesPayslip,
} from "@/modules/budget/forms/item";
import { budgetMessages, localizeError } from "@/modules/budget/messages";
import {
  useAssets,
  useBudgetItems,
  useRentals,
  useCreateItem,
  useDeleteItem,
  useUpdateItem,
} from "@/modules/budget/queries";

/** How many months the forecast looks ahead, this one included. */
const FORECAST_MONTHS = 12;

const en = {
  title: "Fixed items",
  intro:
    "What comes in, goes out and is put aside every month, quarter or year. The month page compares each month with what you actually recorded.",
  totalsFailed:
    "Could not load the loans, so the totals and the coming months are left out. Reload the page.",
  forecastFailed: "Could not load the rentals, so the coming months are left out. Reload the page.",
  loadFailed: "Could not load your fixed items. Try reloading.",
  empty: "No fixed items yet. Start with your pay, then the bills that come every month.",
  perMonth: "per month on average",
  fixedCosts: "Fixed costs",
  free: "Free to spend",
  freeCaption: (saving: string) => `after ${saving} in planned saving`,
  kinds: { income: "Income", cost: "Costs", saving: "Saving" } satisfies Record<ItemKind, string>,
  kind: { income: "Income", cost: "Cost", saving: "Saving" } satisfies Record<ItemKind, string>,
  categories: {
    housing: "Housing",
    food: "Food",
    transport: "Transport",
    insurance: "Insurance",
    subscriptions: "Subscriptions",
    loans: "Loans",
    other: "Other",
  } satisfies Record<CostCategory, string>,
  cadences: {
    monthly: "Monthly",
    quarterly: "Every 3 months",
    yearly: "Yearly",
  } satisfies Record<Cadence, string>,
  from: (month: string) => `from ${month}`,
  until: (month: string) => `until ${month}`,
  ended: (month: string) => `ended ${month}`,
  aMonth: (amount: string) => `≈ ${amount} a month`,
  nextMonths: "The next 12 months",
  nextMonthsCaption:
    "Free to spend each month, with the bills that do not come every month where they fall.",
  add: "Add item",
  addTitle: "New fixed item",
  editNamed: (name: string) => `Edit ${name}`,
  editTitle: "Edit fixed item",
  formHint: "The amount is what is paid or received each time.",
  name: "Name",
  whatKind: "Kind",
  category: "Category",
  chooseCategory: "Choose a category",
  amount: "Amount",
  howOften: "How often",
  start: "First month",
  end: "Last month",
  endHint: "Leave empty while it runs on.",
  source: "Amount",
  sources: { amount: "Net amount", payslip: "From payslip" },
  gross: "Pay before tax, a month",
  benefits: "Benefits in kind (taxed, not paid out)",
  tax: "Tax",
  taxKinds: { table: "Table", percent: "Percentage" },
  taxHints: {
    table: "The tax on an ordinary month's payslip. Half is withheld in December.",
    percent: "Of pay plus benefits in kind, the same every month.",
  },
  taxAmount: "Tax withheld, an ordinary month",
  taxRate: "Tax rate",
  deductions: "Deductions after tax (pension, union)",
  net: "Paid out a month",
  netDecember: "In December, with half tax",
  netPending: "Fill in pay and tax to see what is paid out.",
  ofGross: (gross: string) => `of ${gross} before tax`,
  loanParts: { interest: "Interest and fees", principal: "Principal" },
  fromLoanTerms: "this month, from the loan's terms",
  belongsTo: "Belongs to",
  household: "The household",
  rentalNamed: (name: string) => `Rental: ${name}`,
  added: (name: string) => `Added ${name}`,
  addFailed: "Could not add it. Try again.",
  deleteNamed: (name: string) => `Delete ${name}`,
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody:
    "It goes from every month's budget, past months too. To stop it from a month on, set its last month instead.",
  deleted: (name: string) => `Deleted ${name}`,
  deleteFailed: "Could not delete it. Try again.",
  delete: "Delete",
};

const no: typeof en = {
  title: "Faste poster",
  intro:
    "Det som kommer inn, går ut og settes av hver måned, hvert kvartal eller hvert år. Månedssiden sammenligner hver måned med det du faktisk har registrert.",
  totalsFailed:
    "Kunne ikke hente lånene, så summene og månedene framover vises ikke. Last siden på nytt.",
  forecastFailed: "Kunne ikke hente utleien, så månedene framover vises ikke. Last siden på nytt.",
  loadFailed: "Kunne ikke hente de faste postene. Prøv å laste inn siden på nytt.",
  empty: "Ingen faste poster ennå. Begynn med lønnen, så regningene som kommer hver måned.",
  perMonth: "per måned i snitt",
  fixedCosts: "Faste kostnader",
  free: "Fritt å bruke",
  freeCaption: (saving: string) => `etter ${saving} i planlagt sparing`,
  kinds: { income: "Inntekter", cost: "Kostnader", saving: "Sparing" },
  kind: { income: "Inntekt", cost: "Kostnad", saving: "Sparing" },
  categories: {
    housing: "Bolig",
    food: "Mat",
    transport: "Transport",
    insurance: "Forsikring",
    subscriptions: "Abonnementer",
    loans: "Lån",
    other: "Annet",
  },
  cadences: { monthly: "Hver måned", quarterly: "Hver 3. måned", yearly: "Hvert år" },
  from: (month: string) => `fra ${month}`,
  until: (month: string) => `til ${month}`,
  ended: (month: string) => `sluttet ${month}`,
  aMonth: (amount: string) => `≈ ${amount} i måneden`,
  nextMonths: "De neste 12 månedene",
  nextMonthsCaption:
    "Fritt å bruke hver måned, med regningene som ikke kommer hver måned der de faller.",
  add: "Legg til post",
  addTitle: "Ny fast post",
  editNamed: (name: string) => `Rediger ${name}`,
  editTitle: "Rediger fast post",
  formHint: "Beløpet er det som betales eller kommer inn hver gang.",
  name: "Navn",
  whatKind: "Type",
  category: "Kategori",
  chooseCategory: "Velg en kategori",
  amount: "Beløp",
  howOften: "Hvor ofte",
  start: "Første måned",
  end: "Siste måned",
  endHint: "La stå tom så lenge den løper.",
  source: "Beløp",
  sources: { amount: "Netto beløp", payslip: "Fra lønnsslipp" },
  gross: "Lønn før skatt, per måned",
  benefits: "Naturalytelser (skattes, betales ikke ut)",
  tax: "Skatt",
  taxKinds: { table: "Tabelltrekk", percent: "Prosenttrekk" },
  taxHints: {
    table: "Skattetrekket på lønnsslippen en vanlig måned. I desember trekkes halv skatt.",
    percent: "Av lønn pluss naturalytelser, likt hver måned.",
  },
  taxAmount: "Skattetrekk, en vanlig måned",
  taxRate: "Skatteprosent",
  deductions: "Trekk etter skatt (pensjon, fagforening)",
  net: "Utbetalt per måned",
  netDecember: "I desember, med halv skatt",
  netPending: "Fyll inn lønn og skatt for å se hva som blir utbetalt.",
  ofGross: (gross: string) => `av ${gross} før skatt`,
  loanParts: { interest: "Renter og gebyr", principal: "Avdrag" },
  fromLoanTerms: "denne måneden, fra lånevilkårene",
  belongsTo: "Hører til",
  household: "Husholdningen",
  rentalNamed: (name: string) => `Utleie: ${name}`,
  added: (name: string) => `La til ${name}`,
  addFailed: "Kunne ikke legge den til. Prøv igjen.",
  deleteNamed: (name: string) => `Slett ${name}`,
  deleteTitle: (name: string) => `Slette ${name}?`,
  deleteBody:
    "Den forsvinner fra budsjettet for alle måneder, også de som har vært. For å stoppe den fra en måned av, sett heller siste måned.",
  deleted: (name: string) => `Slettet ${name}`,
  deleteFailed: "Kunne ikke slette den. Prøv igjen.",
  delete: "Slett",
};

const messages = { en, no };

export function ItemsPage() {
  const items = useBudgetItems();
  // For the loans with terms, whose monthly term the budget works out from their balance.
  // Without them the entered items are listed, but not summed up: the totals would leave
  // out the loans.
  const assets = useAssets();
  const portfolio = assets.data?.portfolio ?? null;
  // Empty months and one-off costs in a rental change the months they fall in.
  const rentals = useRentals();
  const t = useMessages(messages);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title}>
        <div className="flex gap-2">
          <AmountsToggle />
          <ItemDialog />
        </div>
      </PageHeader>
      <p className="text-muted-foreground -mt-2 mb-6 text-sm">{t.intro}</p>

      {items.isPending || assets.isPending ? (
        <Skeleton className="h-64" />
      ) : items.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : items.data.length === 0 &&
        (portfolio === null || loanItems(portfolio, currentYearMonth()).length === 0) ? (
        <p className="text-sm">{t.empty}</p>
      ) : (
        <ItemsOverview
          items={items.data}
          portfolio={portfolio}
          events={rentals.data?.events ?? null}
          // Only the coming months wait for the rentals: a row below asks for them too, so
          // hiding the whole page meanwhile would start the asking over and over.
          eventsPending={rentals.isPending}
        />
      )}
    </div>
  );
}

function ItemsOverview({
  items,
  portfolio,
  events,
  eventsPending,
}: {
  items: BudgetItem[];
  portfolio: Portfolio | null;
  events: RentalEvent[] | null;
  eventsPending: boolean;
}) {
  const now = currentYearMonth();
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const loansIn = (at: typeof now) => (portfolio === null ? [] : loanItems(portfolio, at));
  const all = [...items, ...loansIn(now)];
  const average = averagePlan(all, now);
  const sorted = sortItems(all);

  return (
    <>
      {portfolio === null ? (
        <p className="text-destructive text-sm">{t.totalsFailed}</p>
      ) : (
        <StatGrid>
          <StatTile label={common.income} ore={average.income} caption={t.perMonth} />
          <StatTile label={t.fixedCosts} ore={average.costs} caption={t.perMonth} />
          <StatTile label={t.free} ore={average.free} caption={t.freeCaption(kr(average.saving))} />
        </StatGrid>
      )}

      <div className="mt-8 space-y-8">
        {(["income", "cost", "saving"] as const).map((kind) => {
          const group = sorted.filter((item) => item.kind === kind);

          return group.length === 0 ? null : (
            <section key={kind}>
              <h2 className="mb-3 section-title">{t.kinds[kind]}</h2>
              <div className="bg-card divide-y overflow-hidden rounded-card">
                {group.map((item) => (
                  <ItemRow key={item.id} item={item} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {portfolio !== null &&
        (eventsPending ? (
          <Skeleton className="mt-12 h-64" />
        ) : events === null ? (
          <p className="text-destructive mt-12 text-sm">{t.forecastFailed}</p>
        ) : (
          <Forecast
            items={items}
            adjust={(month, at) => withRentalEvents([...month, ...loansIn(at)], events, at)}
          />
        ))}
    </>
  );
}

/** "Every 3 months · Housing · from Feb 2026", as the line under an item's name. */
function scheduleLine(
  item: BudgetItem,
  locale: Locale,
  t: typeof en,
  kr: (ore: Ore) => string,
): string {
  const now = currentYearMonth();
  const parts = [t.cadences[item.cadence]];

  if (item.payslip !== null) {
    parts.push(t.ofGross(kr(item.payslip.grossOre)));
  }

  if (item.category !== null) {
    parts.push(t.categories[item.category]);
  }

  if (monthKey(item.start) > monthKey(now)) {
    parts.push(t.from(monthLabel(item.start, locale)));
  }

  if (item.end !== null) {
    parts.push(
      monthKey(item.end) < monthKey(now)
        ? t.ended(monthLabel(item.end, locale))
        : t.until(monthLabel(item.end, locale)),
    );
  }

  return parts.join(" · ");
}

function ItemRow({ item }: { item: BudgetItem }) {
  const { locale } = useLocale();
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const now = currentYearMonth();
  const unit = useRentals().data?.units.find((candidate) => candidate.id === item.rentalUnitId);

  // Worked out from the loan's terms each month: changed on the loan, not here.
  if (item.fromLoan) {
    return (
      <Link
        to={`/budget/assets/${item.fromLoan.assetId}#loan`}
        className="tap hover:bg-muted/50 flex items-center gap-3 p-4"
      >
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{item.name}</div>
          <div className="text-muted-foreground text-sm">
            {t.loanParts[item.fromLoan.part]} · {t.fromLoanTerms}
          </div>
        </div>
        <div className="shrink-0 font-medium tabular-nums">{kr(item.amountOre)}</div>
        <ChevronRight className="text-muted-foreground size-4 shrink-0" />
      </Link>
    );
  }

  // Ended items stay listed, faded, so a past month's budget can still be explained.
  const over = item.end !== null && monthKey(item.end) < monthKey(now);

  return (
    <div className={cn("flex items-center gap-3 p-4", over && "opacity-60")}>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{item.name}</div>
        <div className="text-muted-foreground text-sm">
          {scheduleLine(item, locale, t, kr)}
          {unit && ` · ${t.rentalNamed(unit.name)}`}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-medium tabular-nums">{kr(item.amountOre)}</div>
        {item.cadence !== "monthly" && (
          <div className="text-muted-foreground text-sm tabular-nums">
            {t.aMonth(kr(monthlyShare(item)))}
          </div>
        )}
      </div>
      {/* Fully visible: a phone has no hover to bring faded buttons up. */}
      <div className="-mr-2 flex shrink-0">
        <ItemDialog item={item} />
        <DeleteItemButton item={item} />
      </div>
    </div>
  );
}

function Forecast({
  items,
  adjust,
}: {
  items: BudgetItem[];
  adjust: (items: BudgetItem[], at: YearMonth) => BudgetItem[];
}) {
  const { locale } = useLocale();
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const months = forecast(items, currentYearMonth(), FORECAST_MONTHS, adjust);

  return (
    <section className="mt-12">
      <h2 className="section-title">{t.nextMonths}</h2>
      <p className="text-muted-foreground mb-4 text-sm">{t.nextMonthsCaption}</p>
      <div className="bg-card divide-y overflow-hidden rounded-card">
        {months.map(({ at, plan, irregular }) => (
          <div key={monthKey(at)} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium">{monthLabel(at, locale)}</span>
              <span className={cn("font-medium tabular-nums", plan.free < 0 && "text-destructive")}>
                {kr(plan.free)}
              </span>
            </div>
            {/* Named in full, on a line of their own: they are why this month differs. */}
            {irregular.length > 0 && (
              <div className="text-muted-foreground mt-0.5 text-sm">
                {irregular.map((item) => `${item.name} ${kr(item.amountOre)}`).join(", ")}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Adds an item, or with `item` edits it; the trigger is a button or a pencil. */
function ItemDialog({ item }: { item?: BudgetItem }) {
  const [open, setOpen] = useState(false);
  const fresh = () => (item ? draftOf(item) : emptyDraft(currentYearMonth()));
  const [draft, setDraft] = useState<ItemDraft>(fresh);
  const [errors, setErrors] = useState<ItemErrors>({});
  const create = useCreateItem();
  const update = useUpdateItem();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const pending = create.isPending || update.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readItem(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    const done = {
      onSuccess: () => {
        toast.success(item ? common.savedToast : t.added(result.input.name));
        setOpen(false);
      },
      onError: () => toast.error(item ? common.saveFailed : t.addFailed),
    };

    if (item) {
      update.mutate({ id: item.id, input: result.input }, done);
    } else {
      create.mutate(result.input, done);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Start from the item as it is (or empty) each time, not from an abandoned edit.
        if (next) {
          setDraft(fresh());
          setErrors({});
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {item ? (
          <Button variant="ghost" size="icon" aria-label={t.editNamed(item.name)}>
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus />
            {t.add}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-6">
          <DialogHeader>
            <DialogTitle>{item ? t.editTitle : t.addTitle}</DialogTitle>
            <DialogDescription>{t.formHint}</DialogDescription>
          </DialogHeader>
          <ItemFields
            draft={draft}
            onChange={setDraft}
            errors={errors}
            idPrefix={item ? `item-${item.id}` : "new-item"}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {item ? common.save : t.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ItemFields({
  draft,
  onChange,
  errors,
  idPrefix,
}: {
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
  errors: ItemErrors;
  idPrefix: string;
}) {
  const t = useMessages(messages);
  const units = useRentals().data?.units ?? [];
  const id = (field: keyof ItemDraft) => `${idPrefix}-${field}`;
  const set = <Field extends keyof ItemDraft>(field: Field, value: ItemDraft[Field]) =>
    onChange({ ...draft, [field]: value });

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={id("name")}>{t.name}</Label>
        <Input
          id={id("name")}
          value={draft.name}
          onChange={(event) => set("name", event.target.value)}
          aria-invalid={errors.name !== undefined}
          autoComplete="off"
        />
        <FieldError message={errors.name} />
      </div>

      <div className="space-y-2">
        <Label>{t.whatKind}</Label>
        <Chips
          label={t.whatKind}
          value={draft.kind}
          onChange={(kind) => set("kind", kind)}
          options={(["income", "cost", "saving"] as const).map((kind) => ({
            value: kind,
            label: t.kind[kind],
          }))}
        />
      </div>

      {draft.kind === "cost" && (
        <div className="space-y-2">
          <Label htmlFor={id("category")}>{t.category}</Label>
          <Select
            value={draft.category}
            onValueChange={(category) => set("category", category as CostCategory)}
          >
            <SelectTrigger
              id={id("category")}
              className="w-full"
              aria-invalid={errors.category !== undefined}
            >
              <SelectValue placeholder={t.chooseCategory} />
            </SelectTrigger>
            <SelectContent>
              {COST_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {t.categories[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={errors.category} />
        </div>
      )}

      {draft.kind === "income" && (
        <div className="space-y-2">
          <Label>{t.source}</Label>
          <Chips
            label={t.source}
            value={draft.source}
            onChange={(source) => set("source", source)}
            options={(["amount", "payslip"] as const).map((source) => ({
              value: source,
              label: t.sources[source],
            }))}
          />
        </div>
      )}

      {usesPayslip(draft) ? (
        <PayslipFields draft={draft} onChange={onChange} errors={errors} idPrefix={idPrefix} />
      ) : (
        <>
          <div className="space-y-2">
            <Label htmlFor={id("amount")}>{t.amount}</Label>
            <MoneyInput
              id={id("amount")}
              value={draft.amount}
              onValueChange={(amount) => set("amount", amount)}
              aria-invalid={errors.amount !== undefined}
            />
            <FieldError message={errors.amount} />
          </div>

          <div className="space-y-2">
            <Label>{t.howOften}</Label>
            <Chips
              label={t.howOften}
              value={draft.cadence}
              onChange={(cadence) => set("cadence", cadence)}
              options={(["monthly", "quarterly", "yearly"] as const).map((cadence) => ({
                value: cadence,
                label: t.cadences[cadence],
              }))}
            />
          </div>
        </>
      )}

      {units.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor={id("rentalUnitId")}>{t.belongsTo}</Label>
          <Select
            value={draft.rentalUnitId === null ? "household" : String(draft.rentalUnitId)}
            onValueChange={(value) =>
              set("rentalUnitId", value === "household" ? null : Number(value))
            }
          >
            <SelectTrigger id={id("rentalUnitId")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="household">{t.household}</SelectItem>
              {units.map((unit) => (
                <SelectItem key={unit.id} value={String(unit.id)}>
                  {t.rentalNamed(unit.name)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor={id("start")}>{t.start}</Label>
          <DateInput
            id={id("start")}
            type="month"
            placeholder="2026-10"
            value={draft.start}
            onChange={(event) => set("start", event.target.value)}
            aria-invalid={errors.start !== undefined}
          />
          <FieldError message={errors.start} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("end")}>{t.end}</Label>
          <DateInput
            id={id("end")}
            type="month"
            placeholder="2027-12"
            value={draft.end}
            onChange={(event) => set("end", event.target.value)}
            aria-invalid={errors.end !== undefined}
            aria-describedby={`${id("end")}-hint`}
          />
          <FieldError message={errors.end} />
        </div>
      </div>
      <p id={`${id("end")}-hint`} className="text-muted-foreground -mt-3 text-sm">
        {t.endHint}
      </p>
    </div>
  );
}

/** Pay as the payslip shows it, with the net pay worked out as it is typed. */
function PayslipFields({
  draft,
  onChange,
  errors,
  idPrefix,
}: {
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
  errors: ItemErrors;
  idPrefix: string;
}) {
  const t = useMessages(messages);
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const id = (field: keyof ItemDraft) => `${idPrefix}-${field}`;
  const set = <Field extends keyof ItemDraft>(field: Field, value: ItemDraft[Field]) =>
    onChange({ ...draft, [field]: value });
  const preview = payslipPreview(draft);
  const money = (field: "gross" | "benefits" | "deductions" | "taxAmount", label: string) => (
    <div className="space-y-2">
      <Label htmlFor={id(field)}>{label}</Label>
      <MoneyInput
        id={id(field)}
        value={draft[field]}
        onValueChange={(value) => set(field, value)}
        aria-invalid={errors[field] !== undefined}
      />
      <FieldError message={errors[field]} />
    </div>
  );

  return (
    <div className="space-y-5">
      {money("gross", t.gross)}
      {money("benefits", t.benefits)}

      <div className="space-y-2">
        <Label>{t.tax}</Label>
        <Chips
          label={t.tax}
          value={draft.taxKind}
          onChange={(taxKind) => set("taxKind", taxKind)}
          options={(["table", "percent"] as const).map((kind) => ({
            value: kind,
            label: t.taxKinds[kind],
          }))}
        />
        <p className="text-muted-foreground text-sm">{t.taxHints[draft.taxKind]}</p>
      </div>

      {draft.taxKind === "table" ? (
        money("taxAmount", t.taxAmount)
      ) : (
        <div className="space-y-2">
          <Label htmlFor={id("taxRate")}>{t.taxRate}</Label>
          <div className="relative w-32">
            <Input
              id={id("taxRate")}
              inputMode="decimal"
              className="pr-8 text-right tabular-nums"
              value={draft.taxRate}
              onChange={(event) => set("taxRate", event.target.value)}
              aria-invalid={errors.taxRate !== undefined}
              autoComplete="off"
            />
            <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
              %
            </span>
          </div>
          <FieldError message={errors.taxRate} />
        </div>
      )}

      {money("deductions", t.deductions)}

      <div className="bg-muted/50 rounded-xl px-4 py-3 text-sm" aria-live="polite">
        {preview === null ? (
          <span className="text-muted-foreground">{t.netPending}</span>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span>{t.net}</span>
              <span className="font-medium tabular-nums">{kr(ordinaryNetPay(preview))}</span>
            </div>
            {preview.tax.kind === "table" && (
              <div className="text-muted-foreground mt-0.5 flex items-baseline justify-between gap-3">
                <span>{t.netDecember}</span>
                <span className="tabular-nums">
                  {kr(netPay(preview, { year: 2000, month: 12 }))}
                </span>
              </div>
            )}
          </>
        )}
        {errors.payslip && (
          <p className="text-destructive mt-1">{localizeError(errors.payslip, locale)}</p>
        )}
      </div>
    </div>
  );
}

function DeleteItemButton({ item }: { item: BudgetItem }) {
  const remove = useDeleteItem();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.deleteNamed(item.name)}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.deleteTitle(item.name)}</AlertDialogTitle>
          <AlertDialogDescription>{t.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(item.id, {
                onSuccess: () => toast.success(t.deleted(item.name)),
                onError: () => toast.error(t.deleteFailed),
              })
            }
          >
            {t.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function FieldError({ message }: { message: string | undefined }) {
  const { locale } = useLocale();

  return message === undefined ? null : (
    <p className="text-destructive text-sm">{localizeError(message, locale)}</p>
  );
}

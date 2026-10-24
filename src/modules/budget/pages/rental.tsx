import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "@/modules/budget/amounts";
import { AmountsToggle } from "@/modules/budget/components/amounts-toggle";
import { MoneyInput } from "@/modules/budget/components/money-input";
import { StatGrid, StatTile } from "@/modules/budget/components/stat-tile";
import type { BudgetItem } from "@/modules/budget/domain/budget-items";
import { parseKroner, type Ore } from "@/modules/budget/domain/money";
import type { Portfolio } from "@/modules/budget/domain/portfolio";
import {
  type RentalEvent,
  type RentalEventKind,
  rentalEquity,
  rentalMonth,
  type RentalUnit,
  rentalYear,
} from "@/modules/budget/domain/rental";
import { currentYearMonth, monthKey, monthLabel } from "@/modules/budget/domain/year-month";
import { MONTH_MESSAGE, parseMonthInput, toMonthInput } from "@/modules/budget/forms/item";
import { MESSAGES } from "@/modules/budget/forms/month";
import { budgetMessages, localizeError } from "@/modules/budget/messages";
import {
  useAddEvent,
  useAssets,
  useBudgetItems,
  useDeleteEvent,
  useDeleteUnit,
  useRentals,
  useSaveUnit,
} from "@/modules/budget/queries";

const en = {
  title: "Rental",
  intro:
    "A home you let out: its rent, costs and loan, the tax on the result, and what is left. Worked out as a second home let out in full: the result is taxed at 22 %, and a loss saves 22 % of tax on other income.",
  loadFailed: "Could not load this. Try reloading.",
  none: "No rental yet. Add the home you let out, with the loan on it.",
  add: "Add rental",
  addTitle: "New rental",
  editTitle: "Edit rental",
  editNamed: (name: string) => `Edit ${name}`,
  unitHint:
    "The property and the loan are your assets. Mark the rental's fixed items (rent, common costs, fees, insurance) as belonging to it on Fixed items.",
  name: "Name",
  property: "Property",
  loan: "Loan",
  noneChosen: "None",
  saved: "Saved",
  saveFailed: "Could not save. Try again.",
  deleteNamed: (name: string) => `Delete ${name}`,
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody:
    "This deletes its empty months and one-off costs. Its fixed items stay, as the household's own.",
  delete: "Delete",
  deleted: (name: string) => `Deleted ${name}`,
  thisMonth: (month: string) => `This month, ${month}`,
  result: "Result before tax",
  tax: "Tax, 22 %",
  taxSaved: "a loss saves tax",
  cash: "Left after tax and principal",
  rent: "Rent",
  costs: "Costs",
  interest: "Interest and fees",
  principal: "Principal, built as equity",
  vacant: "No tenant this month",
  equity: "Equity",
  equityCaption: "your share of the value, less your share of the loan",
  returnOnEquity: "Return on equity",
  returnCaption: "result after tax, last 12 months; not price changes",
  noReturn: "no equity yet",
  year: "Year",
  yearSummary: "The year, for the tax return",
  rentalForm: "On the rental form: rent less costs",
  interestApart: "Interest and fees, deducted with your other interest",
  emptyMonths: "Months without a tenant",
  months: "Month by month",
  events: "Empty months and one-off costs",
  eventsHint:
    "Record a month without a tenant, or a repair, as it happens, so the year's figures are real.",
  noEvents: "Nothing recorded.",
  eventKinds: { vacancy: "No tenant", cost: "One-off cost" } satisfies Record<
    RentalEventKind,
    string
  >,
  month: "Month",
  amount: "Amount",
  note: "What was it",
  record: "Record",
  recorded: "Recorded",
  deleteEvent: "Delete",
  eventDeleted: "Deleted",
  eventDeleteFailed: "Could not delete it. Try again.",
  items: "Fixed items in this rental",
  noItems: "None yet.",
  markItems: "Mark them on Fixed items →",
  noteMessage: "Say what it was.",
};

const no: typeof en = {
  title: "Utleie",
  intro:
    "En bolig du leier ut: husleien, kostnadene og lånet, skatten på resultatet og hva som blir igjen. Regnet som en sekundærbolig som leies ut i sin helhet: resultatet skattes med 22 %, og et underskudd gir 22 % lavere skatt på annen inntekt.",
  loadFailed: "Kunne ikke hente dette. Prøv å laste inn siden på nytt.",
  none: "Ingen utleie ennå. Legg til boligen du leier ut, med lånet på den.",
  add: "Legg til utleie",
  addTitle: "Ny utleie",
  editTitle: "Rediger utleie",
  editNamed: (name: string) => `Rediger ${name}`,
  unitHint:
    "Eiendommen og lånet er eiendelene dine. Merk utleiens faste poster (husleie, felleskostnader, avgifter, forsikring) som tilhørende den under Faste poster.",
  name: "Navn",
  property: "Eiendom",
  loan: "Lån",
  noneChosen: "Ingen",
  saved: "Lagret",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
  deleteNamed: (name: string) => `Slett ${name}`,
  deleteTitle: (name: string) => `Slette ${name}?`,
  deleteBody:
    "Dette sletter de tomme månedene og engangskostnadene. De faste postene blir værende, som husholdningens egne.",
  delete: "Slett",
  deleted: (name: string) => `Slettet ${name}`,
  thisMonth: (month: string) => `Denne måneden, ${month}`,
  result: "Resultat før skatt",
  tax: "Skatt, 22 %",
  taxSaved: "underskudd gir lavere skatt",
  cash: "Igjen etter skatt og avdrag",
  rent: "Husleie",
  costs: "Kostnader",
  interest: "Renter og gebyr",
  principal: "Avdrag, bygget som egenkapital",
  vacant: "Ingen leietaker denne måneden",
  equity: "Egenkapital",
  equityCaption: "din andel av verdien, minus din andel av lånet",
  returnOnEquity: "Avkastning på egenkapital",
  returnCaption: "resultat etter skatt, siste 12 måneder; ikke prisendring",
  noReturn: "ingen egenkapital ennå",
  year: "År",
  yearSummary: "Året, til skattemeldingen",
  rentalForm: "I utleieskjemaet: husleie minus kostnader",
  interestApart: "Renter og gebyr, trekkes fra med de andre rentene dine",
  emptyMonths: "Måneder uten leietaker",
  months: "Måned for måned",
  events: "Tomme måneder og engangskostnader",
  eventsHint:
    "Registrer en måned uten leietaker, eller en reparasjon, når det skjer, så årets tall blir riktige.",
  noEvents: "Ingenting registrert.",
  eventKinds: { vacancy: "Ingen leietaker", cost: "Engangskostnad" },
  month: "Måned",
  amount: "Beløp",
  note: "Hva var det",
  record: "Registrer",
  recorded: "Registrert",
  deleteEvent: "Slett",
  eventDeleted: "Slettet",
  eventDeleteFailed: "Kunne ikke slette den. Prøv igjen.",
  items: "Faste poster i denne utleien",
  noItems: "Ingen ennå.",
  markItems: "Merk dem under Faste poster →",
  noteMessage: "Si hva det var.",
};

const messages = { en, no };

/** Basis points as a percentage with one decimal: 412 → "4,1 %". */
function percent(bp: number): string {
  return `${(bp / 100).toFixed(1).replace(".", ",")} %`;
}

export function RentalPage() {
  const rentals = useRentals();
  const items = useBudgetItems();
  const assets = useAssets();
  const t = useMessages(messages);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title}>
        <div className="flex gap-2">
          <AmountsToggle />
          {rentals.data && rentals.data.units.length > 0 && <UnitDialog />}
        </div>
      </PageHeader>
      <p className="text-muted-foreground -mt-2 mb-6 text-sm">{t.intro}</p>

      {rentals.isPending || items.isPending || assets.isPending ? (
        <Skeleton className="h-64" />
      ) : rentals.isError || items.isError || assets.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : rentals.data.units.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm">{t.none}</p>
          <UnitDialog />
        </div>
      ) : (
        <div className="space-y-16">
          {rentals.data.units.map((unit) => (
            <UnitView
              key={unit.id}
              unit={unit}
              items={items.data}
              events={rentals.data.events}
              portfolio={assets.data.portfolio}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function UnitView({
  unit,
  items,
  events,
  portfolio,
}: {
  unit: RentalUnit;
  items: BudgetItem[];
  events: RentalEvent[];
  portfolio: Portfolio;
}) {
  const { locale } = useLocale();
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const now = currentYearMonth();
  const month = rentalMonth(unit, items, events, portfolio, now);
  const equity = rentalEquity(unit, items, events, portfolio, now);
  const nameOf = (id: number | null) => portfolio.all.find((asset) => asset.id === id)?.name;
  const own = items.filter((item) => item.rentalUnitId === unit.id);

  return (
    <section>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-2xl font-semibold">{unit.name}</h2>
          <p className="text-muted-foreground text-sm">
            {[nameOf(unit.propertyAssetId), nameOf(unit.mortgageAssetId)]
              .filter((name) => name !== undefined)
              .join(" · ")}
          </p>
        </div>
        <UnitDialog unit={unit} />
        <DeleteUnitButton unit={unit} />
      </div>

      <h3 className="mt-6 mb-3 font-medium">{t.thisMonth(monthLabel(now, locale))}</h3>
      <StatGrid>
        <StatTile label={t.result} ore={month.result} />
        <StatTile
          label={t.tax}
          ore={month.tax}
          caption={month.tax < 0 ? t.taxSaved : undefined}
          upIsGood={false}
        />
        <StatTile label={t.cash} ore={month.cash} />
      </StatGrid>
      <Breakdown
        rows={[
          [t.rent, month.rent],
          [t.costs, -month.costs],
          [t.interest, -month.interest],
          [t.result, month.result, true],
          [t.tax, -month.tax],
          [t.principal, -month.principal],
          [t.cash, month.cash, true],
        ]}
        note={month.vacant ? t.vacant : undefined}
      />

      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-4">
        <StatTile label={t.equity} ore={equity.equity} caption={t.equityCaption} />
        <div className="bg-card rounded-card px-3.5 py-3">
          <div className="text-muted-foreground text-[13px]">{t.returnOnEquity}</div>
          <div className="font-heading mt-0.5 text-xl font-semibold">
            {equity.returnBp === null ? "–" : percent(equity.returnBp)}
          </div>
          <div className="text-muted-foreground mt-1.5 text-xs">
            {equity.returnBp === null ? t.noReturn : t.returnCaption}
          </div>
        </div>
      </div>

      <YearSummary unit={unit} items={items} events={events} portfolio={portfolio} />

      <Events unit={unit} events={events.filter((event) => event.unitId === unit.id)} />

      <section className="mt-10">
        <h3 className="mb-3 font-medium">{t.items}</h3>
        {own.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.noItems}</p>
        ) : (
          <div className="bg-card divide-y overflow-hidden rounded-card">
            {own.map((item) => (
              <div key={item.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                <span className="truncate text-sm">{item.name}</span>
                <span className="shrink-0 text-sm tabular-nums">{kr(item.amountOre)}</span>
              </div>
            ))}
          </div>
        )}
        <Link
          to="/budget/items"
          className="text-highlight mt-2 inline-block text-sm underline-offset-4 hover:underline"
        >
          {t.markItems}
        </Link>
      </section>
    </section>
  );
}

/** Amounts in a column, with sums in bold: income positive, what goes out negative. */
function Breakdown({
  rows,
  note,
}: {
  rows: [label: string, ore: Ore, total?: boolean][];
  note?: string;
}) {
  const { kr } = useAmounts();

  return (
    <div className="bg-card mt-3 rounded-card px-4 py-3 text-sm">
      {note && <p className="text-warning mb-2">{note}</p>}
      {rows.map(([label, ore, total]) => (
        <div
          key={label}
          className={cn(
            "flex items-baseline justify-between gap-3 py-1",
            total && "border-t pt-2 font-medium",
          )}
        >
          <span className={cn(!total && "text-muted-foreground")}>{label}</span>
          <span className={cn("tabular-nums", ore < 0 && total && "text-destructive")}>
            {kr(ore)}
          </span>
        </div>
      ))}
    </div>
  );
}

function YearSummary({
  unit,
  items,
  events,
  portfolio,
}: {
  unit: RentalUnit;
  items: BudgetItem[];
  events: RentalEvent[];
  portfolio: Portfolio;
}) {
  const now = currentYearMonth();
  const [year, setYear] = useState(now.year);
  const { locale } = useLocale();
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const summary = rentalYear(unit, items, events, portfolio, year);

  return (
    <section className="mt-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-medium">{t.yearSummary}</h3>
        <Chips
          label={t.year}
          value={year}
          onChange={setYear}
          options={[now.year - 1, now.year].map((option) => ({
            value: option,
            label: String(option),
          }))}
        />
      </div>
      <Breakdown
        rows={[
          [t.rent, summary.rent],
          [t.costs, -summary.costs],
          [t.rentalForm, summary.rent - summary.costs, true],
          [t.interestApart, -summary.interest],
          [t.result, summary.result, true],
          [t.tax, -summary.tax],
          [t.principal, -summary.principal],
          [t.cash, summary.cash, true],
        ]}
        note={summary.vacantMonths > 0 ? `${t.emptyMonths}: ${summary.vacantMonths}` : undefined}
      />

      <h4 className="text-muted-foreground mt-6 mb-2 text-sm">{t.months}</h4>
      <div className="bg-card divide-y overflow-hidden rounded-card text-sm">
        {summary.months.map((month) => (
          <div key={monthKey(month.at)} className="flex items-baseline gap-3 px-4 py-2.5">
            <span className={cn("flex-1", month.vacant && "text-warning")}>
              {monthLabel(month.at, locale)}
            </span>
            <span className={cn("tabular-nums", month.result < 0 && "text-destructive")}>
              {kr(month.result)}
            </span>
            <span className="text-muted-foreground w-24 text-right tabular-nums">
              {kr(month.cash)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Events({ unit, events }: { unit: RentalUnit; events: RentalEvent[] }) {
  const { locale } = useLocale();
  const { kr } = useAmounts();
  const t = useMessages(messages);
  const remove = useDeleteEvent(unit.id);
  const newestFirst = events.toSorted((a, b) => monthKey(b) - monthKey(a) || b.id - a.id);

  return (
    <section className="mt-10">
      <h3 className="font-medium">{t.events}</h3>
      <p className="text-muted-foreground mb-3 text-sm">{t.eventsHint}</p>
      <EventForm unit={unit} />
      {newestFirst.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">{t.noEvents}</p>
      ) : (
        <div className="bg-card mt-4 divide-y overflow-hidden rounded-card">
          {newestFirst.map((event) => (
            <div key={event.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{monthLabel(event, locale)}</div>
                <div className="text-muted-foreground truncate">
                  {event.kind === "vacancy" ? t.eventKinds.vacancy : event.note}
                </div>
              </div>
              {event.kind === "cost" && (
                <span className="shrink-0 tabular-nums">{kr(event.amountOre)}</span>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.deleteEvent}
                disabled={remove.isPending}
                pending={remove.isPending && remove.variables === event.id}
                onClick={() =>
                  remove.mutate(event.id, {
                    onSuccess: () => toast.success(t.eventDeleted),
                    onError: () => toast.error(t.eventDeleteFailed),
                  })
                }
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function EventForm({ unit }: { unit: RentalUnit }) {
  const [kind, setKind] = useState<RentalEventKind>("vacancy");
  const [month, setMonth] = useState(() => toMonthInput(currentYearMonth()));
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"month" | "amount" | "note", string>>>({});
  const add = useAddEvent(unit.id);
  const { locale } = useLocale();
  const t = useMessages(messages);

  function submit(event: FormEvent) {
    event.preventDefault();
    const at = parseMonthInput(month);
    const parsed = parseKroner(amount);
    const found: typeof errors = {};

    if (at === null) {
      found.month = MONTH_MESSAGE;
    }

    if (kind === "cost") {
      if (parsed.kind !== "amount" || parsed.ore < 1) {
        found.amount = parsed.kind === "empty" ? MESSAGES.required : MESSAGES.notANumber;
      }

      if (note.trim() === "") {
        found.note = t.noteMessage;
      }
    }

    setErrors(found);

    if (at === null || Object.keys(found).length > 0) {
      return;
    }

    add.mutate(
      {
        ...at,
        kind,
        amountOre: kind === "cost" && parsed.kind === "amount" ? parsed.ore : 0,
        note: kind === "cost" ? note : "",
      },
      {
        onSuccess: () => {
          toast.success(t.recorded);
          setAmount("");
          setNote("");
        },
        onError: () => toast.error(t.saveFailed),
      },
    );
  }

  const error = (field: keyof typeof errors) =>
    errors[field] && (
      <p className="text-destructive text-sm">{localizeError(errors[field], locale)}</p>
    );

  return (
    <form onSubmit={submit} noValidate className="bg-card space-y-4 rounded-card p-4">
      <Chips
        label={t.events}
        value={kind}
        onChange={setKind}
        options={(["vacancy", "cost"] as const).map((option) => ({
          value: option,
          label: t.eventKinds[option],
        }))}
      />
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-40 space-y-2">
          <Label htmlFor={`event-month-${unit.id}`}>{t.month}</Label>
          <DateInput
            id={`event-month-${unit.id}`}
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            aria-invalid={errors.month !== undefined}
          />
          {error("month")}
        </div>
        {kind === "cost" && (
          <>
            <div className="w-36 space-y-2">
              <Label htmlFor={`event-amount-${unit.id}`}>{t.amount}</Label>
              <MoneyInput
                id={`event-amount-${unit.id}`}
                value={amount}
                onValueChange={setAmount}
                aria-invalid={errors.amount !== undefined}
              />
              {error("amount")}
            </div>
            <div className="min-w-48 flex-1 space-y-2">
              <Label htmlFor={`event-note-${unit.id}`}>{t.note}</Label>
              <Input
                id={`event-note-${unit.id}`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                aria-invalid={errors.note !== undefined}
                autoComplete="off"
              />
              {error("note")}
            </div>
          </>
        )}
      </div>
      <Button type="submit" pending={add.isPending}>
        {t.record}
      </Button>
    </form>
  );
}

/** Adds a rental unit, or with `unit` changes it. */
function UnitDialog({ unit }: { unit?: RentalUnit }) {
  const [open, setOpen] = useState(false);
  const fresh = () => ({
    name: unit?.name ?? "",
    propertyAssetId: unit?.propertyAssetId ?? null,
    mortgageAssetId: unit?.mortgageAssetId ?? null,
  });
  const [draft, setDraft] = useState(fresh);
  const [nameError, setNameError] = useState<string | null>(null);
  const save = useSaveUnit();
  const assets = useAssets();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const all = assets.data?.assets ?? [];
  const properties = all.filter((asset) => asset.type === "property");
  const loans = all.filter((asset) => asset.type === "mortgage" || asset.type === "loan");

  function submit(event: FormEvent) {
    event.preventDefault();

    if (draft.name.trim() === "") {
      setNameError("Give it a name.");
      return;
    }

    setNameError(null);
    save.mutate(
      { id: unit?.id ?? null, input: draft },
      {
        onSuccess: () => {
          toast.success(t.saved);
          setOpen(false);
        },
        onError: () => toast.error(t.saveFailed),
      },
    );
  }

  const assetSelect = (
    field: "propertyAssetId" | "mortgageAssetId",
    label: string,
    options: typeof all,
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`unit-${field}`}>{label}</Label>
      <Select
        value={draft[field] === null ? "none" : String(draft[field])}
        onValueChange={(value) =>
          setDraft({ ...draft, [field]: value === "none" ? null : Number(value) })
        }
      >
        <SelectTrigger id={`unit-${field}`} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">{t.noneChosen}</SelectItem>
          {options.map((asset) => (
            <SelectItem key={asset.id} value={String(asset.id)}>
              {asset.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(fresh());
          setNameError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {unit ? (
          <Button variant="ghost" size="icon" aria-label={t.editNamed(unit.name)}>
            <Pencil />
          </Button>
        ) : (
          <Button size="lg" className="h-11">
            <Plus />
            {t.add}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-6">
          <DialogHeader>
            <DialogTitle>{unit ? t.editTitle : t.addTitle}</DialogTitle>
            <DialogDescription>{t.unitHint}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="unit-name">{t.name}</Label>
              <Input
                id="unit-name"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                aria-invalid={nameError !== null}
                autoComplete="off"
              />
              {nameError && (
                <p className="text-destructive text-sm">{localizeError(nameError, locale)}</p>
              )}
            </div>
            {assetSelect("propertyAssetId", t.property, properties)}
            {assetSelect("mortgageAssetId", t.loan, loans)}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={save.isPending}>
              {unit ? common.save : t.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteUnitButton({ unit }: { unit: RentalUnit }) {
  const remove = useDeleteUnit();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.deleteNamed(unit.name)}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.deleteTitle(unit.name)}</AlertDialogTitle>
          <AlertDialogDescription>{t.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(unit.id, {
                onSuccess: () => toast.success(t.deleted(unit.name)),
                onError: () => toast.error(t.saveFailed),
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

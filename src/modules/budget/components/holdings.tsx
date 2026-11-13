import { ChevronDown, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Chips } from "@/components/chips";
import { Collapse } from "@/components/collapse";
import { ListRow } from "@/components/list-row";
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
import { tradeInput } from "@/modules/budget/contract";
import {
  adjustment,
  type Instrument,
  type InstrumentKind,
  type Trade,
  type TradeSide,
  type ValuedPosition,
  valuePositions,
} from "@/modules/budget/domain/market";
import { parseKroner } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import type { Portfolio, PortfolioAsset } from "@/modules/budget/domain/portfolio";
import { budgetMessages, localizeError } from "@/modules/budget/messages";
import {
  TradeError,
  useAddTrade,
  useDeleteTrade,
  useInstrumentSearch,
  useUpdateTrade,
} from "@/modules/budget/queries";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";
import { MoneyInput } from "./money-input";

const en = {
  title: "Holdings",
  hint: "The account is worth what it holds at each day's closing prices. Adjust a count to match the bank.",
  empty:
    "Add what the account holds as a purchase on the day you look at it, with what it cost. After that, add only trades.",
  units: (units: string, kind: InstrumentKind) =>
    `${units} ${kind === "stock" ? "shares" : "units"}`,
  priceFrom: (date: string) => `price from ${date}`,
  noPrice: "no price yet",
  total: "Total",
  returnLabel: "return",
  addTrade: "Add trade",
  trades: (count: number) => `${count} ${count === 1 ? "trade" : "trades"}`,
  buy: "Buy",
  sell: "Sell",
  side: "Buy or sell",
  search: "Share or fund",
  searchPlaceholder: "Name, ticker or ISIN",
  searching: "Searching…",
  noHits: "Nothing found.",
  searchFailed: "The search did not answer. Try again.",
  change: "Change",
  date: "Date",
  unitsLabel: "Units",
  paid: "Paid, including fees",
  received: "Received, after fees",
  amountHint: "In kroner, as the bank shows it.",
  editTrade: (name: string, date: string) => `Change the trade in ${name} ${date}`,
  editTitle: "Change trade",
  saveChanges: "Save",
  changed: "The trade is changed",
  save: "Add",
  added: "Trade added",
  deleteTrade: (name: string, date: string) => `Delete the trade in ${name} on ${date}`,
  deleted: "Trade deleted",
  adjust: "Adjust count",
  adjustLabel: (name: string) => `Adjust the count of ${name}`,
  adjustHint: (units: string) =>
    `Held now: ${units}. Enter what the bank shows; the difference is saved as a purchase or a sale today.`,
  newUnits: "Count now",
  paidForNew: "Paid for the new ones, including fees",
  receivedForSold: "Received for the sold ones (optional)",
  unchanged: "That is the count held already.",
  adjusted: "Count adjusted",
  errors: {
    oversold: "That sells more than the account holds at that date.",
    unknown_symbol: "The price provider does not know that one.",
    lookup_failed: "The price provider did not answer. Try again.",
    other: "Could not save it. Try again.",
    chooseOne: "Choose a share or fund.",
    units: "Enter the number of units, more than 0.",
    amount: "Enter an amount in kroner.",
    deleteNeeded: "A later sale needs this purchase. Delete the sale first.",
  },
};

const no: typeof en = {
  title: "Beholdning",
  hint: "Kontoen er verdt det den eier etter sluttkursene hver dag. Juster et antall så det stemmer med banken.",
  empty:
    "Legg inn det kontoen eier som et kjøp den dagen du ser på den, med hva det kostet. Etter det legger du bare inn handler.",
  units: (units: string, kind: InstrumentKind) =>
    `${units} ${kind === "stock" ? "aksjer" : "andeler"}`,
  priceFrom: (date: string) => `kurs fra ${date}`,
  noPrice: "ingen kurs ennå",
  total: "Sum",
  returnLabel: "avkastning",
  addTrade: "Legg inn handel",
  trades: (count: number) => `${count} ${count === 1 ? "handel" : "handler"}`,
  buy: "Kjøp",
  sell: "Salg",
  side: "Kjøp eller salg",
  search: "Aksje eller fond",
  searchPlaceholder: "Navn, ticker eller ISIN",
  searching: "Søker …",
  noHits: "Fant ingenting.",
  searchFailed: "Søket svarte ikke. Prøv igjen.",
  change: "Endre",
  date: "Dato",
  unitsLabel: "Antall",
  paid: "Betalt, med kurtasje",
  received: "Mottatt, etter kurtasje",
  amountHint: "I kroner, slik banken viser det.",
  editTrade: (name: string, date: string) => `Endre handelen i ${name} ${date}`,
  editTitle: "Endre handel",
  saveChanges: "Lagre",
  changed: "Handelen er endret",
  save: "Legg til",
  added: "Handelen er lagt inn",
  deleteTrade: (name: string, date: string) => `Slett handelen i ${name} ${date}`,
  deleted: "Handelen er slettet",
  adjust: "Juster antall",
  adjustLabel: (name: string) => `Juster antallet i ${name}`,
  adjustHint: (units: string) =>
    `Eier nå: ${units}. Skriv inn det banken viser; differansen lagres som et kjøp eller salg i dag.`,
  newUnits: "Antall nå",
  paidForNew: "Betalt for de nye, med kurtasje",
  receivedForSold: "Mottatt for de solgte (valgfritt)",
  unchanged: "Det er antallet du eier allerede.",
  adjusted: "Antallet er justert",
  errors: {
    oversold: "Det selger mer enn kontoen eier på den datoen.",
    unknown_symbol: "Kursleverandøren kjenner ikke den.",
    lookup_failed: "Kursleverandøren svarte ikke. Prøv igjen.",
    other: "Kunne ikke lagre. Prøv igjen.",
    chooseOne: "Velg en aksje eller et fond.",
    units: "Skriv inn antall, mer enn 0.",
    amount: "Skriv inn et beløp i kroner.",
    deleteNeeded: "Et senere salg trenger dette kjøpet. Slett salget først.",
  },
};

const messages = { en, no };

function numberFormat(locale: string, digits = 4) {
  return new Intl.NumberFormat(locale === "no" ? "nb-NO" : "en-GB", {
    maximumFractionDigits: digits,
  });
}

function dateFormat(locale: string) {
  return new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

const formatDate = (date: string, locale: string) =>
  dateFormat(locale).format(Date.parse(`${date}T00:00:00Z`));

/**
 * A stock or fund account's holdings at today's prices, with what each has returned, and
 * its trades. Shown on stock assets.
 */
export function Holdings({ asset, portfolio }: { asset: PortfolioAsset; portfolio: Portfolio }) {
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [showTrades, setShowTrades] = useState(false);
  const trades = asset.trades ?? [];
  const positions = valuePositions(trades, portfolio.today, portfolio.market);
  const valued = positions.every((position) => position.valueOre !== null);
  const totalValue = positions.reduce((sum, position) => sum + (position.valueOre ?? 0), 0);
  const totalCost = positions.reduce((sum, position) => sum + position.costOre, 0);

  return (
    <section className="mt-8 border-t pt-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="section-title">{t.title}</h2>
        <TradeDialog asset={asset} />
      </div>
      <p className="text-muted-foreground text-sm">{trades.length === 0 ? t.empty : t.hint}</p>

      {positions.length > 0 && (
        <div className="mt-3 divide-y">
          {positions.map((position) => (
            <ListRow
              key={position.instrumentId}
              title={position.instrument?.name ?? "?"}
              meta={
                <>
                  {t.units(
                    numberFormat(locale).format(position.units),
                    position.instrument?.kind ?? "stock",
                  )}
                  {" · "}
                  {position.priceDate === null
                    ? t.noPrice
                    : t.priceFrom(formatDate(position.priceDate, locale))}
                </>
              }
              trailing={
                <>
                  <Amounts
                    valueOre={position.valueOre}
                    costOre={position.costOre}
                    kr={kr}
                    locale={locale}
                  />
                  {position.instrument && (
                    <AdjustDialog
                      asset={asset}
                      position={position}
                      instrument={position.instrument}
                    />
                  )}
                </>
              }
            />
          ))}
          {positions.length > 1 && valued && (
            <ListRow
              title={<span className="font-medium">{t.total}</span>}
              trailing={
                <Amounts valueOre={totalValue} costOre={totalCost} kr={kr} locale={locale} />
              }
            />
          )}
        </div>
      )}

      {trades.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowTrades((open) => !open)}
            aria-expanded={showTrades}
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1 text-sm"
          >
            {t.trades(trades.length)}
            <ChevronDown
              className={cn("size-4 transition-transform", showTrades && "rotate-180")}
            />
          </button>
          <Collapse open={showTrades}>
            <TradeList asset={asset} instruments={portfolio.market.instruments} />
          </Collapse>
        </div>
      )}
    </section>
  );
}

/** Value now, and the return on what was paid, in kroner and per cent. */
function Amounts({
  valueOre,
  costOre,
  kr,
  locale,
}: {
  valueOre: number | null;
  costOre: number;
  kr: (ore: number) => string;
  locale: string;
}) {
  const t = useMessages(messages);

  if (valueOre === null) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }

  const gain = valueOre - costOre;
  const percent = costOre > 0 ? gain / costOre : null;
  const sign = gain > 0 ? "+" : gain < 0 ? "−" : "";

  return (
    <span className="shrink-0 text-right">
      <span className="block font-medium tabular-nums">{kr(valueOre)}</span>
      <span
        className={cn(
          "block text-[13px] tabular-nums",
          gain > 0 ? "text-good" : gain < 0 ? "text-bad" : "text-muted-foreground",
        )}
        title={t.returnLabel}
      >
        {sign}
        {kr(Math.abs(gain))}
        {percent !== null &&
          ` (${sign}${numberFormat(locale, 1).format(Math.abs(percent) * 100)} %)`}
      </span>
    </span>
  );
}

function TradeList({
  asset,
  instruments,
}: {
  asset: PortfolioAsset;
  instruments: ReadonlyMap<number, Instrument>;
}) {
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const remove = useDeleteTrade(asset.id);
  const newestFirst = [...(asset.trades ?? [])].sort((a, b) =>
    a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1,
  );

  return (
    <div className="divide-y">
      {newestFirst.map((trade) => {
        const instrument = instruments.get(trade.instrumentId);
        const name = instrument?.name ?? "?";
        const date = formatDate(trade.date, locale);

        return (
          <ListRow
            key={trade.id}
            title={name}
            meta={`${date} · ${trade.side === "buy" ? t.buy : t.sell} ${numberFormat(locale).format(trade.units)}`}
            trailing={
              <>
                <span className="text-sm tabular-nums">
                  {trade.side === "sell" ? "+" : "−"}
                  {kr(trade.amountOre)}
                </span>
                {instrument && (
                  <TradeDialog
                    asset={asset}
                    editing={{ trade, instrument, label: t.editTrade(name, date) }}
                  />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t.deleteTrade(name, date)}
                  disabled={remove.isPending}
                  pending={remove.isPending && remove.variables === trade.id}
                  onClick={() =>
                    remove.mutate(trade.id, {
                      onSuccess: () => toast.success(t.deleted),
                      onError: (error) =>
                        toast.error(
                          error instanceof TradeError && error.code === "oversold"
                            ? t.errors.deleteNeeded
                            : t.errors.other,
                        ),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </>
            }
          />
        );
      })}
    </div>
  );
}

type Errors = Partial<Record<"instrument" | "units" | "amount" | "date" | "form", string>>;

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
}

/** The units as a field's starting text: 2.5 → "2,5". */
function unitsText(units: number): string {
  return String(units).replace(".", ",");
}

/**
 * Add a trade, or with `editing` correct one: then what was traded stays, and the date,
 * side, units and amount start as saved.
 */
function TradeDialog({
  asset,
  editing,
}: {
  asset: PortfolioAsset;
  editing?: { trade: Trade; instrument: Instrument; label: string };
}) {
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Omit<Instrument, "id"> | null>(null);
  const [side, setSide] = useState<TradeSide>("buy");
  const [date, setDate] = useState(today);
  const [units, setUnits] = useState("");
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const search = useInstrumentSearch(chosen === null ? query : "");
  const add = useAddTrade(asset.id);
  const update = useUpdateTrade(asset.id);

  function reset() {
    setQuery("");
    setChosen(editing?.instrument ?? null);
    setSide(editing?.trade.side ?? "buy");
    setDate(editing?.trade.date ?? today());
    setUnits(editing ? unitsText(editing.trade.units) : "");
    setAmount(editing ? toInputValue(editing.trade.amountOre) : "");
    setErrors({});
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsedAmount = parseKroner(amount);
    const unitCount = Number(units.replace(/\s/g, "").replace(",", "."));
    const next: Errors = {};

    if (chosen === null) {
      next.instrument = t.errors.chooseOne;
    }

    if (!Number.isFinite(unitCount) || unitCount <= 0) {
      next.units = t.errors.units;
    }

    if (parsedAmount.kind !== "amount") {
      next.amount = t.errors.amount;
    }

    const parsed = tradeInput.safeParse({
      symbol: chosen?.symbol ?? "",
      date,
      side,
      units: unitCount,
      amountOre: parsedAmount.kind === "amount" ? parsedAmount.ore : -1,
    });

    if (!parsed.success && parsed.error.issues.some((issue) => issue.path[0] === "date")) {
      next.date = localizeError("Enter a date.", locale);
    }

    if (Object.keys(next).length > 0 || !parsed.success) {
      setErrors(next);
      return;
    }

    setErrors({});

    const handlers = {
      onSuccess: () => {
        toast.success(editing ? t.changed : t.added);
        setOpen(false);
        reset();
      },
      onError: (error: Error) =>
        setErrors({ form: error instanceof TradeError ? t.errors[error.code] : t.errors.other }),
    };

    if (editing) {
      const { symbol: _, ...input } = parsed.data;
      update.mutate({ tradeId: editing.trade.id, input }, handlers);
    } else {
      add.mutate(parsed.data, handlers);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset();
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="icon" aria-label={editing.label}>
            <Pencil />
          </Button>
        ) : (
          <Button variant="outline" size="sm">
            <Plus />
            {t.addTrade}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{editing ? t.editTitle : t.addTrade}</DialogTitle>
            <DialogDescription>{asset.name}</DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="trade-instrument">{t.search}</Label>
            {chosen === null ? (
              <>
                <Input
                  id="trade-instrument"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t.searchPlaceholder}
                  autoComplete="off"
                  aria-invalid={errors.instrument !== undefined}
                />
                {query.trim().length >= 2 && (
                  <div className="divide-y text-sm" aria-live="polite">
                    {search.isPending ? (
                      <p className="text-muted-foreground py-2">{t.searching}</p>
                    ) : search.isError ? (
                      <p className="text-destructive py-2">{t.searchFailed}</p>
                    ) : search.data.length === 0 ? (
                      <p className="text-muted-foreground py-2">{t.noHits}</p>
                    ) : (
                      search.data.map((hit) => (
                        <button
                          key={hit.symbol}
                          type="button"
                          onClick={() => setChosen(hit)}
                          className="hover:text-highlight flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left"
                        >
                          <span className="min-w-0 truncate">{hit.name}</span>
                          <span className="text-muted-foreground shrink-0 text-[13px]">
                            {hit.symbol} · {hit.currency}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex min-h-11 items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate">{chosen.name}</span>
                  <span className="text-muted-foreground block text-[13px]">
                    {chosen.symbol} · {chosen.currency}
                  </span>
                </span>
                {!editing && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setChosen(null)}>
                    {t.change}
                  </Button>
                )}
              </div>
            )}
            {errors.instrument && <p className="text-destructive text-sm">{errors.instrument}</p>}
          </div>

          <Chips
            label={t.side}
            value={side}
            onChange={setSide}
            options={[
              { value: "buy", label: t.buy },
              { value: "sell", label: t.sell },
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="trade-date">{t.date}</Label>
              <DateInput
                id="trade-date"
                value={date}
                max={today()}
                onChange={(event) => setDate(event.target.value)}
                aria-invalid={errors.date !== undefined}
              />
              {errors.date && <p className="text-destructive text-sm">{errors.date}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="trade-units">{t.unitsLabel}</Label>
              <Input
                id="trade-units"
                inputMode="decimal"
                className="text-right tabular-nums"
                value={units}
                onChange={(event) => setUnits(event.target.value)}
                autoComplete="off"
                aria-invalid={errors.units !== undefined}
              />
              {errors.units && <p className="text-destructive text-sm">{errors.units}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="trade-amount">{side === "buy" ? t.paid : t.received}</Label>
            <MoneyInput
              id="trade-amount"
              value={amount}
              onValueChange={setAmount}
              aria-invalid={errors.amount !== undefined}
            />
            <p className="text-muted-foreground text-[13px]">{t.amountHint}</p>
            {errors.amount && <p className="text-destructive text-sm">{errors.amount}</p>}
          </div>

          {errors.form && <p className="text-destructive text-sm">{errors.form}</p>}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={add.isPending || update.isPending}>
              {editing ? t.saveChanges : t.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Sets a position to the count the bank shows, for a fund savings plan that buys a little
 * each month or anything else not entered as trades. The difference is saved as a trade
 * today; a purchase needs what it cost, so the return stays right.
 */
function AdjustDialog({
  asset,
  position,
  instrument,
}: {
  asset: PortfolioAsset;
  position: ValuedPosition;
  instrument: Instrument;
}) {
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [units, setUnits] = useState("");
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const add = useAddTrade(asset.id);
  const held = numberFormat(locale).format(position.units);
  const wanted = Number(units.replace(/\s/g, "").replace(",", "."));
  const change =
    units.trim() === "" || !Number.isFinite(wanted) || wanted < 0
      ? undefined
      : adjustment(position.units, wanted);

  function submit(event: FormEvent) {
    event.preventDefault();

    if (change === undefined) {
      setErrors({ units: t.errors.units });
      return;
    }

    if (change === null) {
      setErrors({ units: t.unchanged });
      return;
    }

    const parsedAmount = parseKroner(amount);
    const amountOre =
      parsedAmount.kind === "amount" ? parsedAmount.ore : parsedAmount.kind === "empty" ? 0 : -1;

    if (amountOre < 0 || (change.side === "buy" && parsedAmount.kind !== "amount")) {
      setErrors({ amount: t.errors.amount });
      return;
    }

    setErrors({});
    add.mutate(
      { symbol: instrument.symbol, date: today(), ...change, amountOre },
      {
        onSuccess: () => {
          toast.success(t.adjusted);
          setOpen(false);
        },
        onError: (error) =>
          setErrors({ form: error instanceof TradeError ? t.errors[error.code] : t.errors.other }),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setUnits("");
          setAmount("");
          setErrors({});
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.adjustLabel(instrument.name)}>
          <SlidersHorizontal />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{t.adjust}</DialogTitle>
            <DialogDescription>
              {instrument.name}. {t.adjustHint(t.units(held, instrument.kind))}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="adjust-units">{t.newUnits}</Label>
            <Input
              id="adjust-units"
              inputMode="decimal"
              className="text-right tabular-nums"
              value={units}
              onChange={(event) => setUnits(event.target.value)}
              placeholder={held}
              autoComplete="off"
              aria-invalid={errors.units !== undefined}
            />
            {errors.units && <p className="text-destructive text-sm">{errors.units}</p>}
          </div>

          {change && (
            <div className="space-y-2">
              <Label htmlFor="adjust-amount">
                {change.side === "buy" ? t.paidForNew : t.receivedForSold}
              </Label>
              <MoneyInput
                id="adjust-amount"
                value={amount}
                onValueChange={setAmount}
                aria-invalid={errors.amount !== undefined}
              />
              <p className="text-muted-foreground text-[13px]">
                {change.side === "buy" ? t.buy : t.sell} {numberFormat(locale).format(change.units)}{" "}
                · {t.amountHint}
              </p>
              {errors.amount && <p className="text-destructive text-sm">{errors.amount}</p>}
            </div>
          )}

          {errors.form && <p className="text-destructive text-sm">{errors.form}</p>}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={add.isPending}>
              {common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

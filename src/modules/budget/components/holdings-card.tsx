import { Pencil, Plus, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/modules/budget/components/money-input";
import {
  draftOf,
  emptyHolding,
  type HoldingDraft,
  type HoldingsDraft,
  type HoldingsErrors,
  readHoldings,
} from "@/modules/budget/forms/holdings";
import { budgetMessages, localizeError } from "@/modules/budget/messages";
import { type AssetWithDetails, useSaveHoldings } from "@/modules/budget/queries";
import { type Locale, intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";

const en = {
  title: "Holdings",
  asOf: (date: string) => `As the bank showed them on ${date}.`,
  none: "Nothing entered yet. Add what the account holds to see each one's return.",
  edit: "Edit holdings",
  add: "Add holdings",
  editHint:
    "Type the list as the bank shows it. Leave units blank for a fund shown only in kroner.",
  valuedOn: "Values as of",
  name: "Name",
  units: "Units",
  unitsShort: (units: string) => `${units} units`,
  cost: "Paid in",
  value: "Value",
  addLine: "Add a line",
  removeLine: (name: string) => `Remove ${name || "line"}`,
  total: "Total",
};

const no: typeof en = {
  title: "Beholdning",
  asOf: (date: string) => `Slik banken viste dem ${date}.`,
  none: "Ingenting lagt inn ennå. Legg inn det kontoen holder for å se avkastningen på hver.",
  edit: "Endre beholdning",
  add: "Legg inn beholdning",
  editHint:
    "Skriv inn listen slik banken viser den. La antall stå tomt for et fond som bare vises i kroner.",
  valuedOn: "Verdier per",
  name: "Navn",
  units: "Antall",
  unitsShort: (units: string) => `${units} stk.`,
  cost: "Innskudd",
  value: "Verdi",
  addLine: "Legg til en linje",
  removeLine: (name: string) => `Fjern ${name || "linjen"}`,
  total: "Sum",
};

const messages = { en, no };

type Holding = AssetWithDetails["holdings"][number];

/** Return in kroner and as a share of what was paid in; null share when nothing was. */
function returnOf({ costBasisOre, valueOre }: Pick<Holding, "costBasisOre" | "valueOre">) {
  const ore = valueOre - costBasisOre;

  return { ore, share: costBasisOre === 0 ? null : ore / costBasisOre };
}

function percent(share: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  }).format(share);
}

/**
 * What a stock or fund account holds and each holding's return, as the bank shows it.
 * Only for "stock" assets; the account's own value is still the one recorded each month.
 */
export function HoldingsCard({ asset }: { asset: AssetWithDetails }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);

  if (asset.type !== "stock") {
    return null;
  }

  const { holdings } = asset;
  const valuedOn = holdings[0]?.valuedOn;
  const total = holdings.reduce(
    (sum, holding) => ({
      costBasisOre: sum.costBasisOre + holding.costBasisOre,
      valueOre: sum.valueOre + holding.valueOre,
    }),
    { costBasisOre: 0, valueOre: 0 },
  );

  return (
    <section id="holdings" className="bg-card mt-6 scroll-mt-6 rounded-[20px] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-medium">{t.title}</h2>
          <p className="text-muted-foreground text-sm">
            {valuedOn === undefined
              ? t.none
              : t.asOf(
                  new Intl.DateTimeFormat(intlLocale(locale), {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(valuedOn)),
                )}
          </p>
        </div>
        <EditHoldingsDialog asset={asset} />
      </div>

      {holdings.length > 0 && (
        <ul className="mt-4 divide-y">
          {holdings.map((holding, index) => (
            <HoldingRow key={`${holding.name}-${index}`} holding={holding} />
          ))}
          <HoldingRow holding={{ name: common.total, units: null, ...total }} isTotal />
        </ul>
      )}
    </section>
  );
}

function HoldingRow({
  holding,
  isTotal = false,
}: {
  holding: Pick<Holding, "name" | "units" | "costBasisOre" | "valueOre">;
  isTotal?: boolean;
}) {
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const gain = returnOf(holding);
  const tone = gain.ore > 0 ? "text-good" : gain.ore < 0 ? "text-bad" : "text-muted-foreground";

  return (
    <li className={cn("py-3 first:pt-0 last:pb-0", isTotal && "font-medium")}>
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 truncate">{holding.name}</span>
        <span className="shrink-0 tabular-nums">{kr(holding.valueOre)}</span>
      </div>
      <div className="text-muted-foreground mt-0.5 flex items-baseline justify-between gap-4 text-sm font-normal">
        <span className="min-w-0 truncate">
          {holding.units !== null &&
            `${t.unitsShort(new Intl.NumberFormat(intlLocale(locale)).format(holding.units))} · `}
          {t.cost} {kr(holding.costBasisOre)}
        </span>
        <span className={cn("shrink-0 tabular-nums", tone)}>
          {gain.ore > 0 ? "+" : gain.ore < 0 ? "−" : ""}
          {kr(Math.abs(gain.ore))}
          {gain.share !== null && ` · ${percent(gain.share, locale)}`}
        </span>
      </div>
    </li>
  );
}

/** Today in the browser's own time zone, as YYYY-MM-DD (Sweden writes dates that way). */
const today = () => new Date().toLocaleDateString("sv-SE");

function EditHoldingsDialog({ asset }: { asset: AssetWithDetails }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<HoldingsDraft>(() => draftOf(asset.holdings, today()));
  const [errors, setErrors] = useState<HoldingsErrors>({ rows: [] });
  const save = useSaveHoldings(asset.id);
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const error = (message: string | undefined) =>
    message === undefined ? null : (
      <p className="text-destructive text-sm">{localizeError(message, locale)}</p>
    );

  function setRow(index: number, row: HoldingDraft) {
    setDraft({ ...draft, rows: draft.rows.map((each, at) => (at === index ? row : each)) });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Errors are matched to lines after blank ones are dropped, so drop them here too.
    const rows = draft.rows.filter((row) => Object.values(row).some((typed) => typed.trim()));
    const result = readHoldings({ ...draft, rows });

    if (!result.ok) {
      setDraft({ ...draft, rows: rows.length === 0 ? [emptyHolding()] : rows });
      setErrors(result.errors);
      return;
    }

    save.mutate(result.input, {
      onSuccess: () => {
        toast.success(common.savedToast);
        setOpen(false);
      },
      onError: () => toast.error(common.saveFailed),
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Start from what is saved each time, not from an abandoned edit.
        if (next) {
          setDraft(draftOf(asset.holdings, today()));
          setErrors({ rows: [] });
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {asset.holdings.length === 0 ? (
          <Button variant="outline" size="sm" className="shrink-0">
            <Plus />
            {t.add}
          </Button>
        ) : (
          <Button variant="ghost" size="icon" className="shrink-0" aria-label={t.edit}>
            <Pencil />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} noValidate className="space-y-6">
          <DialogHeader>
            <DialogTitle>{t.edit}</DialogTitle>
            <DialogDescription>{t.editHint}</DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="holdings-valued-on">{t.valuedOn}</Label>
            <Input
              id="holdings-valued-on"
              type="date"
              className="w-auto"
              value={draft.valuedOn}
              onChange={(event) => setDraft({ ...draft, valuedOn: event.target.value })}
            />
            {error(errors.valuedOn)}
          </div>

          <ol className="space-y-5">
            {draft.rows.map((row, index) => {
              const rowErrors = errors.rows[index] ?? {};
              const id = `holding-${index}`;

              return (
                <li key={index} className="space-y-2">
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <Label htmlFor={`${id}-name`}>{t.name}</Label>
                      <Input
                        id={`${id}-name`}
                        value={row.name}
                        onChange={(event) => setRow(index, { ...row, name: event.target.value })}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t.removeLine(row.name)}
                      onClick={() => {
                        const rows = draft.rows.filter((_, at) => at !== index);
                        setDraft({ ...draft, rows: rows.length === 0 ? [emptyHolding()] : rows });
                        setErrors({ ...errors, rows: errors.rows.filter((_, at) => at !== index) });
                      }}
                    >
                      <X />
                    </Button>
                  </div>
                  <div className="grid grid-cols-[5rem_1fr_1fr] gap-2">
                    <div className="space-y-1">
                      <Label htmlFor={`${id}-units`}>{t.units}</Label>
                      <Input
                        id={`${id}-units`}
                        inputMode="decimal"
                        autoComplete="off"
                        className="text-right tabular-nums"
                        value={row.units}
                        onChange={(event) => setRow(index, { ...row, units: event.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${id}-cost`}>{t.cost}</Label>
                      <MoneyInput
                        id={`${id}-cost`}
                        value={row.cost}
                        onValueChange={(cost) => setRow(index, { ...row, cost })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${id}-value`}>{t.value}</Label>
                      <MoneyInput
                        id={`${id}-value`}
                        value={row.value}
                        onValueChange={(value) => setRow(index, { ...row, value })}
                      />
                    </div>
                  </div>
                  {error(rowErrors.name)}
                  {error(rowErrors.units)}
                  {error(rowErrors.cost)}
                  {error(rowErrors.value)}
                </li>
              );
            })}
          </ol>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDraft({ ...draft, rows: [...draft.rows, emptyHolding()] })}
          >
            <Plus />
            {t.addLine}
          </Button>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" disabled={save.isPending}>
              {common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

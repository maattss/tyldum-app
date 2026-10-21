import { PencilLine } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { parseKroner } from "@/modules/budget/domain/money";
import { toInputValue } from "@/modules/budget/domain/money-input";
import {
  isAutomatic,
  type Portfolio,
  type PortfolioAsset,
  recordedValueIn,
} from "@/modules/budget/domain/portfolio";
import { currentYearMonth, monthLabel } from "@/modules/budget/domain/year-month";
import { budgetMessages } from "@/modules/budget/messages";
import { useSaveMonthValues } from "@/modules/budget/queries";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { MoneyInput } from "./money-input";

const en = {
  override: "Override value",
  update: "Update value",
  overrideHint: (month: string) =>
    `What the whole asset is worth in ${month}, for instance from the bank. The automatic value carries on from it.`,
  updateHint: (month: string) =>
    `What the whole asset is worth in ${month}. It stays until you enter a new one.`,
  value: "Value",
  invalid: "Enter an amount in kroner, 0 or more.",
  useAutomatic: "Use the automatic value",
  saved: "Value saved",
  cleared: "Back to the automatic value",
};

const no: typeof en = {
  override: "Overstyr verdi",
  update: "Oppdater verdi",
  overrideHint: (month: string) =>
    `Hva hele eiendelen er verdt i ${month.toLowerCase()}, for eksempel fra banken. Den automatiske verdien går videre fra denne.`,
  updateHint: (month: string) =>
    `Hva hele eiendelen er verdt i ${month.toLowerCase()}. Den gjelder til du skriver inn en ny.`,
  value: "Verdi",
  invalid: "Skriv inn et beløp i kroner, 0 eller mer.",
  useAutomatic: "Bruk den automatiske verdien",
  saved: "Verdien er lagret",
  cleared: "Tilbake til den automatiske verdien",
};

const messages = { en, no };

/**
 * Sets this month's value of one asset: an override for one that keeps itself up to date
 * (a loan, an estimate), the new value for one that is entered by hand. Accounts priced
 * from their trades are adjusted through their holdings instead.
 */
export function ValueDialog({ asset, portfolio }: { asset: PortfolioAsset; portfolio: Portfolio }) {
  const t = useMessages(messages);
  const common = useMessages(budgetMessages);
  const { locale } = useLocale();
  const now = currentYearMonth();
  const save = useSaveMonthValues(now);
  const automatic = isAutomatic(asset);
  const recorded = recordedValueIn(asset, now);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | undefined>();

  function send(ore: number | null) {
    save.mutate(
      { values: [{ assetId: asset.id, ore }] },
      {
        onSuccess: () => {
          toast.success(ore === null ? t.cleared : t.saved);
          setOpen(false);
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseKroner(draft);

    if (parsed.kind !== "amount" || parsed.ore < 0) {
      setError(t.invalid);
      return;
    }

    setError(undefined);
    send(parsed.ore);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          // Starts from what counts now, so a small correction is a small edit.
          setDraft(
            // An estimate carries øre; a starting point in whole kroner reads better.
            toInputValue(recorded ?? Math.round(portfolio.valuationOf(asset, now).ore / 100) * 100),
          );
          setError(undefined);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <PencilLine />
          {automatic ? t.override : t.update}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{automatic ? t.override : t.update}</DialogTitle>
            <DialogDescription>
              {(automatic ? t.overrideHint : t.updateHint)(monthLabel(now, locale))}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="asset-value">{t.value}</Label>
            <MoneyInput
              id="asset-value"
              value={draft}
              onValueChange={setDraft}
              aria-invalid={error !== undefined}
            />
            {error && <p className="text-destructive text-sm">{error}</p>}
          </div>

          <DialogFooter>
            {/* Only where an earlier value remains for the automatic one to carry on from. */}
            {automatic && recorded !== null && asset.values.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                className="sm:mr-auto"
                disabled={save.isPending}
                onClick={() => send(null)}
              >
                {t.useAutomatic}
              </Button>
            )}
            <DialogClose asChild>
              <Button variant="outline">{common.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={save.isPending}>
              {common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

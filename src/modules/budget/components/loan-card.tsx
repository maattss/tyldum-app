import { Landmark } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Chips } from "@/components/chips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { useAmounts } from "@/modules/budget/amounts";
import { MoneyInput } from "@/modules/budget/components/money-input";
import { termOn } from "@/modules/budget/domain/loan";
import type { Portfolio } from "@/modules/budget/domain/portfolio";
import { addMonths, currentYearMonth } from "@/modules/budget/domain/year-month";
import {
  type LoanDraft,
  type LoanErrors,
  loanDraftOf,
  readLoan,
} from "@/modules/budget/forms/loan";
import { localizeError } from "@/modules/budget/messages";
import { type AssetWithDetails, useSaveLoan } from "@/modules/budget/queries";

const en = {
  title: "Loan terms",
  hint: "With the terms, the balance is paid down between the values you record, and each month's term goes into the budget: interest and fees as a cost, the principal as saving. A balance you record yourself always takes over.",
  rate: "Interest rate",
  repayment: "Repayment",
  repayments: { annuity: "Annuity", serial: "Serial" },
  termLabels: {
    annuity: "Monthly payment, interest and principal",
    serial: "Principal each month",
  },
  fee: "Fee each term",
  thisMonth: "This month's term",
  interest: "Interest",
  principal: "Principal",
  fees: "Fee",
  total: "Paid in all",
  noBalance: "Record a balance to see this month's term.",
  save: "Save terms",
  update: "Update",
  remove: "Remove terms",
  saved: "Terms saved",
  removed: "Terms removed",
  saveFailed: "Could not save.",
  doubleCount:
    "If you have entered this loan as a fixed item too, delete that item, or it is counted twice.",
};

const no: typeof en = {
  title: "Lånevilkår",
  hint: "Med vilkårene nedbetales saldoen mellom verdiene du registrerer, og hver måneds termin går inn i budsjettet: renter og gebyr som kostnad, avdraget som sparing. En saldo du registrerer selv tar alltid over.",
  rate: "Rente",
  repayment: "Nedbetaling",
  repayments: { annuity: "Annuitet", serial: "Serielån" },
  termLabels: {
    annuity: "Terminbeløp, renter og avdrag",
    serial: "Avdrag per måned",
  },
  fee: "Termingebyr",
  thisMonth: "Denne månedens termin",
  interest: "Renter",
  principal: "Avdrag",
  fees: "Gebyr",
  total: "Betalt i alt",
  noBalance: "Registrer en saldo for å se denne månedens termin.",
  save: "Lagre vilkår",
  update: "Oppdater",
  remove: "Fjern vilkår",
  saved: "Vilkårene er lagret",
  removed: "Vilkårene er fjernet",
  saveFailed: "Kunne ikke lagre.",
  doubleCount:
    "Har du også lagt inn lånet som en fast post, slett den posten, ellers telles det to ganger.",
};

const messages = { en, no };

/** A mortgage's or loan's terms, and what this month's term comes to. */
export function LoanCard({ asset, portfolio }: { asset: AssetWithDetails; portfolio: Portfolio }) {
  const [draft, setDraft] = useState<LoanDraft>(() => loanDraftOf(asset.loan));
  const [errors, setErrors] = useState<LoanErrors>({});
  const save = useSaveLoan(asset.id);
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (asset.type !== "mortgage" && asset.type !== "loan") {
    return null;
  }

  const now = currentYearMonth();
  // The balance before this month's term: last month's, or this month's if it is the first.
  const before = portfolio.valuationOf(asset, addMonths(now, -1));
  const balance = before.source === "none" ? portfolio.valuationOf(asset, now) : before;
  const preview = readLoan(draft);
  const term =
    preview.ok && balance.source !== "none"
      ? termOn(balance.ore, { ...preview.input, feeOre: preview.input.feeOre ?? 0 })
      : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readLoan(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    save.mutate(result.input, {
      onSuccess: () => toast.success(t.saved),
      onError: () => toast.error(t.saveFailed),
    });
  }

  function remove() {
    save.mutate(null, {
      onSuccess: () => {
        toast.success(t.removed);
        setDraft(loanDraftOf(null));
      },
      onError: () => toast.error(t.saveFailed),
    });
  }

  const error = (field: keyof LoanDraft) =>
    errors[field] && (
      <p className="text-destructive text-sm">{localizeError(errors[field], locale)}</p>
    );

  return (
    <section id="loan" className="bg-card mt-6 scroll-mt-6 space-y-5 rounded-[20px] p-5">
      <div className="flex items-start gap-3">
        <Landmark className="text-muted-foreground mt-0.5 size-5" />
        <div>
          <h2 className="font-medium">{t.title}</h2>
          <p className="text-muted-foreground text-sm">{t.hint}</p>
        </div>
      </div>

      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="space-y-2">
          <Label>{t.repayment}</Label>
          <Chips
            label={t.repayment}
            value={draft.repayment}
            onChange={(repayment) => setDraft({ ...draft, repayment })}
            options={(["annuity", "serial"] as const).map((repayment) => ({
              value: repayment,
              label: t.repayments[repayment],
            }))}
          />
        </div>

        <div className="flex flex-wrap items-start gap-3">
          <div className="space-y-2">
            <Label htmlFor="loan-rate">{t.rate}</Label>
            <div className="relative w-28">
              <Input
                id="loan-rate"
                inputMode="decimal"
                className="pr-8 text-right tabular-nums"
                placeholder="4,95"
                value={draft.rate}
                onChange={(event) => setDraft({ ...draft, rate: event.target.value })}
                aria-invalid={errors.rate !== undefined}
                autoComplete="off"
              />
              <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
                %
              </span>
            </div>
            {error("rate")}
          </div>
          <div className="min-w-48 flex-1 space-y-2">
            <Label htmlFor="loan-term">{t.termLabels[draft.repayment]}</Label>
            <MoneyInput
              id="loan-term"
              value={draft.term}
              onValueChange={(term) => setDraft({ ...draft, term })}
              aria-invalid={errors.term !== undefined}
            />
            {error("term")}
          </div>
          <div className="w-36 space-y-2">
            <Label htmlFor="loan-fee">{t.fee}</Label>
            <MoneyInput
              id="loan-fee"
              value={draft.fee}
              onValueChange={(fee) => setDraft({ ...draft, fee })}
              aria-invalid={errors.fee !== undefined}
            />
            {error("fee")}
          </div>
        </div>

        <div className="bg-muted/50 rounded-xl px-4 py-3 text-sm" aria-live="polite">
          {term === null ? (
            <span className="text-muted-foreground">
              {balance.source === "none" ? t.noBalance : t.thisMonth}
            </span>
          ) : (
            <>
              <div className="mb-1 font-medium">{t.thisMonth}</div>
              {[
                [t.interest, term.interest],
                [t.principal, term.principal],
                [t.fees, term.fee],
                [t.total, term.interest + term.principal + term.fee],
              ].map(([label, ore]) => (
                <div key={label} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="tabular-nums">{kr(ore as number)}</span>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={save.isPending}>
            {asset.loan ? t.update : t.save}
          </Button>
          {asset.loan && (
            <Button type="button" variant="outline" onClick={remove} disabled={save.isPending}>
              {t.remove}
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-xs">{t.doubleCount}</p>
      </form>
    </section>
  );
}

import type { Valuation } from "@/modules/budget/domain/estimate";
import { budgetMessages } from "@/modules/budget/messages";
import { useMessages } from "@/lib/i18n/context";
import { useAmounts } from "../amounts";

/**
 * An asset's value, marked when it is an estimate rather than a figure the user recorded,
 * so an estimate is never mistaken for one.
 */
export function ValuationAmount({ valuation }: { valuation: Valuation }) {
  const { kr } = useAmounts();
  const common = useMessages(budgetMessages);

  return (
    <span className="inline-flex flex-col items-end">
      <span className="font-medium tabular-nums">{kr(valuation.ore)}</span>
      {valuation.source === "estimated" && (
        <span className="text-muted-foreground text-xs">{common.estimated}</span>
      )}
    </span>
  );
}

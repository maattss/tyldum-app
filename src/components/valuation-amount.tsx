import type { Valuation } from "@/lib/domain/estimate";
import { formatKr } from "@/lib/domain/money";

/**
 * An asset's value, marked when it is an estimate rather than a figure the user recorded,
 * so an estimate is never mistaken for one.
 */
export function ValuationAmount({ valuation }: { valuation: Valuation }) {
  return (
    <span className="inline-flex flex-col items-end">
      <span className="font-medium tabular-nums">{formatKr(valuation.ore)}</span>
      {valuation.source === "estimated" && (
        <span className="text-muted-foreground text-xs">estimated</span>
      )}
    </span>
  );
}

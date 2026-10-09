import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { formatKr, type Ore } from "@/modules/budget/domain/money";
import { cn } from "@/lib/utils";

type StatTileProps = {
  label: string;
  ore: Ore;
  /** Change to show under the figure, e.g. since last month. */
  delta?: Ore | null;
  /** What the delta compares against. Shown only with a delta, never on its own. */
  deltaLabel?: string;
  /** Always shown: explains the figure rather than qualifying a change. */
  caption?: ReactNode;
  /** False for what you owe, where a fall is the good news. */
  upIsGood?: boolean;
  hero?: boolean;
};

/**
 * One headline amount. Some data's job is a single number, not a chart.
 */
export function StatTile({
  label,
  ore,
  delta = null,
  deltaLabel,
  caption,
  upIsGood = true,
  hero = false,
}: StatTileProps) {
  const direction = delta === null || delta === 0 ? 0 : Math.sign(delta);
  const good = direction !== 0 && direction > 0 === upIsGood;
  const Arrow = direction > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <div className="bg-card rounded-xl border p-4">
      <div className="text-muted-foreground text-sm">{label}</div>
      {/* Proportional digits: equal-width ones make a large standalone number look loose. */}
      <div
        className={cn(
          "mt-1 font-semibold",
          hero ? "text-4xl sm:text-5xl" : "text-2xl",
          ore < 0 && "text-bad",
        )}
      >
        {formatKr(ore)}
      </div>
      {delta !== null && direction !== 0 && (
        <div className="mt-1.5 flex items-center gap-1 text-sm tabular-nums">
          {/* The arrow carries direction and colour carries good/bad, so neither relies on
              colour alone. */}
          <Arrow className={cn("size-4", good ? "text-good" : "text-bad")} aria-hidden />
          <span>{formatKr(Math.abs(delta))}</span>
          {deltaLabel && <span className="text-muted-foreground">{deltaLabel}</span>}
        </div>
      )}
      {caption && <div className="text-muted-foreground mt-1.5 text-sm">{caption}</div>}
    </div>
  );
}

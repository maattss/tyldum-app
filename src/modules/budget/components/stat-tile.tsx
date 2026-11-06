import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { type Ore } from "@/modules/budget/domain/money";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";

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
/**
 * Tiles side by side: three across from sm up, and on a phone two with a third under them
 * across the full width. A third of a phone is too narrow for "6 800 000 kr", whose
 * non-breaking spaces cannot wrap, so the amounts ran into each other.
 */
export function StatGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4",
        "max-sm:[&>:nth-child(3):last-child]:col-span-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StatTile({
  label,
  ore,
  delta = null,
  deltaLabel,
  caption,
  upIsGood = true,
  hero = false,
}: StatTileProps) {
  const { kr } = useAmounts();
  const direction = delta === null || delta === 0 ? 0 : Math.sign(delta);
  const good = direction !== 0 && direction > 0 === upIsGood;
  const Arrow = direction > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    // The hero figure is the page's card; the smaller ones sit in quiet tiles beside it.
    <div className={cn("bg-card min-w-0 rounded-card", hero ? "p-5" : "px-3.5 py-3")}>
      <div className={cn(hero ? "eyebrow" : "text-muted-foreground text-[13px]")}>{label}</div>
      {/* Proportional digits: equal-width ones make a large standalone number look loose. */}
      <div
        className={cn(
          "font-heading font-semibold tabular-nums",
          hero ? "figure mt-2 text-[2.75rem] sm:text-5xl" : "mt-0.5 text-xl",
          ore < 0 && "text-bad",
        )}
      >
        {kr(ore)}
      </div>
      {delta !== null && direction !== 0 && (
        <div
          className={cn(
            "mt-1.5 flex flex-wrap items-center gap-1 tabular-nums",
            hero ? "text-sm" : "text-xs",
          )}
        >
          {/* The arrow carries direction and colour carries good/bad, so neither relies on
              colour alone. */}
          <Arrow className={cn("size-4", good ? "text-good" : "text-bad")} aria-hidden />
          <span>{kr(Math.abs(delta))}</span>
          {deltaLabel && <span className="text-muted-foreground">{deltaLabel}</span>}
        </div>
      )}
      {caption && (
        <div className={cn("text-muted-foreground mt-1.5", hero ? "text-sm" : "text-xs")}>
          {caption}
        </div>
      )}
    </div>
  );
}

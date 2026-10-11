import { percentLabel } from "@/modules/budget/domain/cash-flow";
import { shares } from "@/modules/budget/domain/chart";
import type { AllocationSlice } from "@/modules/budget/domain/portfolio";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { useAmounts } from "../amounts";

const en = {
  empty: "No values recorded for this month.",
  description: "Asset allocation by type",
};

const no: typeof en = {
  empty: "Ingen verdier registrert for denne måneden.",
  description: "Fordeling av eiendeler etter type",
};

/**
 * What you own, by type, as one horizontal stacked bar with a full legend beneath.
 *
 * A bar rather than a donut: type names are long and several can be on screen at once.
 * Plain flexbox rather than a chart library, since a stacked bar has no geometry SVG would
 * help with. Segments are separated by a gap, never an outline. Every segment is named and
 * valued in the legend, which is required here: three light-mode palette slots sit under
 * 3:1 contrast, so colour alone may not carry identity.
 */
export function AllocationBar({ slices }: { slices: readonly AllocationSlice[] }) {
  const { kr, visible } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages({ en, no });

  if (slices.length === 0) {
    return (
      <div className="text-muted-foreground flex h-24 items-center justify-center rounded-lg border border-dashed text-sm">
        {t.empty}
      </div>
    );
  }

  const fractions = shares(slices.map((slice) => slice.ore));

  return (
    <div>
      <div className="flex h-7 w-full gap-0.5" role="img" aria-label={t.description}>
        {slices.map((slice, index) => (
          <div
            key={slice.type}
            className="h-full first:rounded-s-md last:rounded-e-md"
            style={{
              flex: `${fractions[index] ?? 0} 1 0%`,
              background: `var(--viz-${slice.seriesSlot})`,
            }}
            // Shares say much of what the amounts would, so they hide with them.
            title={
              visible
                ? `${slice.label[locale]}: ${kr(slice.ore)} (${percentLabel(fractions[index] ?? 0)}%)`
                : slice.label[locale]
            }
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {slices.map((slice, index) => (
          <li key={slice.type} className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: `var(--viz-${slice.seriesSlot})` }}
              />
              <span className="truncate">{slice.label[locale]}</span>
            </span>
            <span className="shrink-0 tabular-nums">
              {kr(slice.ore)}{" "}
              {visible && (
                <span className="text-muted-foreground">
                  {percentLabel(fractions[index] ?? 0)}%
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

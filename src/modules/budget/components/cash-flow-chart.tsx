import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { niceDomain, ticks } from "@/modules/budget/domain/chart";
import { type Ore } from "@/modules/budget/domain/money";
import { budgetMessages } from "@/modules/budget/messages";
import { useMessages } from "@/lib/i18n/context";
import { useAmounts } from "../amounts";

export type CashFlowPoint = { label: string; incomeOre: Ore | null; spendingOre: Ore | null };

const en = { description: "Income and spending per month" };
const no: typeof en = { description: "Inntekt og utgifter per måned" };

/**
 * Income and spending side by side per month.
 *
 * A month never entered has no bars rather than zero-height ones at the baseline. The
 * recent months table on the dashboard gives the same numbers as text.
 */
export function CashFlowChart({ points }: { points: readonly CashFlowPoint[] }) {
  const { kr, compact } = useAmounts();
  const domain = niceDomain(points.flatMap((point) => [point.incomeOre, point.spendingOre]));
  const t = useMessages({ en, no });
  const common = useMessages(budgetMessages);
  // Fixed slots: income is always blue and spending always orange, whatever is shown.
  const config = {
    incomeOre: { label: common.income, color: "var(--viz-1)" },
    spendingOre: { label: common.spending, color: "var(--viz-2)" },
  } satisfies ChartConfig;

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full" aria-label={t.description}>
      <BarChart
        data={[...points]}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        barGap={2}
        barCategoryGap="25%"
      >
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
        <YAxis
          domain={domain}
          ticks={ticks(domain)}
          tickFormatter={(ore: number) => compact(ore)}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          content={
            <ChartTooltipContent
              formatter={(ore, key) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-[2px]"
                      style={{ background: `var(--color-${String(key)})` }}
                    />
                    <span className="text-muted-foreground">
                      {config[key as keyof typeof config].label}
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{kr(Number(ore))}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {/* Rounded at the data end only, so each bar stays anchored to the baseline. */}
        <Bar
          dataKey="incomeOre"
          fill="var(--color-incomeOre)"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        />
        <Bar
          dataKey="spendingOre"
          fill="var(--color-spendingOre)"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}

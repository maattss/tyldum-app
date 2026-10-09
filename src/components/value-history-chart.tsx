import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { niceDomain, ticks } from "@/lib/domain/chart";
import { formatCompact, formatKr, type Ore } from "@/lib/domain/money";

export type ValuePoint = { label: string; ore: Ore };

type ValueHistoryChartProps = {
  points: readonly ValuePoint[];
  /** The series colour, a CSS variable reference such as var(--viz-2). */
  color: string;
  /** Names the series in the tooltip and for screen readers. */
  name: string;
};

/**
 * One series over time as a line with a light area wash, for an asset's value history.
 *
 * The y-axis always includes zero and ends on round numbers (niceDomain), so the area
 * reads as measured from zero rather than from an arbitrary floor. Hovering shows the
 * exact value; the recorded-values table below the chart is the accessible view of the
 * same numbers.
 */
export function ValueHistoryChart({ points, color, name }: ValueHistoryChartProps) {
  const domain = niceDomain(points.map((point) => point.ore));
  const config = { ore: { label: name, color } } satisfies ChartConfig;

  return (
    <ChartContainer
      config={config}
      className="aspect-auto h-64 w-full"
      aria-label={`${name} value history`}
    >
      <AreaChart data={[...points]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis
          domain={domain}
          ticks={ticks(domain)}
          tickFormatter={(ore: number) => formatCompact(ore)}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={
            <ChartTooltipContent
              indicator="line"
              // Replaces the whole tooltip row in shadcn's component, so it names the
              // series as well as giving the amount.
              formatter={(ore) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">{name}</span>
                  <span className="font-medium tabular-nums">{formatKr(Number(ore))}</span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="ore"
          type="linear"
          stroke="var(--color-ore)"
          strokeWidth={2}
          fill="var(--color-ore)"
          fillOpacity={0.12}
          // A single recorded value has no line to draw, so it gets a visible dot instead.
          dot={points.length === 1 ? { r: 4, fill: "var(--color-ore)", strokeWidth: 0 } : false}
          activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { niceDomain, ticks, zoomedDomain } from "@/modules/budget/domain/chart";
import { type Ore } from "@/modules/budget/domain/money";
import { useAmounts } from "../amounts";

/** One point of the series; null means "not recorded", drawn as a gap, never as zero. */
export type TrendPoint = { label: string; ore: Ore | null };

type TrendChartProps = {
  points: readonly TrendPoint[];
  /** The series colour, a CSS variable reference such as var(--viz-2). */
  color: string;
  /** Names the series in the tooltip. */
  name: string;
  /** Describes the chart for screen readers. */
  description: string;
  /**
   * Fits the axis to the values instead of starting it at zero, and draws the line
   * without its area wash, which would otherwise read as measured from the floor.
   */
  zoom?: boolean;
};

/**
 * One series over time as a line with a light area wash: an asset's history, net worth.
 *
 * The y-axis always includes zero and ends on round numbers (niceDomain), so the area
 * reads as measured from zero, and net worth may dip below it. A null breaks the line:
 * "not measured" is a different claim from "worth nothing", and drawing it as zero would
 * show a plunge that never happened. Hovering gives exact values; each page also shows
 * the same numbers as text.
 */
export function TrendChart({ points, color, name, description, zoom = false }: TrendChartProps) {
  const { kr, compact } = useAmounts();
  const domain = (zoom ? zoomedDomain : niceDomain)(points.map((point) => point.ore));
  const config = { ore: { label: name, color } } satisfies ChartConfig;

  // A recorded month with gaps on both sides has no line to draw, so it gets a dot.
  const isolated = (index: number) =>
    points[index]?.ore !== null &&
    (points[index - 1]?.ore ?? null) === null &&
    (points[index + 1]?.ore ?? null) === null;

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full" aria-label={description}>
      <AreaChart data={[...points]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis
          domain={domain}
          ticks={ticks(domain)}
          tickFormatter={(ore: number) => compact(ore)}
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
                  <span className="font-medium tabular-nums">{kr(Number(ore))}</span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="ore"
          type="linear"
          connectNulls={false}
          stroke="var(--color-ore)"
          strokeWidth={2}
          fill="var(--color-ore)"
          fillOpacity={zoom ? 0 : 0.12}
          dot={({ index, cx, cy }) =>
            isolated(index) ? (
              <circle key={index} cx={cx} cy={cy} r={4} fill="var(--color-ore)" />
            ) : (
              <g key={index} />
            )
          }
          activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

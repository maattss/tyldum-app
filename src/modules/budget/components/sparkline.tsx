import { Line, LineChart, YAxis } from "recharts";
import type { Ore } from "@/modules/budget/domain/money";

/**
 * A trend's shape in a 96×28 box, beside a figure that states the actual value.
 *
 * Scaled to the series' own range rather than from zero: a sparkline is a shape, not a
 * scale, so a flat line means "no change" rather than "small". Decorative to assistive
 * technology (the value next to it carries the information), and blank below two points,
 * where there is no shape to show.
 */
export function Sparkline({ values, color }: { values: readonly Ore[]; color: string }) {
  if (values.length < 2) {
    return <span className="inline-block h-7 w-24" aria-hidden />;
  }

  const data = values.map((ore, index) => ({ index, ore }));
  const last = data.length - 1;

  return (
    <LineChart
      width={96}
      height={28}
      data={data}
      aria-hidden
      margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
    >
      <YAxis hide domain={["dataMin", "dataMax"]} />
      <Line
        dataKey="ore"
        stroke={color}
        strokeWidth={2}
        strokeOpacity={0.6}
        isAnimationActive={false}
        // Only the latest point is marked: that is the value the figure beside it states.
        dot={({ index, cx, cy }) =>
          index === last ? (
            <circle key={index} cx={cx} cy={cy} r={2.5} fill={color} />
          ) : (
            <g key={index} />
          )
        }
      />
    </LineChart>
  );
}

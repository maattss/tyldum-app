import { SPARKLINE, sparklinePoints } from "@/modules/budget/domain/chart";
import type { Ore } from "@/modules/budget/domain/money";

const { width: WIDTH, height: HEIGHT } = SPARKLINE;

/**
 * A trend's shape in a 96×28 box, beside a figure that states the actual value.
 *
 * Scaled to the series' own range rather than from zero: a sparkline is a shape, not a
 * scale, so a flat line means "no change" rather than "small". Decorative to assistive
 * technology (the value next to it carries the information), and blank below two points,
 * where there is no shape to show.
 *
 * Plain SVG rather than Recharts, so the assets list does not load the chart library for
 * a line per row.
 */
export function Sparkline({ values, color }: { values: readonly Ore[]; color: string }) {
  if (values.length < 2) {
    return <span className="inline-block h-7 w-24" aria-hidden />;
  }

  const points = sparklinePoints(values);
  const last = points[points.length - 1] ?? { x: 0, y: 0 };

  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
      <polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeOpacity={0.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Only the latest point is marked: that is the value the figure beside it states. */}
      <circle cx={last.x} cy={last.y} r={2.5} fill={color} />
    </svg>
  );
}

import { type ComponentProps, lazy, Suspense } from "react";

// Recharts is the largest library in the app (about 90 kB compressed), so the charts load
// on their own and the page around them shows at once. The fallback keeps their height,
// so nothing moves when they arrive.
const LazyTrendChart = lazy(async () => ({
  default: (await import("./trend-chart")).TrendChart,
}));
const LazyCashFlowChart = lazy(async () => ({
  default: (await import("./cash-flow-chart")).CashFlowChart,
}));

function ChartSpace() {
  return <div className="h-64 w-full" aria-hidden />;
}

export function TrendChart(props: ComponentProps<typeof LazyTrendChart>) {
  return (
    <Suspense fallback={<ChartSpace />}>
      <LazyTrendChart {...props} />
    </Suspense>
  );
}

export function CashFlowChart(props: ComponentProps<typeof LazyCashFlowChart>) {
  return (
    <Suspense fallback={<ChartSpace />}>
      <LazyCashFlowChart {...props} />
    </Suspense>
  );
}

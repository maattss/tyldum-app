import type { ReactNode } from "react";
import { Link } from "react-router";

/** One line in the home page's list: what it is on the left, its figure on the right. */
export function HomeRow({
  to,
  label,
  children,
}: {
  to: string;
  label: string;
  children?: ReactNode;
}) {
  // The link stretches over the whole row, so the figure is part of the target too; a
  // button in the figure (the budget's eye) stays on top and keeps its own tap.
  return (
    <div className="tap hover:text-highlight relative flex min-h-14 items-center justify-between gap-4">
      <Link to={to} className="flex-1 py-4 text-[15px] after:absolute after:inset-0">
        {label}
      </Link>
      <span className="pointer-events-none relative [&_button]:pointer-events-auto">
        {children}
      </span>
    </div>
  );
}

/** A figure in a home row, in the condensed face. */
export function HomeFigure({ children }: { children: ReactNode }) {
  return (
    <span className="font-heading animate-in fade-in text-xl font-semibold tabular-nums duration-500">
      {children}
    </span>
  );
}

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
  return (
    <div className="flex min-h-14 items-center justify-between gap-4">
      <Link to={to} className="hover:text-highlight flex-1 py-4 text-[15px]">
        {label}
      </Link>
      {children}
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

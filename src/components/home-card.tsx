import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

/**
 * A card on home: a small label (and its module's icon) that leads to the module, an
 * optional figure or button on the right of it, and what the module has to say under it.
 */
export function HomeCard({
  to,
  icon: Icon,
  label,
  aside,
  children,
  className,
}: {
  to: string;
  icon?: ComponentType<{ className?: string }>;
  label: string;
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "bg-card animate-in fade-in flex flex-col rounded-card p-5 duration-500",
        className,
      )}
    >
      <div className="-mt-1 mb-3 flex min-h-8 items-center justify-between gap-3">
        <Link
          to={to}
          className="tap eyebrow hover:text-highlight -mx-2 flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5"
        >
          {Icon && <Icon className="text-highlight size-4" />}
          {label}
        </Link>
        {aside}
      </div>
      {children}
    </section>
  );
}

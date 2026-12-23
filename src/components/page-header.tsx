import type { ReactNode } from "react";

/**
 * A page's title, with anything that belongs beside it (an add button, the amounts eye)
 * always at the top right of the title, and an optional line under both. The actions
 * no longer wrap under a long subtitle, so they sit in the same place on every page.
 */
export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3">
      <h1 className="page-title min-w-0 break-words">{title}</h1>
      {children && <div className="flex items-center gap-2 pt-0.5">{children}</div>}
      {subtitle && (
        <p className="text-muted-foreground col-span-2 mt-1.5 text-sm text-pretty">{subtitle}</p>
      )}
    </div>
  );
}

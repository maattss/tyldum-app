import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

/**
 * One row of a list with thin dividers (the lists are not cards): a title, a muted line
 * under it, and something before or after. With `to` the whole row is a link and ends in
 * a chevron; without, the trailing slot can hold a button.
 */
export function ListRow({
  to,
  title,
  meta,
  leading,
  trailing,
  className,
}: {
  to?: string;
  title: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) {
  const content = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block text-base">{title}</span>
        {meta && <span className="text-muted-foreground block text-[13px]">{meta}</span>}
      </span>
      {trailing}
      {to && (
        <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
      )}
    </>
  );
  const classes = cn("flex min-h-14 items-center gap-3 py-3", className);

  return to ? (
    <Link to={to} className={cn(classes, "group hover:text-highlight transition-colors")}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  );
}

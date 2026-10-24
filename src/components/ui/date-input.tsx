import type * as React from "react";
import { formatDateValue } from "@/lib/date-value";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

/**
 * A date or month field that keeps to its box on an iPhone.
 *
 * Safari gives a native date field a width of its own that no CSS took away: it ran past
 * the due date's dialog (2026-10-24), after `min-width`, `appearance` and the grid all
 * had been tried. So the box and the value shown are drawn here, and the native field lies
 * over them, invisible and clipped by the box, only to be tapped: it still opens the
 * phone's own picker, and carries the value, the label's `for`, `required` and the rest.
 *
 * Use this for every date and month field; a test fails on a bare `type="date"`.
 */
export function DateInput({
  type = "date",
  value,
  placeholder,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "value"> & {
  type?: "date" | "month";
  value: string;
}) {
  const { locale } = useLocale();
  const shown = formatDateValue(type, value, locale);

  return (
    <div
      data-slot="date-input"
      className={cn(
        "border-input relative flex h-11 w-full min-w-0 items-center overflow-hidden rounded-lg border bg-transparent px-3 text-base transition-colors md:h-9 md:text-sm dark:bg-input/30",
        "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
        "has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-3 has-[input[aria-invalid=true]]:ring-destructive/20",
        "has-[input:disabled]:opacity-50",
        className,
      )}
    >
      <span className={cn("truncate", shown === null && "text-muted-foreground")} aria-hidden>
        {shown ?? placeholder ?? ""}
      </span>
      <input
        type={type}
        value={value}
        // Over the whole box, so a tap anywhere opens the picker; on a computer a click
        // opens it too, rather than editing digits nobody can see.
        onClick={(event) => {
          try {
            event.currentTarget.showPicker();
          } catch {
            // Not allowed here (or not supported): focusing the field still works.
          }
        }}
        className="absolute inset-0 h-full w-full min-w-0 cursor-pointer appearance-none opacity-0"
        {...props}
      />
    </div>
  );
}

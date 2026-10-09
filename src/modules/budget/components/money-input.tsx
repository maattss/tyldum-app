import { type ComponentProps, useLayoutEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { caretAfterFormat, formatWhileTyping } from "@/modules/budget/domain/money-input";
import { cn } from "@/lib/utils";

type MoneyInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: string;
  onValueChange: (value: string) => void;
};

/**
 * A kroner field that groups thousands as you type ("62 000"), keeping the caret where it
 * was even when a separator appears or disappears in front of it.
 *
 * The value stays the displayed text; callers turn it into øre with parseKroner() when
 * saving. Reformatting is cosmetic and never decides what number is stored.
 */
export function MoneyInput({ value, onValueChange, className, ...props }: MoneyInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);

  // Restore the caret after React has written the reformatted value to the DOM.
  useLayoutEffect(() => {
    if (pendingCaret.current !== null && input.current === document.activeElement) {
      input.current?.setSelectionRange(pendingCaret.current, pendingCaret.current);
    }

    pendingCaret.current = null;
  });

  return (
    <div className="relative">
      <Input
        ref={input}
        inputMode="decimal"
        autoComplete="off"
        className={cn("pr-9 text-right tabular-nums", className)}
        value={value}
        onChange={(event) => {
          const raw = event.target.value;
          const formatted = formatWhileTyping(raw);

          pendingCaret.current = caretAfterFormat(
            raw,
            event.target.selectionStart ?? raw.length,
            formatted,
          );
          onValueChange(formatted);
        }}
        {...props}
      />
      <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
        kr
      </span>
    </div>
  );
}

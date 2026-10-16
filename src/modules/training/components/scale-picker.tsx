import { cn } from "@/lib/utils";

/**
 * A 1-10 rating as a row of buttons: one tap with a thumb, no slider to fight. Tapping the
 * chosen value again clears it, when clearing is allowed.
 */
export function ScalePicker({
  label,
  value,
  onChange,
  min = 1,
  max = 10,
  allowClear = true,
  lowLabel,
  highLabel,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  allowClear?: boolean;
  lowLabel?: string;
  highLabel?: string;
}) {
  const values = Array.from({ length: max - min + 1 }, (_, index) => min + index);

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div
        className="grid overflow-hidden rounded-2xl border"
        style={{ gridTemplateColumns: `repeat(${values.length}, 1fr)` }}
      >
        {values.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(value === option && allowClear ? null : option)}
            className={cn(
              "h-11 text-[15px] tabular-nums transition-colors active:bg-muted",
              value === option
                ? "bg-muted text-highlight font-semibold"
                : "text-muted-foreground hover:bg-muted/60",
            )}
          >
            {option}
          </button>
        ))}
      </div>
      {(lowLabel || highLabel) && (
        <div className="text-muted-foreground mt-1 flex justify-between text-xs">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </fieldset>
  );
}

import { cn } from "@/lib/utils";

/**
 * A row of rounded buttons choosing one value: a filter, a category, a session. Each is
 * 44 px high, so it is easy to hit with a thumb.
 */
export function Chips<T extends string | number | null>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** What the row chooses, for screen readers. */
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "press min-h-11 rounded-full border px-4 text-sm",
            option.value === value
              ? "bg-muted text-highlight border-transparent font-semibold"
              : "hover:bg-muted",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

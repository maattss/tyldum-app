import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** The round box a to-do is ticked off with: a 44 px target around a 22 px ring. */
export function Tick({
  done,
  disabled,
  label,
  onClick,
}: {
  done: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="press group -ml-2.5 flex size-11 shrink-0 items-center justify-center"
    >
      <span
        className={cn(
          "flex size-[22px] items-center justify-center rounded-full border-[1.5px] transition-colors",
          done
            ? "bg-foreground border-foreground text-background"
            : "border-muted-foreground group-hover:border-foreground",
        )}
      >
        {done && <Check className="size-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

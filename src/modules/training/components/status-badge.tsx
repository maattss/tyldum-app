import { Check, CircleDot, SkipForward } from "lucide-react";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { WORKOUT_STATE_LABELS, type WorkoutState } from "../domain/kinds";

const icons = { in_progress: CircleDot, completed: Check, skipped: SkipForward };

export function StatusBadge({ state, className }: { state: WorkoutState; className?: string }) {
  const { locale } = useLocale();
  const Icon = icons[state];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        state === "completed" && "bg-highlight/10 text-highlight",
        state === "skipped" && "bg-muted text-muted-foreground",
        state === "in_progress" && "text-highlight border-highlight/40 border",
        className,
      )}
    >
      <Icon className="size-3" />
      {WORKOUT_STATE_LABELS[state][locale]}
    </span>
  );
}

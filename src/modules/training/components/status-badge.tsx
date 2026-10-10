import { Check, Circle, SkipForward } from "lucide-react";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { WORKOUT_STATUS_LABELS, type WorkoutStatus } from "../domain/kinds";

const icons = { planned: Circle, completed: Check, skipped: SkipForward };

export function StatusBadge({ status, className }: { status: WorkoutStatus; className?: string }) {
  const { locale } = useLocale();
  const Icon = icons[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        status === "completed" && "bg-primary/10 text-primary",
        status === "skipped" && "bg-muted text-muted-foreground",
        status === "planned" && "text-muted-foreground border",
        className,
      )}
    >
      <Icon className="size-3" />
      {WORKOUT_STATUS_LABELS[status][locale]}
    </span>
  );
}

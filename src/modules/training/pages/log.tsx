import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { StatusBadge } from "../components/status-badge";
import { formatDay } from "../format";
import { trainingMessages } from "../messages";
import { useWorkouts } from "../queries";

const en = {
  title: "Log",
  subtitle: "Every session done, newest first.",
  none: "Nothing logged yet.",
};

const no: typeof en = {
  title: "Logg",
  subtitle: "Alle øktene du har gjort, nyeste først.",
  none: "Ingenting logget ennå.",
};

const messages = { en, no };

export function LogPage() {
  const workouts = useWorkouts();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.subtitle}</p>
      </div>

      {workouts.isPending ? (
        <Skeleton className="h-64" />
      ) : workouts.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : workouts.data.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.none}</p>
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {workouts.data.map((workout) => (
            <li key={workout.id}>
              <Link
                to={`/training/workouts/${workout.id}`}
                className="hover:bg-muted/50 flex items-center gap-3 px-4 py-3"
              >
                <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold">
                  {workout.label}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{workout.name}</span>
                  <span className="text-muted-foreground block text-xs">
                    {formatDay(workout.performedOn, locale)} · {common.sets(workout.sets)}
                    {workout.perceivedExertion ? ` · RPE ${workout.perceivedExertion}` : ""}
                  </span>
                </span>
                {workout.state !== "completed" && <StatusBadge state={workout.state} />}
                <ChevronRight className="text-muted-foreground size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

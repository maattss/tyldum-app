import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { ProgressList } from "../components/progress-list";
import { StatusBadge } from "../components/status-badge";
import { formatDay } from "../format";
import { trainingMessages } from "../messages";
import { useWorkouts } from "../queries";
import { PageHeader } from "@/components/page-header";
import { ListRow } from "@/components/list-row";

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
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <ProgressList />

      {workouts.isPending ? (
        <Skeleton className="h-64" />
      ) : workouts.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : workouts.data.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.none}</p>
      ) : (
        <ul className="divide-y">
          {workouts.data.map((workout) => (
            <li key={workout.id}>
              <ListRow
                to={`/training/workouts/${workout.id}`}
                leading={
                  <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold">
                    {workout.label}
                  </span>
                }
                title={workout.name}
                meta={
                  `${formatDay(workout.performedOn, locale)} · ${common.sets(workout.sets)}` +
                  (workout.rating
                    ? ` · ${workout.rating}/6`
                    : workout.perceivedExertion
                      ? ` · RPE ${workout.perceivedExertion}`
                      : "")
                }
                trailing={workout.state !== "completed" && <StatusBadge state={workout.state} />}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { ChevronLeft, ChevronRight, Dumbbell, MessageCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { CheckInCard } from "../components/check-in-card";
import { StatusBadge } from "../components/status-badge";
import { today, weekEndDate, weekStartDate, workoutDate } from "../domain/dates";
import { describeTargets, formatDay, formatShortDate } from "../format";
import { trainingMessages } from "../messages";
import { type ProgramTree, type ProgramWorkout, useActiveProgram } from "../queries";
import { exerciseName } from "../domain/exercise-names";

const en = {
  title: "This week",
  today: "Today",
  restWeek: "No workouts planned this week.",
  previousWeek: "Previous week",
  nextWeek: "Next week",
  backToThisWeek: "Back to this week",
  askCoach: "Ask the coach",
  exercises: (count: number) => (count === 1 ? "1 exercise" : `${count} exercises`),
  logged: (count: number) => `${count} logged`,
};

const no: typeof en = {
  title: "Denne uken",
  today: "I dag",
  restWeek: "Ingen økter planlagt denne uken.",
  previousWeek: "Forrige uke",
  nextWeek: "Neste uke",
  backToThisWeek: "Tilbake til denne uken",
  askCoach: "Spør coachen",
  exercises: (count: number) => (count === 1 ? "1 øvelse" : `${count} øvelser`),
  logged: (count: number) => `${count} logget`,
};

const messages = { en, no };

export function ThisWeekPage() {
  const program = useActiveProgram();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);

  return (
    <div className="max-w-3xl">
      {program.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : program.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : program.data === null ? (
        <NoProgram />
      ) : (
        <Week program={program.data} title={t.title} />
      )}
    </div>
  );
}

export function NoProgram() {
  const common = useMessages(trainingMessages);

  return (
    <div className="bg-card flex flex-col items-start gap-3 rounded-xl border p-6">
      <Dumbbell className="text-primary size-8" />
      <h1 className="text-xl font-semibold tracking-tight">{common.noProgramTitle}</h1>
      <p className="text-muted-foreground text-sm">{common.noProgramBody}</p>
      <Button asChild>
        <Link to="/training/start">{common.getStarted}</Link>
      </Button>
    </div>
  );
}

function Week({ program, title }: { program: ProgramTree; title: string }) {
  const [weekNumber, setWeekNumber] = useState(program.currentWeek);
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const week = program.weeks.find((candidate) => candidate.weekNumber === weekNumber);
  const isThisWeek = weekNumber === program.currentWeek;
  const range = `${formatShortDate(weekStartDate(program.startDate, weekNumber), locale)} – ${formatShortDate(
    weekEndDate(program.startDate, weekNumber),
    locale,
  )}`;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isThisWeek ? title : common.week(weekNumber, program.totalWeeks)}
          </h1>
          <p className="text-muted-foreground text-sm">
            {program.name} · {isThisWeek ? common.week(weekNumber, program.totalWeeks) : range}
            {week?.isDeload ? ` · ${common.deload}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label={t.previousWeek}
            disabled={weekNumber <= 1}
            onClick={() => setWeekNumber(weekNumber - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={t.nextWeek}
            disabled={weekNumber >= program.totalWeeks}
            onClick={() => setWeekNumber(weekNumber + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      {!isThisWeek && (
        <Button
          variant="link"
          className="mb-3 h-auto p-0"
          onClick={() => setWeekNumber(program.currentWeek)}
        >
          {t.backToThisWeek}
        </Button>
      )}

      {week?.focus && !week.isDeload && (
        <p className="text-muted-foreground mb-4 text-sm">{week.focus}</p>
      )}

      {!week || week.workouts.length === 0 ? (
        <p className="text-muted-foreground bg-card rounded-xl border p-5 text-sm">{t.restWeek}</p>
      ) : (
        <ul className="space-y-3">
          {week.workouts.map((workout) => (
            <li key={workout.id}>
              <WorkoutCard
                workout={workout}
                date={workoutDate(program.startDate, weekNumber, workout.dayOfWeek)}
              />
            </li>
          ))}
        </ul>
      )}

      {/* How the week is going belongs to the week the calendar is in. */}
      {isThisWeek && (
        <div className="mt-4">
          <CheckInCard />
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/training/coach">
            <MessageCircle />
            {t.askCoach}
          </Link>
        </Button>
      </div>
    </>
  );
}

function WorkoutCard({ workout, date }: { workout: ProgramWorkout; date: string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const isToday = date === today();
  const logged = workout.exercises.reduce((sum, exercise) => sum + exercise.loggedSets, 0);

  return (
    <Link
      to={`/training/workouts/${workout.id}`}
      className={cn(
        "bg-card hover:bg-muted/50 block rounded-xl border p-4 transition-colors",
        isToday && "border-primary ring-primary/20 ring-2",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {isToday ? `${t.today} · ` : ""}
            {formatDay(date, locale)}
          </p>
          <h2 className="truncate font-semibold">{workout.name}</h2>
        </div>
        <StatusBadge status={workout.status} />
      </div>
      <ul className="text-muted-foreground mt-2 space-y-0.5 text-sm">
        {workout.exercises.map((exercise) => (
          <li key={exercise.id} className="flex justify-between gap-3">
            <span className="text-foreground truncate">
              {exerciseName(exercise.exercise.name, locale)}
            </span>
            <span className="shrink-0 tabular-nums">{describeTargets(exercise, locale)}</span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground mt-2 text-xs">
        {t.exercises(workout.exercises.length)}
        {logged > 0 ? ` · ${t.logged(logged)}` : ""}
      </p>
    </Link>
  );
}

import { AlertTriangle, CalendarClock, Dumbbell, MessageCircle, Play } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { CheckInCard } from "../components/check-in-card";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { describeTargets, formatShortDate } from "../format";
import { trainingMessages } from "../messages";
import { type ProgramSession, type TodaySummary, useStartWorkout, useToday } from "../queries";

const en = {
  title: "Next session",
  inProgress: "Workout in progress",
  carryOn: "Carry on",
  start: "Start session",
  other: "Another session instead",
  optional: "optional",
  yesterday: (label: string) =>
    `You trained ${label} yesterday. Two days in a row has cost the second session reps before; an optional session or a rest day may be better today.`,
  thisWeek: (count: number) =>
    count === 1 ? "1 session this week" : `${count} sessions this week`,
  aim: "aim for 2–3",
  upcoming: (name: string, date: string) => `${name} starts ${date}.`,
  startFailed: "Could not start the session. Try again.",
  askCoach: "Ask the coach",
  exercises: (count: number) => (count === 1 ? "1 exercise" : `${count} exercises`),
};

const no: typeof en = {
  title: "Neste økt",
  inProgress: "Økt pågår",
  carryOn: "Fortsett",
  start: "Start økten",
  other: "En annen økt i stedet",
  optional: "valgfri",
  yesterday: (label: string) =>
    `Du trente ${label} i går. To dager på rad har kostet den andre økten reps før; en valgfri økt eller en hviledag kan være bedre i dag.`,
  thisWeek: (count: number) => (count === 1 ? "1 økt denne uka" : `${count} økter denne uka`),
  aim: "mål 2–3",
  // The Norwegian short date already ends with a full stop: "20. okt."
  upcoming: (name: string, date: string) => `${name} starter ${date}`,
  startFailed: "Kunne ikke starte økten. Prøv igjen.",
  askCoach: "Spør coachen",
  exercises: (count: number) => (count === 1 ? "1 øvelse" : `${count} øvelser`),
};

const messages = { en, no };

export function NextSessionPage() {
  const summary = useToday();
  const common = useMessages(trainingMessages);

  return (
    <div className="max-w-3xl">
      {summary.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-48" />
        </div>
      ) : summary.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : summary.data.program === null || summary.data.phase === null ? (
        <div className="bg-card flex flex-col items-start gap-3 rounded-xl border p-6">
          <Dumbbell className="text-primary size-8" />
          <p className="text-muted-foreground text-sm">{common.noProgram}</p>
        </div>
      ) : (
        <Today summary={summary.data} />
      )}
    </div>
  );
}

function Today({ summary }: { summary: TodaySummary }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const navigate = useNavigate();
  const start = useStartWorkout();
  const phase = summary.phase!;
  const next = phase.sessions.find((session) => session.id === summary.nextSessionId);
  const others = phase.sessions.filter((session) => session.id !== next?.id);

  function begin(session: ProgramSession) {
    start.mutate(session.id, {
      onSuccess: (workout) => void navigate(`/training/workouts/${workout.id}`),
      onError: () => toast.error(t.startFailed),
    });
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground text-sm">
          {[
            summary.program!.name,
            // One phase is the program itself; only name phases when there are several.
            summary.program!.phases.length > 1 ? phase.name : null,
            `${t.thisWeek(summary.thisWeek)} (${t.aim})`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      {summary.upcoming && (
        <p className="bg-muted/50 mb-4 flex items-center gap-2 rounded-xl p-3 text-sm">
          <CalendarClock className="size-4 shrink-0" />
          {t.upcoming(summary.upcoming.name, formatShortDate(summary.upcoming.startsOn, locale))}
        </p>
      )}

      {summary.inProgress ? (
        <section className="bg-card border-primary ring-primary/20 mb-4 rounded-xl border p-4 ring-2">
          <p className="text-primary text-xs font-semibold tracking-wide uppercase">
            {t.inProgress}
          </p>
          <h2 className="mb-3 text-lg font-semibold">
            {summary.inProgress.label}: {summary.inProgress.name}
          </h2>
          <Button asChild size="lg">
            <Link to={`/training/workouts/${summary.inProgress.id}`}>
              <Play />
              {t.carryOn}
            </Link>
          </Button>
        </section>
      ) : (
        next && (
          <>
            {summary.yesterday && (
              <p className="mb-4 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                {t.yesterday(summary.yesterday.label)}
              </p>
            )}
            <SessionCard session={next} onStart={() => begin(next)} starting={start.isPending} />
          </>
        )
      )}

      {!summary.inProgress && others.length > 0 && (
        <section className="mt-6">
          <h2 className="text-muted-foreground mb-2 text-sm font-semibold">{t.other}</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {others.map((session) => (
              <li key={session.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {session.label}: {session.name}
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    {t.exercises(session.exercises.length)}
                    {session.optional ? ` · ${t.optional}` : ""}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={start.isPending}
                  onClick={() => begin(session)}
                >
                  <Play />
                  {t.start}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6">
        <CheckInCard />
      </div>

      <div className="mt-6">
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

function SessionCard({
  session,
  onStart,
  starting,
}: {
  session: ProgramSession;
  onStart: () => void;
  starting: boolean;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <section className="bg-card rounded-xl border p-4">
      <div className="mb-3 flex items-baseline gap-2">
        <span className="bg-primary text-primary-foreground rounded-md px-2 py-0.5 text-sm font-bold">
          {session.label}
        </span>
        <h2 className="text-lg font-semibold">{session.name}</h2>
      </div>
      {session.notes && <p className="text-muted-foreground mb-2 text-sm">{session.notes}</p>}
      <ul className="text-muted-foreground mb-4 space-y-1 text-sm">
        {session.exercises.map((exercise) => (
          <li key={exercise.id} className="flex justify-between gap-3">
            <span className="text-foreground truncate">
              {exercise.superset ? (
                <span className="text-primary mr-1 text-xs font-semibold">{exercise.superset}</span>
              ) : null}
              {exerciseName(exercise.exercise.name, locale)}
            </span>
            <span className="shrink-0 tabular-nums">
              {describeTargets(exercise, locale, {
                added: addsToBodyweight(exercise.exercise.name),
              })}
            </span>
          </li>
        ))}
      </ul>
      <Button size="lg" className="w-full sm:w-auto" disabled={starting} onClick={onStart}>
        <Play />
        {t.start}
      </Button>
    </section>
  );
}

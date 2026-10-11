import { AlertTriangle, CalendarClock, Dumbbell, MessageCircle, Play } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { CheckInCard } from "../components/check-in-card";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { describeTargets, formatShortDate } from "../format";
import { trainingMessages } from "../messages";
import { type ProgramSession, type TodaySummary, useToday } from "../queries";
import { useBeginWorkout } from "../use-begin-workout";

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
        <div className="bg-card flex flex-col items-start gap-3 rounded-[20px] p-6">
          <Dumbbell className="text-highlight size-8" />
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
  const { begin: beginSession, starting } = useBeginWorkout();
  const phase = summary.phase!;
  const next = phase.sessions.find((session) => session.id === summary.nextSessionId);
  const others = phase.sessions.filter((session) => session.id !== next?.id);

  const begin = (session: ProgramSession) => beginSession(session.id);

  return (
    <>
      <div className="mb-5">
        <h1 className="page-title">{t.title}</h1>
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
        <section className="bg-card mb-4 rounded-[20px] p-5">
          <p className="text-highlight text-[13px]">{t.inProgress}</p>
          <h2 className="font-heading mb-4 text-[2rem] leading-tight font-bold">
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
              <p className="mb-4 flex gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                {t.yesterday(summary.yesterday.label)}
              </p>
            )}
            <SessionCard
              session={next}
              weights={summary.suggestedWeights}
              onStart={() => begin(next)}
              starting={starting}
            />
          </>
        )
      )}

      {!summary.inProgress && others.length > 0 && (
        <section className="mt-6">
          <h2 className="text-muted-foreground mb-2 text-sm font-semibold">{t.other}</h2>
          <ul className="bg-card divide-y rounded-[20px]">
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
                  disabled={starting}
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
  weights,
  onStart,
  starting,
}: {
  session: ProgramSession;
  /** Today's weight per session exercise, from the progression rule. */
  weights: Record<number, number | null>;
  onStart: () => void;
  starting: boolean;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <section>
      <h2 className="font-heading text-[2.5rem] leading-tight font-bold">
        {session.label}: {session.name}
      </h2>
      {session.notes && <p className="text-muted-foreground mt-1 text-sm">{session.notes}</p>}
      <ul className="mt-3 mb-6 divide-y">
        {session.exercises.map((exercise) => (
          <li key={exercise.id} className="flex items-center justify-between gap-4 py-3.5">
            <span className="min-w-0 truncate text-base">
              {exercise.superset ? (
                <span className="text-highlight mr-1.5 text-xs font-semibold">
                  {exercise.superset}
                </span>
              ) : null}
              {exerciseName(exercise.exercise.name, locale)}
            </span>
            <span className="font-heading shrink-0 text-lg font-semibold tabular-nums">
              {describeTargets(
                { ...exercise, targetWeightKg: weights[exercise.id] ?? exercise.targetWeightKg },
                locale,
                {
                  added: addsToBodyweight(exercise.exercise.name),
                },
              )}
            </span>
          </li>
        ))}
      </ul>
      <Button size="lg" className="h-13 w-full text-base" disabled={starting} onClick={onStart}>
        <Play />
        {t.start}
      </Button>
    </section>
  );
}

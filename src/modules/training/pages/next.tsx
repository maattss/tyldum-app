import { CalendarClock, Dumbbell, Play, Sparkles } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { weeklyAim } from "../domain/week";
import { describeTargets, formatShortDate } from "../format";
import { trainingMessages } from "../messages";
import { type ProgramSession, type TodaySummary, useDismissReview, useToday } from "../queries";
import { useBeginWorkout } from "../use-begin-workout";
import { PageHeader } from "@/components/page-header";
import { ProposalCard } from "../components/coach-chat";
import { useAcceptProposal } from "../use-accept-proposal";
import { SessionCoach } from "../components/workout-coach";
import { ListRow } from "@/components/list-row";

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
  aim: (count: string) => `aim for ${count}`,
  upcoming: (name: string, date: string) => `${name} starts ${date}.`,
  exercises: (count: number) => (count === 1 ? "1 exercise" : `${count} exercises`),
  lastDone: (date: string) => `last ${date}`,
  neverDone: "not done yet",
  reviewing: "The coach is looking at the workout you finished…",
  review: "The coach after your last workout",
  reviewChange: (label: string) => `The coach has adjusted ${label}`,
  dismissFailed: "Could not put it aside. Try again.",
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
  aim: (count: string) => `mål ${count}`,
  // The Norwegian short date already ends with a full stop: "20. okt."
  upcoming: (name: string, date: string) => `${name} starter ${date}`,
  exercises: (count: number) => (count === 1 ? "1 øvelse" : `${count} øvelser`),
  lastDone: (date: string) => `sist ${date}`,
  neverDone: "ikke gjort ennå",
  reviewing: "Coachen ser på økta du fullførte …",
  review: "Coachen etter forrige økt",
  reviewChange: (label: string) => `Coachen har justert ${label}`,
  dismissFailed: "Fikk ikke lagt den bort. Prøv igjen.",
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
        <div className="bg-card flex flex-col items-start gap-3 rounded-card p-6">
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
      <PageHeader
        title={t.title}
        subtitle={[
          // One line on a phone: the phase, or the program when it has only one. The
          // Program page has both.
          summary.program!.phases.length > 1 ? phase.name : summary.program!.name,
          `${t.thisWeek(summary.thisWeek)} (${t.aim(weeklyAim(summary.program!.slug))})`,
        ].join(" · ")}
      />

      {summary.upcoming && (
        <p className="bg-muted/50 mb-4 flex items-center gap-2 rounded-xl p-3 text-sm">
          <CalendarClock className="size-4 shrink-0" />
          {t.upcoming(summary.upcoming.name, formatShortDate(summary.upcoming.startsOn, locale))}
        </p>
      )}

      {summary.inProgress ? (
        <section className="bg-card mb-4 rounded-card p-5">
          <p className="text-highlight text-[13px]">{t.inProgress}</p>
          <h2 className="font-heading mb-4 text-[2rem] leading-tight font-bold">
            {summary.inProgress.label}: {summary.inProgress.name}
          </h2>
          <Button asChild size="cta">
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
              <Notice className="mb-4">{t.yesterday(summary.yesterday.label)}</Notice>
            )}
            <CoachReview summary={summary} />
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
          <h2 className="section-title mb-1">{t.other}</h2>
          <ul className="divide-y">
            {others.map((session) => (
              <li key={session.id}>
                <ListRow
                  title={`${session.label}: ${session.name}`}
                  meta={[
                    t.exercises(session.exercises.length),
                    session.optional ? t.optional : null,
                    summary.lastDone[session.id]
                      ? t.lastDone(formatShortDate(summary.lastDone[session.id]!, locale))
                      : t.neverDone,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={starting}
                      onClick={() => begin(session)}
                    >
                      <Play />
                      {t.start}
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Whether two exercises next to each other belong to the same superset. */
const pairedWith = (exercise: { superset: string | null }, other?: { superset: string | null }) =>
  exercise.superset !== null && exercise.superset === other?.superset;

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
    // The day's one card: the session, what is in it and the way to start it.
    <section className="bg-card rounded-card p-5">
      <p className="eyebrow">{t.exercises(session.exercises.length)}</p>
      <h2 className="font-heading mt-1 text-[2.25rem] leading-tight font-bold">
        {session.label}: {session.name}
      </h2>
      {session.notes && <p className="text-muted-foreground mt-1 text-sm">{session.notes}</p>}
      <ul className="mt-3 mb-5 divide-y">
        {session.exercises.map((exercise, index) => (
          <li
            key={exercise.id}
            className={cn(
              "flex items-baseline justify-between gap-4 py-3.5",
              // A superset reads as one: no line between its exercises, and closer.
              pairedWith(exercise, session.exercises[index - 1]) && "pt-0",
              pairedWith(exercise, session.exercises[index + 1]) && "border-b-0 pb-2",
            )}
          >
            {/* Wraps rather than truncating: long names were cut to a few letters. */}
            <span className="min-w-0 flex-1 text-base">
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
      <div className="space-y-2">
        <Button size="cta" pending={starting} onClick={onStart}>
          <Play />
          {t.start}
        </Button>
        <SessionCoach sessionId={session.id} />
      </div>
    </section>
  );
}

/**
 * The coach's look at the last workout, for the session up next: a change to start with
 * or put in the program, or a note that it goes as planned. While it is still being
 * written, a line saying so.
 */
function CoachReview({ summary }: { summary: TodaySummary }) {
  const t = useMessages(messages);
  const { accept, applying } = useAcceptProposal();
  const dismiss = useDismissReview();
  const { review } = summary;

  if (summary.reviewing) {
    return (
      <p className="text-muted-foreground mb-4 flex items-center gap-2 text-sm">
        <Sparkles className="text-highlight size-4 shrink-0 animate-pulse" />
        {t.reviewing}
      </p>
    );
  }

  if (review === null) {
    return null;
  }

  if (review.proposal === null) {
    return (
      <section className="bg-card mb-4 rounded-card p-4">
        <p className="eyebrow flex items-center gap-1.5">
          <Sparkles className="text-highlight size-3.5" />
          {t.review}
        </p>
        <p className="mt-1.5 text-sm whitespace-pre-line">{review.note}</p>
      </section>
    );
  }

  const proposal = review.proposal;

  return (
    <div className="mb-4">
      <ProposalCard
        proposal={proposal}
        title={t.reviewChange(`${proposal.sessionLabel}: ${proposal.sessionName}`)}
        applying={applying || dismiss.isPending}
        onAccept={(scope) => accept(proposal, scope)}
        onDismiss={() => dismiss.mutate(undefined, { onError: () => toast.error(t.dismissFailed) })}
      />
    </div>
  );
}

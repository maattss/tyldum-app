import { Check, Dumbbell, Flame } from "lucide-react";
import { Link } from "react-router";
import { HomeCard } from "@/components/home-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { addDays, fromIsoDate, type IsoDate, startOfIsoWeek } from "../domain/dates";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { weeklyAim } from "../domain/week";
import { formatNumber } from "../format";
import { useToday } from "../queries";
import { useBeginWorkout } from "../use-begin-workout";

const en = {
  label: "Training",
  streak: (weeks: number) => `${weeks} weeks in a row`,
  trained: "trained",
  rest: "no workout",
  next: "Next session",
  inProgress: "Workout in progress",
  start: "Start",
  carryOn: "Carry on",
  more: (count: number) => `+${count} more`,
  thisWeek: (count: number, aim: string) => `${count} this week, aim for ${aim}`,
  noProgram: "No program yet",
};

const no: typeof en = {
  label: "Trening",
  streak: (weeks: number) => `${weeks} uker på rad`,
  trained: "trent",
  rest: "ingen økt",
  next: "Neste økt",
  inProgress: "Økt pågår",
  start: "Start",
  carryOn: "Fortsett",
  more: (count: number) => `+${count} til`,
  thisWeek: (count: number, aim: string) => `${count} denne uka, mål ${aim}`,
  noProgram: "Ingen program ennå",
};

const messages = { en, no };

/** How many exercises the card names before "+N more". */
const NAMED = 2;

/** The week and the next session on the home page, startable from there. */
export default function TrainingHomeCard() {
  const today = useToday();
  const { begin, starting } = useBeginWorkout();
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (today.isPending) {
    return <Skeleton className="h-56 rounded-card" />;
  }

  if (today.isError) {
    return null;
  }

  const {
    inProgress,
    program,
    phase,
    nextSessionId,
    thisWeek,
    suggestedWeights,
    weekDays,
    streakWeeks,
    on,
  } = today.data;
  const next = phase?.sessions.find((session) => session.id === nextSessionId);
  const named = (next?.exercises ?? []).slice(0, NAMED).map((exercise) => {
    const name = exerciseName(exercise.exercise.name, locale);
    const weight = suggestedWeights[exercise.id] ?? exercise.targetWeightKg;

    if (!weight) {
      return name;
    }

    return `${name} ${addsToBodyweight(exercise.exercise.name) ? "+" : ""}${formatNumber(weight, locale)}`;
  });
  const rest = (next?.exercises.length ?? 0) - named.length;
  const summary = [...named, ...(rest > 0 ? [t.more(rest)] : [])].join(" · ");

  return (
    <HomeCard
      to="/training"
      icon={Dumbbell}
      label={t.label}
      aside={
        streakWeeks > 1 && (
          <span className="text-highlight flex shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap">
            <Flame className="size-4" />
            {t.streak(streakWeeks)}
          </span>
        )
      }
    >
      <WeekStrip on={on} trained={weekDays} />
      <p className="text-muted-foreground mt-3 text-sm">
        {t.thisWeek(thisWeek, weeklyAim(program?.slug))}
        {phase && ` · ${phase.name}`}
      </p>

      <div className="mt-4 flex items-center gap-3 border-t pt-4">
        <Link
          to="/training"
          className="tap hover:bg-muted/50 -m-2 flex min-w-0 flex-1 flex-col rounded-xl p-2"
        >
          <span className="text-muted-foreground text-[13px]">
            {inProgress ? t.inProgress : t.next}
          </span>
          <span className="font-heading truncate text-xl leading-tight font-bold">
            {inProgress
              ? `${inProgress.label}: ${inProgress.name}`
              : next
                ? `${next.label}: ${next.name}`
                : t.noProgram}
          </span>
          {!inProgress && next && (
            <span className="text-muted-foreground truncate text-[13px]">{summary}</span>
          )}
        </Link>
        {inProgress ? (
          <Button asChild size="lg" className="h-11 shrink-0 px-5">
            <Link to={`/training/workouts/${inProgress.id}`}>{t.carryOn}</Link>
          </Button>
        ) : (
          next && (
            <Button
              size="lg"
              className="h-11 shrink-0 px-5"
              disabled={starting}
              onClick={() => begin(next.id)}
            >
              {t.start}
            </Button>
          )
        )}
      </div>
    </HomeCard>
  );
}

/**
 * Monday to Sunday as seven dots: filled where a workout was finished, a ring around
 * today, faint for the days still to come.
 */
function WeekStrip({ on, trained }: { on: IsoDate; trained: readonly IsoDate[] }) {
  const { locale } = useLocale();
  const monday = startOfIsoWeek(on);
  const weekday = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "narrow" });

  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }, (_, index) => {
        const day = addDays(monday, index);
        const done = trained.includes(day);
        const isToday = day === on;

        return (
          <li key={day} className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                "text-[11px] font-medium uppercase",
                isToday ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {weekday.format(fromIsoDate(day))}
            </span>
            <span
              className={cn(
                "flex size-9 items-center justify-center rounded-full transition-colors",
                done ? "bg-highlight text-primary-foreground" : "bg-muted",
                isToday && !done && "ring-highlight ring-2 ring-inset",
                day > on && "border-input border bg-transparent",
              )}
            >
              {done && <Check className="size-4" strokeWidth={3} />}
              <span className="sr-only">{done ? t(locale).trained : t(locale).rest}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function t(locale: "en" | "no") {
  return messages[locale];
}

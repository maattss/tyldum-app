import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { formatNumber } from "../format";
import { useToday } from "../queries";
import { useBeginWorkout } from "../use-begin-workout";

const en = {
  next: "Next session",
  inProgress: "Workout in progress",
  start: "Start",
  carryOn: "Carry on",
  more: (count: number) => `+${count} more`,
  thisWeek: (count: number) => `${count} this week, aim for 2–3`,
  noProgram: "No program yet",
};

const no: typeof en = {
  next: "Neste økt",
  inProgress: "Økt pågår",
  start: "Start",
  carryOn: "Fortsett",
  more: (count: number) => `+${count} til`,
  thisWeek: (count: number) => `${count} denne uka, mål 2–3`,
  noProgram: "Ingen program ennå",
};

const messages = { en, no };

/** How many exercises the card names before "+N more". */
const NAMED = 2;

/** The next session on the home page, startable from there. */
export default function TrainingHomeCard() {
  const today = useToday();
  const { begin, starting } = useBeginWorkout();
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (today.isPending) {
    return <Skeleton className="h-44 rounded-card" />;
  }

  if (today.isError) {
    return null;
  }

  const { inProgress, phase, nextSessionId, thisWeek, suggestedWeights } = today.data;
  const next = phase?.sessions.find((session) => session.id === nextSessionId);

  if (inProgress) {
    return (
      <Card label={t.inProgress} title={`${inProgress.label}: ${inProgress.name}`}>
        <Button asChild size="lg" className="h-11 px-5">
          <Link to={`/training/workouts/${inProgress.id}`}>{t.carryOn}</Link>
        </Button>
      </Card>
    );
  }

  if (!next) {
    return (
      <Card label={t.next} title={t.noProgram}>
        {null}
      </Card>
    );
  }

  const named = next.exercises.slice(0, NAMED).map((exercise) => {
    const name = exerciseName(exercise.exercise.name, locale);
    const weight = suggestedWeights[exercise.id] ?? exercise.targetWeightKg;

    if (!weight) {
      return name;
    }

    return `${name} ${addsToBodyweight(exercise.exercise.name) ? "+" : ""}${formatNumber(weight, locale)}`;
  });
  const rest = next.exercises.length - named.length;
  const summary = [...named, ...(rest > 0 ? [t.more(rest)] : [])].join(" · ");

  return (
    <Card label={t.next} title={`${next.label}: ${next.name}`} summary={summary}>
      <span className="text-muted-foreground text-[13px]">{t.thisWeek(thisWeek)}</span>
      <Button size="lg" className="h-11 px-5" disabled={starting} onClick={() => begin(next.id)}>
        {t.start}
      </Button>
    </Card>
  );
}

function Card({
  label,
  title,
  summary,
  children,
}: {
  label: string;
  title: string;
  summary?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-card animate-in fade-in flex flex-col gap-1 rounded-card p-5 duration-500">
      {/* The card's text is the way into Training, not only the small label above it. */}
      <Link
        to="/training"
        className="tap hover:bg-muted/50 group -m-2 flex flex-col gap-1 rounded-xl p-2"
      >
        <span className="text-muted-foreground group-hover:text-highlight text-[13px]">
          {label}
        </span>
        <h2 className="font-heading text-[2rem] leading-tight font-bold">{title}</h2>
        {summary && <p className="text-muted-foreground text-[15px]">{summary}</p>}
      </Link>
      {children && <div className="mt-4 flex items-center justify-between gap-4">{children}</div>}
    </section>
  );
}

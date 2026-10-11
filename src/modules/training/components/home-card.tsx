import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { formatNumber } from "../format";
import { useStartWorkout, useToday } from "../queries";

const en = {
  next: "Next session",
  inProgress: "Workout in progress",
  start: "Start",
  carryOn: "Carry on",
  more: (count: number) => `+${count} more`,
  thisWeek: (count: number) => `${count} this week, aim for 2–3`,
  noProgram: "No program yet",
  startFailed: "Could not start the session. Try again.",
};

const no: typeof en = {
  next: "Neste økt",
  inProgress: "Økt pågår",
  start: "Start",
  carryOn: "Fortsett",
  more: (count: number) => `+${count} til`,
  thisWeek: (count: number) => `${count} denne uka, mål 2–3`,
  noProgram: "Ingen program ennå",
  startFailed: "Kunne ikke starte økten. Prøv igjen.",
};

const messages = { en, no };

/** How many exercises the card names before "+N more". */
const NAMED = 2;

/** The next session on the home page, startable from there. */
export default function TrainingHomeCard() {
  const today = useToday();
  const start = useStartWorkout();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (today.isPending) {
    return <Skeleton className="h-44 rounded-[20px]" />;
  }

  if (today.isError) {
    return null;
  }

  const { inProgress, phase, nextSessionId, thisWeek } = today.data;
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
    const weight = exercise.targetWeightKg;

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
      <Button
        size="lg"
        className="h-11 px-5"
        disabled={start.isPending}
        onClick={() =>
          start.mutate(next.id, {
            onSuccess: (workout) => void navigate(`/training/workouts/${workout.id}`),
            onError: () => toast.error(t.startFailed),
          })
        }
      >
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
    <section className="bg-card flex flex-col gap-1 rounded-[20px] p-5">
      <Link to="/training" className="text-muted-foreground text-[13px] hover:underline">
        {label}
      </Link>
      <h2 className="font-heading text-[2rem] leading-tight font-bold">{title}</h2>
      {summary && <p className="text-muted-foreground text-[15px]">{summary}</p>}
      {children && <div className="mt-4 flex items-center justify-between gap-4">{children}</div>}
    </section>
  );
}

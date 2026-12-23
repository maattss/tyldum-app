import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { Sparkline } from "@/modules/budget/components/sparkline";
import { exerciseName } from "../domain/exercise-names";
import { formatDistance, formatNumber, formatPace, formatShortDate } from "../format";
import { type LiftProgress, type RunProgress, useProgress } from "../queries";

const en = {
  title: "Progress",
  subtitle: "Each lift's best set and each run, the last 16 weeks.",
  runs: (count: number) => (count === 1 ? "1 run" : `${count} runs`),
  rising: "Rising",
  stalled: (since: string) => `Stalled since ${since}`,
  falling: (since: string) => `Down since ${since}`,
  new: "Too early to say",
  estimate: (kg: string) => `≈ ${kg} kg 1RM`,
};

const no: typeof en = {
  title: "Fremgang",
  subtitle: "Beste sett for hvert løft og hver løpetur, siste 16 uker.",
  runs: (count: number) => (count === 1 ? "1 tur" : `${count} turer`),
  rising: "Stiger",
  stalled: (since: string) => `Står stille siden ${since}`,
  falling: (since: string) => `Ned siden ${since}`,
  new: "For tidlig å si",
  estimate: (kg: string) => `≈ ${kg} kg 1RM`,
};

const messages = { en, no };

/** How many lifts the log shows; the most trained first. */
const SHOWN = 8;

/**
 * Each lift's trend in a line: its shape over the last weeks, the latest best set and
 * whether it is rising or stuck, so a stall is seen before the coach mentions it.
 */
export function ProgressList() {
  const progress = useProgress();
  const t = useMessages(messages);

  if (progress.isPending) {
    return <Skeleton className="mb-8 h-40" />;
  }

  if (progress.isError) {
    return null;
  }

  const { lifts, runs } = progress.data;

  if (lifts.length === 0 && runs.length === 0) {
    return null;
  }

  return (
    <section className="mb-8">
      <h2 className="section-title">{t.title}</h2>
      <p className="text-muted-foreground mb-2 text-sm">{t.subtitle}</p>
      <ul className="divide-y">
        {runs.map((run) => (
          <Run key={run.exerciseId} run={run} />
        ))}
        {lifts.slice(0, SHOWN).map((lift) => (
          <Lift key={lift.exerciseId} lift={lift} />
        ))}
      </ul>
    </section>
  );
}

/** A kind of run: its speed over the last weeks, and the latest one's pace and distance. */
function Run({ run }: { run: RunProgress }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const last = run.points.at(-1)!;

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{exerciseName(run.name, locale)}</p>
        <p className="text-muted-foreground text-xs">{t.runs(run.points.length)}</p>
      </div>
      {/* The speed, so faster goes up as heavier does; the pace itself would go down. */}
      <Sparkline
        values={run.points.map((point) => 1000 / point.pace)}
        color="var(--color-highlight)"
      />
      <div className="w-24 shrink-0 text-right">
        <p className="font-heading text-base font-semibold tabular-nums">{formatPace(last.pace)}</p>
        <p className="text-muted-foreground text-xs tabular-nums">
          {formatDistance(last.distanceMeters, locale)}
        </p>
      </div>
    </li>
  );
}

function Lift({ lift }: { lift: LiftProgress }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const last = lift.points.at(-1)!;
  const trend = lift.trend;
  const status =
    trend.kind === "rising"
      ? t.rising
      : trend.kind === "stalled"
        ? t.stalled(formatShortDate(trend.since, locale))
        : trend.kind === "falling"
          ? t.falling(formatShortDate(trend.since, locale))
          : t.new;

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{exerciseName(lift.name, locale)}</p>
        <p
          className={
            trend.kind === "rising" ? "text-highlight text-xs" : "text-muted-foreground text-xs"
          }
        >
          {status}
        </p>
      </div>
      <Sparkline
        values={lift.points.map((point) => point.estimate)}
        color="var(--color-highlight)"
      />
      <div className="w-24 shrink-0 text-right">
        <p className="font-heading text-base font-semibold tabular-nums">
          {formatNumber(last.top.weightKg, locale)} × {last.top.reps}
        </p>
        <p className="text-muted-foreground text-xs tabular-nums">
          {t.estimate(formatNumber(Math.round(last.estimate), locale))}
        </p>
      </div>
    </li>
  );
}

import {
  Check,
  ChevronDown,
  Minus,
  Pencil,
  Plus,
  Search,
  SkipForward,
  Timer,
  Trash2,
  TrendingUp,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { ScalePicker } from "../components/scale-picker";
import { ExerciseGuide } from "../components/exercise-guide";
import { refusedForGood } from "../set-outbox";
import { StatusBadge } from "../components/status-badge";
import { WorkoutCoach } from "../components/workout-coach";
import {
  describeTargets,
  formatDay,
  formatDistance,
  formatDuration,
  formatNumber,
  formatPace,
  formatWeight,
  parseDecimal,
} from "../format";
import { trainingMessages } from "../messages";
import {
  type LoggedSet,
  useDeleteSet,
  useDeleteWorkout,
  SetsNotSavedError,
  useFinishWorkout,
  useLogSet,
  useUpdateSet,
  useExercises,
  useWorkout,
  type WorkoutDetail,
  type WorkoutExercise,
} from "../queries";
import { currentExercise, plannedSets, restsAfter, setsLeft } from "../domain/current";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { previousSetKey } from "../domain/logged-set";
import { paceOf } from "../domain/runs";
import { onStack, stackFor } from "../domain/weight-stacks";
import { BackLink } from "@/components/back-link";
import { useWakeLock } from "@/lib/use-wake-lock";
import { dropKept, useKept } from "../workout-keep";

/** Rest after a set when the program does not say. */
const DEFAULT_REST_SECONDS = 90;

type Rest = { seconds: number; startedAt: number };

const en = {
  back: "Training",
  notFound: "This workout does not exist, or is not yours.",
  set: "Set",
  reps: "Reps",
  weight: "kg",
  seconds: "Seconds",
  minutes: "Min",
  km: "Km",
  log: "Log set",
  logged: "Logged",
  edit: "Edit set",
  deleteSet: "Delete set",
  setDeleted: "Set deleted.",
  undo: "Undo",
  addSet: "Add set",
  removeSet: "Remove set",
  setOf: (set: number, of: number) => `Set ${set} of ${of}`,
  fewer: (what: string) => `Less ${what}`,
  more: (what: string) => `More ${what}`,
  invalid: "Check the numbers: whole reps, and kilos like 62.5.",
  rest: "Rest",
  skipRest: "Skip rest",
  restOver: "Rest over",
  finish: "Finish workout",
  changedForToday: "Changed for today by the coach; the program is as it was.",
  skip: "Skip workout",
  reopen: "Open it again",
  anotherOpen: "Another workout is in progress. Finish or discard it first.",
  notDone: "Not done",
  discard: "Discard workout",
  discardConfirm: "Discard this workout and every set logged in it?",
  last: "Last time",
  today: "today",
  increase: "every rep made",
  carried: "from the last phase",
  coach: "from the coach, today",
  deload: "eased off, about 85 %",
  addExercise: "Add an exercise",
  addTitle: "Add an exercise to this workout",
  search: "Search exercises",
  finishTitle: "Session done",
  finishBody:
    "The coach remembers how it went and your notes, and plans the next sessions by them.",
  setsLogged: (count: number) => (count === 1 ? "1 set logged" : `${count} sets logged`),
  backToWorkout: "Back to the workout",
  rating: "How did the session go?",
  badly: "Badly",
  great: "Great",
  notes: "Notes",
  notesPlaceholder: "How did it feel? Anything heavy, easy or sore, energy, a new best…",
  done: "Done",
  completed: "Workout done. Well trained!",
  setsNotSaved: (count: number) =>
    `${count === 1 ? "1 set is" : `${count} sets are`} not saved yet. Try again when you have a connection.`,
  skipped: "Workout skipped.",
  overview: "The session",
  doNow: "Do now",
  setsDone: (done: number, of: number) => `${done} of ${of} sets`,
};

const no: typeof en = {
  back: "Trening",
  notFound: "Denne økten finnes ikke, eller er ikke din.",
  set: "Sett",
  reps: "Reps",
  weight: "kg",
  seconds: "Sekunder",
  minutes: "Min",
  km: "Km",
  log: "Logg sett",
  logged: "Logget",
  edit: "Endre sett",
  deleteSet: "Slett sett",
  setDeleted: "Settet er slettet.",
  undo: "Angre",
  addSet: "Legg til sett",
  removeSet: "Fjern sett",
  setOf: (set: number, of: number) => `Sett ${set} av ${of}`,
  fewer: (what: string) => `Mindre ${what}`,
  more: (what: string) => `Mer ${what}`,
  invalid: "Sjekk tallene: hele reps, og kilo som 62,5.",
  rest: "Pause",
  skipRest: "Hopp over pausen",
  restOver: "Pausen er over",
  finish: "Fullfør økten",
  changedForToday: "Endret for i dag av coachen; programmet er som før.",
  skip: "Hopp over økten",
  reopen: "Åpne den igjen",
  anotherOpen: "En annen økt er i gang. Fullfør eller forkast den først.",
  notDone: "Ikke gjort",
  discard: "Forkast økten",
  discardConfirm: "Forkaste denne økten og alle settene som er logget i den?",
  last: "Forrige",
  today: "i dag",
  increase: "alle reps tatt",
  carried: "fra forrige fase",
  coach: "fra coachen, i dag",
  deload: "lettere, ca. 85 %",
  addExercise: "Legg til en øvelse",
  addTitle: "Legg til en øvelse i økten",
  search: "Søk i øvelser",
  finishTitle: "Ferdig med økta",
  finishBody:
    "Coachen husker hvordan det gikk og notatene dine, og planlegger de neste øktene etter dem.",
  setsLogged: (count: number) => (count === 1 ? "1 sett logget" : `${count} sett logget`),
  backToWorkout: "Tilbake til økten",
  rating: "Hvordan gikk økta?",
  badly: "Dårlig",
  great: "Knallbra",
  notes: "Notater",
  notesPlaceholder: "Hvordan føltes økta? Noe tungt, lett eller vondt, energi, ny rekord…",
  done: "Ferdig",
  completed: "Økten er fullført. Godt jobbet!",
  setsNotSaved: (count: number) =>
    `${count === 1 ? "1 sett" : `${count} sett`} er ikke lagret ennå. Prøv igjen når du har dekning.`,
  skipped: "Økten er hoppet over.",
  overview: "Økta",
  doNow: "Gjør nå",
  setsDone: (done: number, of: number) => `${done} av ${of} sett`,
};

const messages = { en, no };

export function WorkoutPage() {
  const id = Number(useParams().id);
  const workout = useWorkout(id);
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);

  return (
    <div className="max-w-5xl">
      <BackLink to="/training" label={t.back} history />

      {workout.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : workout.isError ? (
        <p className="text-destructive text-sm">
          {workout.error instanceof ApiError && workout.error.status === 404
            ? t.notFound
            : common.loadFailed}
        </p>
      ) : (
        <Logger workout={workout.data} />
      )}
    </div>
  );
}

function Logger({ workout }: { workout: WorkoutDetail }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  // Kept on the phone, so a rest goes on while another page is open or the app restarts.
  const [rest, setRest] = useKept<Rest | null>(
    workout.id,
    "rest",
    null,
    (kept) => kept === null || Date.now() < kept.startedAt + kept.seconds * 1000,
  );
  // In the address, so the phone's own way back leads to the sets, not out of the workout.
  const [params, setParams] = useSearchParams();
  const finishing = workout.state === "in_progress" && params.has("finish");
  // Exercises picked to add, shown until their first set makes them part of the workout.
  const [picked, setPicked] = useState<WorkoutExercise["exercise"][]>([]);
  const shown = workout.exercises.map((entry) => entry.exercise.id);
  // Sets added or removed for today, by the exercise's key. One removed that was never
  // logged lets the exercise count as done with fewer; the plan is left as it was.
  const [counts, setCounts] = useKept<Record<string, number>>(workout.id, "sets", {});
  const entries: WorkoutExercise[] = [
    ...workout.exercises,
    ...picked
      .filter((exercise) => !shown.includes(exercise.id))
      .map((exercise) => ({
        key: `x${exercise.id}`,
        exercise,
        target: null,
        last: [],
        suggestion: null,
        sets: [],
      })),
  ].map((entry) =>
    counts[entry.key] === undefined ? entry : { ...entry, planned: counts[entry.key] },
  );
  const [chosen, choose] = useKept<string | null>(workout.id, "chosen", null);
  // Where you are: the exercise chosen with "Do now", else the first with a planned set
  // still to log (see currentExercise). Its "Log set" is the one main button on the page
  // (brass in dark), and the others step back; once every planned set is logged,
  // finishing is the main button instead.
  const current = workout.state === "in_progress" ? currentExercise(entries, chosen) : undefined;
  const complete = useFinishWorkout(workout.id);
  const discard = useDeleteWorkout();
  const navigate = useNavigate();

  useWakeLock(workout.state === "in_progress");

  function reopen() {
    complete.mutate(
      { state: "in_progress" },
      {
        onError: (error) =>
          toast.error(
            error instanceof ApiError && error.status === 409 ? t.anotherOpen : common.saveFailed,
          ),
      },
    );
  }

  function remove() {
    discard.mutate(workout.id, {
      onSuccess: () => {
        dropKept(workout.id);
        void navigate("/training");
      },
      onError: () => toast.error(common.saveFailed),
    });
  }

  function skip() {
    complete.mutate(
      { state: "skipped" },
      {
        onSuccess: () => {
          setRest(null);
          dropKept(workout.id);
          toast.success(t.skipped);
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  // The same as the phone's way back, unless the finish page is where the visit began.
  function closeFinish() {
    if ((window.history.state?.idx ?? 0) > 0) {
      void navigate(-1);
    } else {
      setParams({}, { replace: true });
    }
  }

  // Finishing is a page of its own: how hard it was and any notes, then done.
  if (finishing) {
    return <FinishView workout={workout} onClose={closeFinish} />;
  }

  return (
    <>
      <div className="mb-5">
        <p className="text-muted-foreground text-sm">{formatDay(workout.performedOn, locale)}</p>
        <div className="flex items-start justify-between gap-3">
          <h1 className="page-title min-w-0">
            {workout.label}: {workout.name}
          </h1>
          {/* In progress is plain to see from the sets, so only the others are named. */}
          <div className="shrink-0">
            {workout.state === "in_progress" ? (
              <WorkoutCoach workoutId={workout.id} />
            ) : (
              <StatusBadge state={workout.state} className="mt-2" />
            )}
          </div>
        </div>
        {workout.changedForToday && (
          <p className="text-highlight mt-1 text-sm">{t.changedForToday}</p>
        )}
        {workout.sessionNotes && (
          <p className="text-muted-foreground mt-1.5 text-sm">{workout.sessionNotes}</p>
        )}
        {workout.notes && <p className="text-muted-foreground mt-1 text-sm">{workout.notes}</p>}
      </div>

      {workout.state === "in_progress" && entries.length > 1 && (
        <Overview workoutId={workout.id} entries={entries} current={current} />
      )}

      {/* Two columns from lg up: a desktop sees half the scrolling, and each card is still
          as wide as a phone's. */}
      <ol className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        {entries.map((entry) => (
          <li key={entry.key} id={anchor(entry)} className="scroll-mt-4">
            <ExerciseCard
              workoutId={workout.id}
              entry={entry}
              open={workout.state === "in_progress"}
              current={entry.key === current}
              onChoose={() => choose(entry.key)}
              onCount={(planned) => setCounts({ ...counts, [entry.key]: planned })}
              onLogged={() =>
                setRest(
                  setKind(entry) !== "cardio" && restsAfter(entries, entry.key)
                    ? {
                        seconds: entry.target?.restSeconds ?? DEFAULT_REST_SECONDS,
                        startedAt: Date.now(),
                      }
                    : null,
                )
              }
            />
          </li>
        ))}
      </ol>

      <div className="mx-auto max-w-2xl">
        {workout.state === "in_progress" && (
          <AddExercise
            exclude={entries.map((entry) => entry.exercise.id)}
            onPick={(exercise) => setPicked([...picked, exercise])}
          />
        )}

        {/* Finish on its own row, the size of the one on the finish page; the two quieter
          ways out share the row under it at one height, rather than wrapping unevenly. */}
        <div className="mt-6 grid grid-cols-2 gap-2">
          {workout.state === "in_progress" ? (
            <>
              <Button
                size="cta"
                variant={current === undefined ? "default" : "outline"}
                className="col-span-2"
                onClick={() => {
                  // The finish page replaces the logger; a rest still running would
                  // otherwise announce itself on the way back.
                  setRest(null);
                  setParams({ finish: "" });
                }}
              >
                <Check />
                {t.finish}
              </Button>
              <Button variant="outline" onClick={skip} pending={complete.isPending}>
                <SkipForward />
                {t.skip}
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="w-full" pending={discard.isPending}>
                    <Trash2 />
                    {t.discard}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t.discardConfirm}</AlertDialogTitle>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={remove}>
                      {t.discard}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          ) : (
            <Button
              variant="outline"
              className="col-span-2 sm:col-span-1"
              onClick={reopen}
              pending={complete.isPending}
            >
              <Undo2 />
              {t.reopen}
            </Button>
          )}
        </div>
      </div>

      {rest && <RestTimer key={rest.startedAt} {...rest} onDone={() => setRest(null)} />}
      {/* Room for the timer floating at the bottom, so it never covers the last set's
          buttons. */}
      {rest && <div aria-hidden className="h-24" />}
    </>
  );
}

/** The element id an exercise's card is scrolled to from the overview. */
const anchor = (entry: WorkoutExercise) => `exercise-${entry.key}`;

/**
 * The session at a glance: the sets done of all planned, over a thin bar, so the exercise
 * you are on is on the screen from the start. A tap unfolds the exercises, each with its
 * sets, ticked when done and marked when current; a tap on one scrolls to its card.
 */
function Overview({
  workoutId,
  entries,
  current,
}: {
  workoutId: number;
  entries: WorkoutExercise[];
  current?: string;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [open, setOpen] = useKept(workoutId, "overview", false);
  const planned = entries.reduce((sum, entry) => sum + plannedSets(entry), 0);
  // Extra sets on one exercise do not make up for those left on another.
  const done = entries.reduce(
    (sum, entry) => sum + Math.min(entry.sets.length, plannedSets(entry)),
    0,
  );
  const now = entries.find((entry) => entry.key === current);

  return (
    <nav aria-label={t.overview} className="mb-5">
      <button
        type="button"
        aria-expanded={open}
        className="tap flex min-h-11 w-full items-center gap-3 text-left text-sm"
        onClick={() => setOpen(!open)}
      >
        <span className="font-medium tabular-nums">{t.setsDone(done, planned)}</span>
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-right">
          {now && exerciseName(now.exercise.name, locale)}
        </span>
        <ChevronDown
          className={cn(
            "text-muted-foreground size-4 shrink-0 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      <div aria-hidden className="bg-border h-[3px] overflow-hidden rounded-full">
        <div
          className="bg-highlight h-full rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${planned > 0 ? (done / planned) * 100 : 0}%` }}
        />
      </div>
      {open && (
        <ol className="divide-y border-b">
          {entries.map((entry) => (
            <OverviewRow key={entry.key} entry={entry} now={entry.key === current} />
          ))}
        </ol>
      )}
    </nav>
  );
}

function OverviewRow({ entry, now }: { entry: WorkoutExercise; now: boolean }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const planned = plannedSets(entry);
  const done = !setsLeft(entry);

  return (
    <li>
      <button
        type="button"
        aria-current={now ? "step" : undefined}
        className="tap hover:text-highlight flex min-h-11 w-full items-center gap-3 text-left"
        onClick={() =>
          document
            .getElementById(anchor(entry))
            ?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      >
        <span className="flex size-5 shrink-0 items-center justify-center">
          {done ? (
            <Check className="text-highlight size-4" />
          ) : (
            now && <span className="bg-highlight size-2 rounded-full" />
          )}
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm",
            done && "text-muted-foreground",
            now && "font-semibold",
          )}
        >
          {entry.target?.superset && (
            <span className="text-highlight mr-1.5 text-xs font-semibold">
              {entry.target.superset}
            </span>
          )}
          {exerciseName(entry.exercise.name, locale)}
        </span>
        <span
          className="text-muted-foreground text-sm tabular-nums"
          aria-label={t.setsDone(entry.sets.length, planned)}
        >
          {entry.sets.length}/{planned}
        </span>
      </button>
    </li>
  );
}

/**
 * What a set records: reps and weight; a hold's seconds (a plank: sets with a duration
 * but no reps); or a cardio session's time and distance.
 */
type SetKind = "strength" | "timed" | "cardio";

function setKind({ exercise, target }: WorkoutExercise): SetKind {
  if (
    exercise.modality === "cardio" ||
    (target !== null &&
      target.targetSets === null &&
      (target.targetDurationSeconds !== null || target.targetDistanceMeters !== null))
  ) {
    return "cardio";
  }

  return target !== null && target.targetDurationSeconds !== null && target.targetReps === null
    ? "timed"
    : "strength";
}

/** "77,5 × 6/6/6", the sets as last logged, for the line above today's suggestion. */
function describeLast(
  sets: { reps: number | null; weightKg: number | null }[],
  locale: "en" | "no",
  added: boolean,
) {
  const weight = Math.max(...sets.map((set) => set.weightKg ?? 0));

  // Reps that were never logged (an imported note) leave just the weight.
  return sets.every((set) => set.reps === null)
    ? formatWeight(weight, locale, added)
    : `${added ? "+" : ""}${formatNumber(weight, locale)} × ${sets.map((set) => set.reps ?? "–").join("/")}`;
}

/**
 * An exercise with its sets. In a workout in progress, the next set is open for logging;
 * in a finished one only the logged sets show, and they can still be corrected.
 */
function ExerciseCard({
  workoutId,
  entry,
  open,
  current,
  onChoose,
  onCount,
  onLogged,
}: {
  workoutId: number;
  entry: WorkoutExercise;
  open: boolean;
  /** The exercise you are on: its "Log set" is the page's main button. */
  current: boolean;
  /** "Do now": make this the current exercise. */
  onChoose: () => void;
  /** Add or remove a set for today: how many it should have. */
  onCount: (planned: number) => void;
  onLogged: () => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [unfolded, setUnfolded] = useState(false);
  const kind = setKind(entry);
  const { target, suggestion } = entry;
  const planned = plannedSets(entry);
  const highestLogged = entry.sets.reduce((max, set) => Math.max(max, set.setNumber), 0);
  const rows = open ? Math.max(planned, highestLogged) : highestLogged;
  const targets = target ? describeTargets({ ...target, targetWeightKg: null }, locale) : "";
  // A run or a hold goes by its time (and distance): there is no weight to suggest.
  const lastTimed =
    kind === "strength" ? undefined : entry.last.find((set) => set.durationSeconds !== null);
  const weighed = entry.last.filter((set) => set.weightKg !== null);
  const added = addsToBodyweight(entry.exercise.name);
  // One set at a time: the first not yet logged is open for logging, the rest wait.
  const active = open
    ? Array.from({ length: rows }, (_, index) => index + 1).find(
        (setNumber) => !entry.sets.some((set) => set.setNumber === setNumber),
      )
    : undefined;
  const superset = target?.superset && (
    <span className="text-highlight mr-1.5 text-xs font-semibold">{target.superset}</span>
  );

  // Done in a workout in progress: one line, so what is left stands out. A tap opens it
  // again, to correct a set or add one.
  if (open && !current && !setsLeft(entry) && rows === highestLogged && !unfolded) {
    const logged = entry.sets.filter((set) => set.weightKg !== null);

    return (
      <section className="bg-card rounded-card">
        <button
          type="button"
          aria-expanded={false}
          className="tap flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
          onClick={() => setUnfolded(true)}
        >
          <span className="bg-muted text-highlight flex size-7 shrink-0 items-center justify-center rounded-full">
            <Check className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-heading block truncate text-lg leading-tight font-bold">
              {superset}
              {exerciseName(entry.exercise.name, locale)}
            </span>
            <span className="text-muted-foreground block text-sm tabular-nums">
              {kind === "strength" && logged.length > 0
                ? describeLast(logged, locale, added)
                : t.setsLogged(entry.sets.length)}
            </span>
          </span>
          <ChevronDown className="text-muted-foreground size-4 shrink-0" />
        </button>
      </section>
    );
  }

  return (
    <section className="bg-card rounded-card">
      <header className="border-b px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-heading min-w-0 text-2xl leading-tight font-bold">
            {superset}
            {exerciseName(entry.exercise.name, locale)}
          </h2>
          <div className="flex shrink-0 items-center gap-1">
            {open && !current && setsLeft(entry) && (
              <Button variant="outline" size="sm" onClick={onChoose}>
                {t.doNow}
              </Button>
            )}
            <ExerciseGuide exercise={entry.exercise.name} />
          </div>
        </div>
        {targets && <p className="text-muted-foreground text-sm tabular-nums">{targets}</p>}
        {open && suggestion?.weightKg != null && kind === "strength" && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums">
            {weighed.length > 0 && (
              <span className="text-muted-foreground">
                {t.last}: {describeLast(weighed, locale, added)} →
              </span>
            )}
            <span className="font-semibold">
              {t.today} {formatWeight(suggestion.weightKg, locale, added)}
            </span>
            {suggestion.reason === "increase" && (
              <span className="text-highlight inline-flex items-center gap-0.5 text-xs">
                <TrendingUp className="size-3" />
                {t.increase}
              </span>
            )}
            {(suggestion.reason === "carried" ||
              suggestion.reason === "deload" ||
              suggestion.reason === "coach") && (
              <span className="text-muted-foreground text-xs">{t[suggestion.reason]}</span>
            )}
          </p>
        )}
        {open && lastTimed && (
          <p className="text-muted-foreground mt-0.5 text-sm tabular-nums">
            {t.last}: {describeLogged(lastTimed, kind, locale, added)}
          </p>
        )}
        {target?.notes && <p className="text-muted-foreground mt-1 text-xs">{target.notes}</p>}
      </header>
      <div className="divide-y">
        {Array.from({ length: rows }, (_, index) => index + 1).map((setNumber) => (
          <SetRow
            // Keyed on the set before it too (its numbers, not its id: see previousSetKey).
            key={`${setNumber}:${previousSetKey(entry.sets.find((set) => set.setNumber === setNumber - 1))}`}
            workoutId={workoutId}
            entry={entry}
            setNumber={setNumber}
            of={rows}
            active={setNumber === active}
            main={current}
            kind={kind}
            logged={entry.sets.find((set) => set.setNumber === setNumber)}
            previous={entry.sets.find((set) => set.setNumber === setNumber - 1)}
            onLogged={onLogged}
          />
        ))}
      </div>
      {open ? (
        <div className="flex justify-between px-2 py-1.5">
          <Button variant="ghost" size="sm" onClick={() => onCount(rows + 1)}>
            <Plus />
            {t.addSet}
          </Button>
          {/* The last set, while it is not logged: the exercise is done with one fewer. */}
          {rows > highestLogged && (
            <Button variant="ghost" size="sm" onClick={() => onCount(rows - 1)}>
              <Minus />
              {t.removeSet}
            </Button>
          )}
        </div>
      ) : (
        rows === 0 && <p className="text-muted-foreground px-4 py-3 text-sm">{t.notDone}</p>
      )}
    </section>
  );
}

type Draft = {
  reps: string;
  weight: string;
  seconds: string;
  minutes: string;
  km: string;
  rpe: string;
};

const fromNumber = (value: number | null | undefined, locale: "en" | "no") =>
  value === null || value === undefined ? "" : formatNumber(value, locale);

/**
 * What a row starts with: the set as logged, else the set before it, else today's
 * suggested weight and the top of the rep target.
 */
function initialDraft(
  { target: prescription, suggestion }: WorkoutExercise,
  logged: LoggedSet | undefined,
  previous: LoggedSet | undefined,
  locale: "en" | "no",
): Draft {
  const source = logged ?? previous;
  const repTarget = prescription?.targetReps?.match(/\d+/g)?.at(-1) ?? "";
  const target = {
    targetWeightKg: suggestion?.weightKg ?? prescription?.targetWeightKg ?? null,
    targetDurationSeconds: prescription?.targetDurationSeconds ?? null,
    targetDistanceMeters: prescription?.targetDistanceMeters ?? null,
  };

  return {
    reps: source?.reps !== null && source?.reps !== undefined ? String(source.reps) : repTarget,
    weight: fromNumber(source?.weightKg ?? target.targetWeightKg, locale),
    seconds: fromNumber(source?.durationSeconds ?? target.targetDurationSeconds, locale),
    minutes: fromNumber(
      (source?.durationSeconds ?? target.targetDurationSeconds ?? null) === null
        ? null
        : Math.round((source?.durationSeconds ?? target.targetDurationSeconds!) / 6) / 10,
      locale,
    ),
    km: fromNumber(
      (source?.distanceMeters ?? target.targetDistanceMeters ?? null) === null
        ? null
        : (source?.distanceMeters ?? target.targetDistanceMeters!) / 1000,
      locale,
    ),
    rpe: fromNumber(logged?.rpe, locale),
  };
}

/** A draft as the API's numbers, or null if something typed is not a number. */
function parseDraft(draft: Draft, kind: SetKind) {
  const reps = parseDecimal(draft.reps);
  const weight = parseDecimal(draft.weight);
  const seconds = parseDecimal(draft.seconds);
  const minutes = parseDecimal(draft.minutes);
  const km = parseDecimal(draft.km);
  const rpe = parseDecimal(draft.rpe);
  const values = [reps, weight, seconds, minutes, km, rpe];

  if (values.some((value) => Number.isNaN(value))) {
    return null;
  }

  if (reps !== null && !Number.isInteger(reps)) {
    return null;
  }

  if (rpe !== null && (rpe < 1 || rpe > 10)) {
    return null;
  }

  if (kind === "cardio") {
    return {
      durationSeconds: minutes === null ? null : Math.round(minutes * 60),
      distanceMeters: km === null ? null : Math.round(km * 1000),
      rpe,
    };
  }

  if (kind === "timed") {
    return {
      durationSeconds: seconds === null ? null : Math.round(seconds),
      weightKg: weight,
      rpe,
    };
  }

  return { reps, weightKg: weight, rpe };
}

/** A logged set in one line: "5 × 100 kg", "0:45", or "30 min · 5 km · 6:00 /km". */
function describeLogged(
  set: Pick<LoggedSet, "reps" | "weightKg" | "durationSeconds" | "distanceMeters">,
  kind: SetKind,
  locale: "en" | "no",
  added: boolean,
): string {
  const weight = set.weightKg === null ? null : formatWeight(set.weightKg, locale, added);

  if (kind === "cardio") {
    const pace = paceOf(set);

    return [
      set.durationSeconds ? formatDuration(set.durationSeconds) : null,
      set.distanceMeters ? formatDistance(set.distanceMeters, locale) : null,
      pace === null ? null : formatPace(pace),
    ]
      .filter(Boolean)
      .join(" · ");
  }

  if (kind === "timed") {
    return [set.durationSeconds === null ? "–" : formatDuration(set.durationSeconds), weight]
      .filter(Boolean)
      .join(" · ");
  }

  return `${set.reps ?? "–"} × ${weight ?? "–"}`;
}

function SetRow({
  workoutId,
  entry,
  setNumber,
  of,
  active,
  main,
  kind,
  logged,
  previous,
  onLogged,
}: {
  workoutId: number;
  entry: WorkoutExercise;
  setNumber: number;
  of: number;
  active: boolean;
  main: boolean;
  kind: SetKind;
  logged: LoggedSet | undefined;
  previous: LoggedSet | undefined;
  onLogged: () => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => initialDraft(entry, logged, previous, locale));
  const log = useLogSet(workoutId);
  const remove = useDeleteSet(workoutId);
  const update = useUpdateSet(workoutId);

  function submit() {
    const values = parseDraft(draft, kind);

    if (values === null) {
      toast.error(t.invalid);
      return;
    }

    if (logged && editing) {
      update.mutate(
        { id: logged.id, input: values },
        { onSuccess: () => setEditing(false), onError: () => toast.error(common.saveFailed) },
      );
      return;
    }

    // Shown as logged at once (see useLogSet), so the rest starts with the tap.
    log.mutate(
      { exerciseId: entry.exercise.id, setNumber, ...values },
      // Only when the server refused it; otherwise it waits on the phone (set-outbox.ts).
      { onError: (error) => refusedForGood(error) && toast.error(common.saveFailed) },
    );
    onLogged();
  }

  if (logged && !editing) {
    // Not saved yet: it has no id to edit or delete by.
    const saving = logged.id < 0;

    return (
      <div className="flex items-center gap-3 px-4 py-2.5">
        <span className="bg-muted text-highlight animate-in zoom-in-50 fade-in flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold duration-300 ease-out">
          <Check className="size-4" />
        </span>
        <span className="flex-1 text-sm tabular-nums">
          {describeLogged(logged, kind, locale, addsToBodyweight(entry.exercise.name))}
          {logged.rpe !== null && (
            <span className="text-muted-foreground"> · RPE {formatNumber(logged.rpe, locale)}</span>
          )}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.edit}
          disabled={saving}
          onClick={() => setEditing(true)}
        >
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.deleteSet}
          disabled={saving}
          pending={remove.isPending}
          onClick={() =>
            remove.mutate(logged.id, {
              // One tap deletes, so the toast offers it back: logged again as it was.
              onSuccess: () =>
                toast(t.setDeleted, {
                  action: {
                    label: t.undo,
                    onClick: () =>
                      log.mutate(
                        {
                          exerciseId: entry.exercise.id,
                          setNumber,
                          reps: logged.reps,
                          weightKg: logged.weightKg,
                          rpe: logged.rpe,
                          durationSeconds: logged.durationSeconds,
                          distanceMeters: logged.distanceMeters,
                          notes: logged.notes,
                        },
                        { onError: () => toast.error(common.saveFailed) },
                      ),
                  },
                }),
              onError: () => toast.error(common.saveFailed),
            })
          }
        >
          <Trash2 />
        </Button>
      </div>
    );
  }

  const added = addsToBodyweight(entry.exercise.name);

  // A set further down waits, quietly showing what it will start from.
  if (!logged && !active) {
    const values = parseDraft(draft, kind);

    return (
      <div className="text-muted-foreground flex items-center gap-3 px-4 py-3 text-sm tabular-nums">
        <span className="w-7 text-center font-semibold">{setNumber}</span>
        <span>
          {values
            ? describeLogged(
                {
                  reps: null,
                  weightKg: null,
                  durationSeconds: null,
                  distanceMeters: null,
                  ...values,
                },
                kind,
                locale,
                added,
              )
            : ""}
        </span>
      </div>
    );
  }

  const field = (
    name: keyof Draft,
    label: string,
    mode: "numeric" | "decimal",
    className?: string,
  ) => (
    <label className={cn("min-w-0 flex-1", className)}>
      <span className="text-muted-foreground block text-[11px] font-medium">{label}</span>
      <Input
        inputMode={mode}
        enterKeyHint="done"
        value={draft[name]}
        onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}
        onKeyDown={(event) => event.key === "Enter" && submit()}
        className="h-11 rounded-xl text-center text-base tabular-nums"
      />
    </label>
  );

  // Reps and kilos with buttons either side, so a thumb can nudge them between sets.
  const stepper = (name: "reps" | "weight", label: string, step: number) => {
    const nudge = (direction: 1 | -1) => {
      const current = parseDecimal(draft[name]) ?? 0;

      // Something typed that is not a number: leave it for the user to fix.
      if (Number.isNaN(current)) {
        return;
      }

      // On a stack or kettlebells, the next weight there is, not a fixed step.
      const stack = name === "weight" ? stackFor(entry.exercise.name) : null;
      const next = stack
        ? direction > 0
          ? onStack(current, stack, "above")
          : onStack(current - 0.01, stack, "atMost")
        : Math.max(0, Math.round((current + direction * step) * 100) / 100);

      setDraft({ ...draft, [name]: formatNumber(next, locale) });
    };

    return (
      <div className="min-w-0 flex-1">
        <span className="text-muted-foreground block text-center text-[11px] font-medium">
          {label}
        </span>
        <div className="flex items-center rounded-2xl border">
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground size-11 shrink-0"
            aria-label={t.fewer(label)}
            onClick={() => nudge(-1)}
          >
            <Minus />
          </Button>
          <input
            inputMode={name === "reps" ? "numeric" : "decimal"}
            enterKeyHint="done"
            aria-label={label}
            value={draft[name]}
            onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}
            onKeyDown={(event) => event.key === "Enter" && submit()}
            className="font-heading w-full min-w-0 bg-transparent text-center text-[1.75rem] font-semibold tabular-nums outline-none"
          />
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground size-11 shrink-0"
            aria-label={t.more(label)}
            onClick={() => nudge(1)}
          >
            <Plus />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 px-4 py-4">
      <p className="text-muted-foreground text-[13px]">{t.setOf(setNumber, of)}</p>
      {kind === "strength" && (
        <div className="flex gap-3">
          {stepper("reps", t.reps, 1)}
          {stepper("weight", added ? `+${t.weight}` : t.weight, entry.target?.incrementKg ?? 2.5)}
        </div>
      )}
      <div className="flex items-end gap-2">
        {kind === "cardio" && (
          <>
            {field("minutes", t.minutes, "decimal")}
            {field("km", t.km, "decimal")}
          </>
        )}
        {kind === "timed" && field("seconds", t.seconds, "numeric")}
        <Button
          size="lg"
          variant={main || editing ? "default" : "secondary"}
          className="h-11 flex-1"
          disabled={log.isPending || update.isPending}
          onClick={submit}
        >
          <Check />
          {editing ? common.save : t.log}
        </Button>
        {editing && (
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={common.cancel}
            onClick={() => setEditing(false)}
          >
            <X />
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * The rest between sets, counting down above the tab bar. Counts from a start time
 * rather than ticking a counter, so it stays right when the phone sleeps mid-rest.
 */
function RestTimer({
  seconds,
  startedAt,
  onDone,
}: {
  seconds: number;
  startedAt: number;
  onDone: () => void;
}) {
  const t = useMessages(messages);
  const [now, setNow] = useState(startedAt);
  const announced = useRef(false);
  const left = Math.max(0, seconds - Math.floor((now - startedAt) / 1000));

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (left === 0 && !announced.current) {
      announced.current = true;
      navigator.vibrate?.([200, 100, 200]);
      toast(t.restOver);
      onDone();
    }
  }, [left, onDone, t.restOver]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-40 px-5 duration-300 ease-out md:bottom-6">
      <div className="bg-card mx-auto max-w-md overflow-hidden rounded-card border shadow-lg shadow-black/10">
        <div className="flex items-center gap-3 py-2 pr-2 pl-4">
          <Timer className="text-muted-foreground size-4" />
          <span className="text-muted-foreground text-sm">{t.rest}</span>
          <span
            className={cn(
              "font-heading flex-1 text-2xl font-semibold tabular-nums",
              left <= 10 && "text-highlight",
            )}
            role="timer"
            aria-live="off"
          >
            {formatDuration(left)}
          </span>
          <Button variant="ghost" className="text-muted-foreground h-11" onClick={onDone}>
            {t.skipRest}
          </Button>
        </div>
        <div className="bg-border h-[3px]">
          <div
            className="bg-highlight h-full transition-[width] duration-200 ease-linear"
            style={{ width: `${seconds > 0 ? (left / seconds) * 100 : 0}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function FinishView({ workout, onClose }: { workout: WorkoutDetail; onClose: () => void }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  // Kept as typed, so a look back at the sets, or the app closing, does not lose it.
  const [rating, setRating] = useKept<number | null>(workout.id, "rating", workout.rating);
  const [notes, setNotes] = useKept(workout.id, "notes", workout.notes ?? "");
  const complete = useFinishWorkout(workout.id);
  const navigate = useNavigate();
  const logged = workout.exercises.reduce((count, entry) => count + entry.sets.length, 0);

  function finish() {
    complete.mutate(
      {
        state: "completed",
        rating,
        notes: notes.trim() || null,
        locale,
      },
      {
        // Back to the front page and the next session, not the workout just finished.
        onSuccess: () => {
          dropKept(workout.id);
          toast.success(t.completed);
          void navigate("/training");
        },
        onError: (error) =>
          toast.error(
            error instanceof SetsNotSavedError ? t.setsNotSaved(error.count) : common.saveFailed,
          ),
      },
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-muted-foreground text-sm">{formatDay(workout.performedOn, locale)}</p>
        <h1 className="page-title">
          {workout.label}: {workout.name}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">{t.setsLogged(logged)}</p>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-medium">{t.finishTitle}</h2>
        <p className="text-muted-foreground text-sm">{t.finishBody}</p>
      </div>

      <ScalePicker
        label={t.rating}
        value={rating}
        onChange={setRating}
        max={6}
        lowLabel={t.badly}
        highLabel={t.great}
      />

      <label className="block">
        <span className="mb-2 block text-sm font-medium">{t.notes}</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={t.notesPlaceholder}
          rows={4}
          maxLength={1000}
          className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-2xl border bg-transparent px-3.5 py-3 text-base outline-none focus-visible:ring-3"
        />
      </label>

      <div className="space-y-2">
        <Button size="cta" onClick={finish} pending={complete.isPending}>
          <Check />
          {t.done}
        </Button>
        <Button variant="ghost" className="text-muted-foreground h-11 w-full" onClick={onClose}>
          {t.backToWorkout}
        </Button>
      </div>
    </div>
  );
}

/** Pick an exercise the session does not list, from the library, to log it today. */
function AddExercise({
  exclude,
  onPick,
}: {
  exclude: number[];
  onPick: (exercise: WorkoutExercise["exercise"]) => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const exercises = useExercises();
  const needle = query.trim().toLowerCase();
  const matches = (exercises.data ?? [])
    .filter((exercise) => !exclude.includes(exercise.id))
    .filter((exercise) =>
      [exercise.name, exerciseName(exercise.name, "no")].join(" ").toLowerCase().includes(needle),
    )
    .slice(0, 30);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" className="mt-4 w-full" onClick={() => setOpen(true)}>
        <Plus />
        {t.addExercise}
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.addTitle}</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="pl-9"
          />
        </div>
        <ul className="-mx-2 max-h-80 overflow-y-auto">
          {matches.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                className="hover:bg-muted active:bg-muted flex min-h-11 w-full items-center rounded-lg px-2 text-left"
                onClick={() => {
                  onPick({ id: exercise.id, name: exercise.name, modality: exercise.modality });
                  setOpen(false);
                  setQuery("");
                }}
              >
                {exerciseName(exercise.name, locale)}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

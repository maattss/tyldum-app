import { ChevronDown, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { StatusBadge } from "../components/status-badge";
import { weekStartDate, workoutDate } from "../domain/dates";
import { GOAL_LABELS } from "../domain/kinds";
import { describeTargets, formatDay, formatShortDate } from "../format";
import { trainingMessages } from "../messages";
import {
  type ProgramTree,
  useActiveProgram,
  useDeleteProgram,
  usePrograms,
  useUpdateProgram,
} from "../queries";
import { NoProgram } from "./this-week";
import { exerciseName } from "../domain/exercise-names";

const en = {
  title: "Program",
  newProgram: "New program",
  started: (date: string) => `Started ${date}`,
  perWeek: (days: number) => (days === 1 ? "1 day a week" : `${days} days a week`),
  weeks: (count: number) => (count === 1 ? "1 week" : `${count} weeks`),
  current: "This week",
  rename: "Rename",
  renameTitle: "Rename the program",
  name: "Name",
  renamed: "Program renamed.",
  earlier: "Earlier programs",
  activate: "Make active",
  activated: (name: string) => `${name} is your program again.`,
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody: "Its weeks, workouts and every logged set go with it. This cannot be undone.",
  deleted: "Program deleted.",
  noWorkouts: "No workouts this week.",
};

const no: typeof en = {
  title: "Program",
  newProgram: "Nytt program",
  started: (date: string) => `Startet ${date}`,
  perWeek: (days: number) => (days === 1 ? "1 dag i uka" : `${days} dager i uka`),
  weeks: (count: number) => (count === 1 ? "1 uke" : `${count} uker`),
  current: "Denne uken",
  rename: "Gi nytt navn",
  renameTitle: "Gi programmet nytt navn",
  name: "Navn",
  renamed: "Programmet har fått nytt navn.",
  earlier: "Tidligere programmer",
  activate: "Gjør aktiv",
  activated: (name: string) => `${name} er programmet ditt igjen.`,
  deleteTitle: (name: string) => `Slette ${name}?`,
  deleteBody: "Ukene, øktene og alle loggede sett slettes også. Dette kan ikke angres.",
  deleted: "Programmet er slettet.",
  noWorkouts: "Ingen økter denne uken.",
};

const messages = { en, no };

export function ProgramPage() {
  const active = useActiveProgram();
  const programs = usePrograms();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);

  if (active.isPending || programs.isPending) {
    return (
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (active.isError || programs.isError) {
    return <p className="text-destructive text-sm">{common.loadFailed}</p>;
  }

  const earlier = programs.data.filter((program) => program.id !== active.data?.id);

  return (
    <div className="max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <Button asChild size="sm" variant="outline">
          <Link to="/training/start">
            <Plus />
            {t.newProgram}
          </Link>
        </Button>
      </div>

      {active.data === null ? <NoProgram /> : <ActiveProgram program={active.data} />}

      {earlier.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">{t.earlier}</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {earlier.map((program) => (
              <li key={program.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{program.name}</p>
                  <ProgramFacts program={program} />
                </div>
                <div className="flex shrink-0 gap-1">
                  <ActivateButton id={program.id} name={program.name} />
                  <DeleteButton id={program.id} name={program.name} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ProgramFacts({
  program,
}: {
  program: {
    goalType: ProgramTree["goalType"];
    startDate: string;
    totalWeeks: number;
    daysPerWeek: number;
  };
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <p className="text-muted-foreground text-sm">
      {[
        GOAL_LABELS[program.goalType][locale],
        t.weeks(program.totalWeeks),
        t.perWeek(program.daysPerWeek),
        t.started(formatShortDate(program.startDate, locale)),
      ].join(" · ")}
    </p>
  );
}

function ActiveProgram({ program }: { program: ProgramTree }) {
  const t = useMessages(messages);
  const [open, setOpen] = useState<number | null>(program.currentWeek);

  return (
    <>
      <section className="bg-card mb-4 rounded-xl border p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{program.name}</h2>
            <ProgramFacts program={program} />
          </div>
          <div className="flex shrink-0 gap-1">
            <RenameDialog id={program.id} name={program.name} />
            <DeleteButton id={program.id} name={program.name} />
          </div>
        </div>
        {program.description && <p className="mt-3 text-sm">{program.description}</p>}
      </section>

      <ul className="space-y-2">
        {program.weeks.map((week) => {
          const expanded = open === week.weekNumber;

          return (
            <li key={week.id} className="bg-card rounded-xl border">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : week.weekNumber)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <WeekHeading program={program} week={week} />
                <ChevronDown
                  className={cn(
                    "text-muted-foreground size-4 transition-transform",
                    expanded && "rotate-180",
                  )}
                />
              </button>
              {expanded && (
                <div className="space-y-3 border-t px-4 py-3">
                  {week.workouts.length === 0 && (
                    <p className="text-muted-foreground text-sm">{t.noWorkouts}</p>
                  )}
                  {week.workouts.map((workout) => (
                    <WorkoutSummary
                      key={workout.id}
                      workout={workout}
                      date={workoutDate(program.startDate, week.weekNumber, workout.dayOfWeek)}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function WeekHeading({
  program,
  week,
}: {
  program: ProgramTree;
  week: ProgramTree["weeks"][number];
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const done = week.workouts.filter((workout) => workout.status !== "planned").length;

  return (
    <span className="min-w-0">
      <span className="font-medium">
        {common.week(week.weekNumber, program.totalWeeks)}
        {week.weekNumber === program.currentWeek && (
          <span className="text-primary ml-2 text-xs font-semibold">{t.current}</span>
        )}
      </span>
      <span className="text-muted-foreground block text-sm">
        {[
          formatShortDate(weekStartDate(program.startDate, week.weekNumber), locale),
          week.isDeload ? common.deload : week.focus,
          `${done}/${week.workouts.length}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </span>
  );
}

function WorkoutSummary({
  workout,
  date,
}: {
  workout: ProgramTree["weeks"][number]["workouts"][number];
  date: string;
}) {
  const { locale } = useLocale();

  return (
    <Link
      to={`/training/workouts/${workout.id}`}
      className="hover:bg-muted/50 -mx-2 block rounded-lg px-2 py-1.5"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">
          <span className="text-muted-foreground">{formatDay(date, locale)} · </span>
          {workout.name}
        </p>
        <StatusBadge status={workout.status} />
      </div>
      <ul className="text-muted-foreground mt-1 text-sm">
        {workout.exercises.map((exercise) => (
          <li key={exercise.id} className="flex justify-between gap-3">
            <span className="truncate">{exerciseName(exercise.exercise.name, locale)}</span>
            <span className="shrink-0 tabular-nums">{describeTargets(exercise, locale)}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
}

function RenameDialog({ id, name }: { id: number; name: string }) {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(name);
  const update = useUpdateProgram();

  function submit(event: FormEvent) {
    event.preventDefault();

    if (draft.trim() === "") {
      return;
    }

    update.mutate(
      { id, input: { name: draft.trim() } },
      {
        onSuccess: () => {
          setOpen(false);
          toast.success(t.renamed);
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDraft(name);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.rename}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t.renameTitle}</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="program-name">{t.name}</Label>
            <Input
              id="program-name"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={120}
              className="h-10"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {common.cancel}
            </Button>
            <Button type="submit" disabled={update.isPending || draft.trim() === ""}>
              {common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ActivateButton({ id, name }: { id: number; name: string }) {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const update = useUpdateProgram();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t.activate}
      title={t.activate}
      disabled={update.isPending}
      onClick={() =>
        update.mutate(
          { id, input: { status: "active" } },
          {
            onSuccess: () => toast.success(t.activated(name)),
            onError: () => toast.error(common.saveFailed),
          },
        )
      }
    >
      <Play />
    </Button>
  );
}

function DeleteButton({ id, name }: { id: number; name: string }) {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const remove = useDeleteProgram();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={common.delete}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.deleteTitle(name)}</AlertDialogTitle>
          <AlertDialogDescription>{t.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(id, {
                onSuccess: () => toast.success(t.deleted),
                onError: () => toast.error(common.saveFailed),
              })
            }
          >
            {common.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import { Archive, BookOpen, ChevronDown, Pencil, RotateCcw, Trash2 } from "lucide-react";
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
import { Collapse } from "@/components/collapse";
import { cn } from "@/lib/utils";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { GOAL_LABELS } from "../domain/kinds";
import { describeTargets, formatShortDate } from "../format";
import { trainingMessages } from "../messages";
import {
  type ProgramTree,
  useDeleteProgram,
  useProgram,
  usePrograms,
  useToday,
  useUpdateProgram,
} from "../queries";
import { PageHeader } from "@/components/page-header";

const en = {
  title: "Program",
  library: "Exercises",
  runs: (from: string, to: string | null) => (to ? `${from} – ${to}` : `from ${from}`),
  current: "Now",
  optional: "optional",
  rename: "Rename",
  renameTitle: "Rename the program",
  name: "Name",
  renamed: "Program renamed.",
  others: "Other programs",
  archived: "archived",
  archive: "Archive",
  restore: "Restore",
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody: "Its phases and sessions go with it. Workouts already done stay in the log.",
  deleted: "Program deleted.",
};

const no: typeof en = {
  title: "Program",
  library: "Øvelser",
  runs: (from: string, to: string | null) => (to ? `${from} – ${to}` : `fra ${from}`),
  current: "Nå",
  optional: "valgfri",
  rename: "Gi nytt navn",
  renameTitle: "Gi programmet nytt navn",
  name: "Navn",
  renamed: "Programmet har fått nytt navn.",
  others: "Andre programmer",
  archived: "arkivert",
  archive: "Arkiver",
  restore: "Gjenopprett",
  deleteTitle: (name: string) => `Slette ${name}?`,
  deleteBody: "Fasene og øktene slettes også. Økter du allerede har gjort, blir værende i loggen.",
  deleted: "Programmet er slettet.",
};

const messages = { en, no };

/** The current program in full, and the others (the next one, earlier ones) below it. */
export function ProgramPage() {
  const summary = useToday();
  const programs = usePrograms();
  const common = useMessages(trainingMessages);
  const t = useMessages(messages);
  const currentId = summary.data?.program?.id ?? null;
  const [selected, setSelected] = useState<number | null>(null);
  const shown = useProgram(selected ?? currentId);

  if (summary.isPending || programs.isPending) {
    return (
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (summary.isError || programs.isError) {
    return <p className="text-destructive text-sm">{common.loadFailed}</p>;
  }

  if (programs.data.length === 0) {
    return <p className="text-muted-foreground text-sm">{common.noProgram}</p>;
  }

  const others = programs.data.filter((program) => program.id !== (selected ?? currentId));

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title}>
        <Button asChild variant="ghost" size="sm">
          <Link to="/training/program/exercises">
            <BookOpen />
            {t.library}
          </Link>
        </Button>
      </PageHeader>

      {shown.data ? (
        // Keyed by program, so which phase is open does not carry over to another one.
        <ProgramView key={shown.data.id} program={shown.data} onDeleted={() => setSelected(null)} />
      ) : shown.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : (
        <Skeleton className="h-40" />
      )}

      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">{t.others}</h2>
          <ul className="divide-y">
            {others.map((program) => (
              <li key={program.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(program.id);
                    // The program shows at the top, out of sight from down here.
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="tap hover:text-highlight min-h-14 w-full py-3 text-left"
                >
                  <ProgramHeading program={program} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ProgramHeading({
  program,
}: {
  program: {
    name: string;
    startsOn: string;
    endsOn: string | null;
    status: string;
    goalType: ProgramTree["goalType"];
  };
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <>
      <span className="block font-medium">
        {program.name}
        {program.status === "archived" && (
          <span className="text-muted-foreground ml-2 text-xs">{t.archived}</span>
        )}
      </span>
      <span className="text-muted-foreground block text-sm">
        {GOAL_LABELS[program.goalType][locale]} ·{" "}
        {t.runs(
          formatShortDate(program.startsOn, locale),
          program.endsOn ? formatShortDate(program.endsOn, locale) : null,
        )}
      </span>
    </>
  );
}

function ProgramView({ program, onDeleted }: { program: ProgramTree; onDeleted: () => void }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [open, setOpen] = useState<number | null>(program.currentPhaseId);

  return (
    <>
      <section className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <ProgramHeading program={program} />
          </div>
          <div className="flex shrink-0 gap-1">
            <RenameDialog id={program.id} name={program.name} />
            <ArchiveButton id={program.id} archived={program.status === "archived"} />
            <DeleteButton id={program.id} name={program.name} onDeleted={onDeleted} />
          </div>
        </div>
        {program.description && <p className="mt-3 text-sm">{program.description}</p>}
      </section>

      <ul className="divide-y border-y">
        {program.phases.map((phase) => {
          const expanded = open === phase.id || program.phases.length === 1;

          return (
            <li key={phase.id}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : phase.id)}
                className="tap hover:text-highlight flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="font-medium">
                    {phase.name}
                    {phase.id === program.currentPhaseId && (
                      <span className="text-highlight ml-2 text-xs font-semibold">{t.current}</span>
                    )}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {formatShortDate(phase.startsOn, locale)}
                    {phase.focus ? ` · ${phase.focus}` : ""}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "text-muted-foreground size-4 shrink-0 transition-transform duration-300",
                    expanded && "rotate-180",
                  )}
                />
              </button>
              <Collapse open={expanded}>
                {/* Two sessions side by side from lg up, so a phase fits on a screen. */}
                <div className="space-y-4 pb-4 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-5 lg:space-y-0">
                  {phase.sessions.map((session) => (
                    <div key={session.id}>
                      <p className="text-sm font-semibold">
                        <span className="bg-muted mr-2 rounded px-1.5 py-0.5 text-xs font-semibold">
                          {session.label}
                        </span>
                        {session.name}
                        {session.optional && (
                          <span className="text-muted-foreground ml-2 text-xs font-normal">
                            {t.optional}
                          </span>
                        )}
                      </p>
                      <ul className="text-muted-foreground mt-1 text-sm">
                        {session.exercises.map((exercise) => (
                          <li
                            key={exercise.id}
                            className="flex items-baseline justify-between gap-3"
                          >
                            <span className="min-w-0 flex-1">
                              {exercise.superset && (
                                <span className="text-highlight mr-1 text-xs font-semibold">
                                  {exercise.superset}
                                </span>
                              )}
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
                    </div>
                  ))}
                </div>
              </Collapse>
            </li>
          );
        })}
      </ul>
    </>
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

function ArchiveButton({ id, archived }: { id: number; archived: boolean }) {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const update = useUpdateProgram();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={archived ? t.restore : t.archive}
      title={archived ? t.restore : t.archive}
      pending={update.isPending}
      onClick={() =>
        update.mutate(
          { id, input: { status: archived ? "active" : "archived" } },
          { onError: () => toast.error(common.saveFailed) },
        )
      }
    >
      {archived ? <RotateCcw /> : <Archive />}
    </Button>
  );
}

function DeleteButton({
  id,
  name,
  onDeleted,
}: {
  id: number;
  name: string;
  /** Back to the current program: the deleted one is gone. */
  onDeleted: () => void;
}) {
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
                onSuccess: () => {
                  onDeleted();
                  toast.success(t.deleted);
                },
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

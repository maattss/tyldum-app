import { Plus, Search } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Chips } from "@/components/chips";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { MODALITIES, MODALITY_LABELS, type Modality } from "../domain/kinds";
import { trainingMessages } from "../messages";
import { type Exercise, useCreateExercise, useExercises } from "../queries";
import { equipmentName, exerciseName, muscleGroupName } from "../domain/exercise-names";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";

const en = {
  back: "Program",
  title: "Exercises",
  subtitle: "The exercises your programs and the coach draw on, and any you have added.",
  search: "Search exercises",
  all: "All",
  none: "No exercises match.",
  yours: "Yours",
  add: "Add exercise",
  addTitle: "Add an exercise",
  addBody: "You can log it in any workout, and the coach can put it in a session.",
  name: "Name",
  type: "Type",
  added: (name: string) => `${name} added.`,
  exists: "There is already an exercise with that name.",
  nameRequired: "Give it a name.",
};

const no: typeof en = {
  back: "Program",
  title: "Øvelser",
  subtitle: "Øvelsene programmene dine og coachen bruker, og de du har lagt til selv.",
  search: "Søk i øvelser",
  all: "Alle",
  none: "Ingen øvelser passer.",
  yours: "Din",
  add: "Legg til øvelse",
  addTitle: "Legg til en øvelse",
  addBody: "Du kan logge den i hvilken som helst økt, og coachen kan legge den inn i en økt.",
  name: "Navn",
  type: "Type",
  added: (name: string) => `${name} er lagt til.`,
  exists: "Det finnes allerede en øvelse med det navnet.",
  nameRequired: "Gi den et navn.",
};

const messages = { en, no };

export function ExercisesPage() {
  const exercises = useExercises();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [query, setQuery] = useState("");
  const [modality, setModality] = useState<Modality | null>(null);

  const matches = (exercise: Exercise) =>
    (modality === null || exercise.modality === modality) &&
    // Both languages' words, so "knebøy" and "squat" both find Back Squat.
    [
      exercise.name,
      exerciseName(exercise.name, "no"),
      ...exercise.muscleGroups.flatMap((group) => [group, muscleGroupName(group, "no")]),
      ...exercise.equipment.flatMap((item) => [item, equipmentName(item, "no")]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());

  return (
    <div className="max-w-3xl">
      <BackLink to="/training/program" label={t.back} history />
      <PageHeader title={t.title} subtitle={t.subtitle}>
        <AddExerciseDialog />
      </PageHeader>

      <div className="relative mb-3">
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

      <div className="mb-4">
        <Chips
          label={t.type}
          value={modality}
          onChange={setModality}
          options={[
            { value: null, label: t.all },
            ...MODALITIES.map((option) => ({
              value: option,
              label: MODALITY_LABELS[option][locale],
            })),
          ]}
        />
      </div>

      {exercises.isPending ? (
        <Skeleton className="h-96" />
      ) : exercises.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : (
        <ExerciseList
          // By the name as shown, so Norwegian reads alphabetically in Norwegian.
          exercises={exercises.data
            .filter(matches)
            .sort((a, b) =>
              exerciseName(a.name, locale).localeCompare(
                exerciseName(b.name, locale),
                locale === "no" ? "nb" : "en",
              ),
            )}
        />
      )}
    </div>
  );
}

function ExerciseList({ exercises }: { exercises: Exercise[] }) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (exercises.length === 0) {
    return <p className="text-muted-foreground text-sm">{t.none}</p>;
  }

  return (
    <ul className="divide-y">
      {exercises.map((exercise) => (
        <li key={exercise.id} className="py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium">{exerciseName(exercise.name, locale)}</span>
            <span className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs">
              {exercise.custom && (
                <span className="bg-highlight/10 text-highlight rounded-full px-2 py-0.5 font-medium">
                  {t.yours}
                </span>
              )}
              {MODALITY_LABELS[exercise.modality][locale]}
            </span>
          </div>
          {(exercise.muscleGroups.length > 0 || exercise.equipment.length > 0) && (
            <p className="text-muted-foreground mt-0.5 text-sm">
              {[
                exercise.muscleGroups.map((group) => muscleGroupName(group, locale)).join(", "),
                exercise.equipment.map((item) => equipmentName(item, locale)).join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function AddExerciseDialog() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [modality, setModality] = useState<Modality>("strength");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateExercise();

  function submit(event: FormEvent) {
    event.preventDefault();

    if (name.trim() === "") {
      setError(t.nameRequired);
      return;
    }

    create.mutate(
      { name: name.trim(), modality },
      {
        onSuccess: (result) => {
          if (result === "exists") {
            setError(t.exists);
            return;
          }

          toast.success(t.added(name.trim()));
          setName("");
          setError(null);
          setOpen(false);
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {/* The page's add, as on every page: the main button at the top right. */}
        <Button>
          <Plus />
          {t.add}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t.addTitle}</DialogTitle>
            <DialogDescription>{t.addBody}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="exercise-name">{t.name}</Label>
            <Input
              id="exercise-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              aria-invalid={error !== null}
              maxLength={120}
            />
            {error && <p className="text-destructive text-sm">{error}</p>}
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{t.type}</legend>
            <Chips
              label={t.type}
              value={modality}
              onChange={setModality}
              options={MODALITIES.map((option) => ({
                value: option,
                label: MODALITY_LABELS[option][locale],
              }))}
            />
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {common.cancel}
            </Button>
            <Button type="submit" pending={create.isPending}>
              {common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

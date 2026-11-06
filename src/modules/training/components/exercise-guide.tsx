import { CircleHelp, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { animationId, exerciseCues, hasGuide } from "../domain/exercise-guide";
import { exerciseName } from "../domain/exercise-names";

const en = {
  open: (name: string) => `How to do ${name}`,
  description: "How the exercise is done.",
  close: "Close",
  credit: "Animation: ExerciseDB",
  failed: "The animation could not be loaded. Try again with a connection.",
};

const no: typeof en = {
  open: (name: string) => `Slik gjør du ${name}`,
  description: "Slik gjøres øvelsen.",
  close: "Lukk",
  credit: "Animasjon: ExerciseDB",
  failed: "Animasjonen kunne ikke lastes. Prøv igjen når du har dekning.",
};

const messages = { en, no };

/**
 * How an exercise is done, a tap away in the workout logger: its animation in a light
 * panel (the drawings are on white), or a few cues where there is none. Nothing for an
 * exercise with neither, such as a run or the user's own.
 */
export function ExerciseGuide({ exercise }: { exercise: string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (!hasGuide(exercise)) {
    return null;
  }

  const name = exerciseName(exercise, locale);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground -mr-2 shrink-0"
          aria-label={t.open(name)}
        >
          <CircleHelp />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-w-2xl gap-0 rounded-t-2xl p-0 pb-[max(env(safe-area-inset-bottom),1rem)]"
      >
        <SheetHeader className="flex-row items-start justify-between gap-3">
          <div className="min-w-0">
            <SheetTitle>{name}</SheetTitle>
            <SheetDescription className="sr-only">{t.description}</SheetDescription>
          </div>
          <SheetClose asChild>
            <Button variant="secondary" size="sm" className="shrink-0">
              <X />
              {t.close}
            </Button>
          </SheetClose>
        </SheetHeader>
        <div className="px-4 pb-2">
          <Guide exercise={exercise} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so the animation loads then and not before. */
function Guide({ exercise }: { exercise: string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const id = animationId(exercise);
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");

  if (id === undefined) {
    return (
      <ol className="list-decimal space-y-1.5 pl-5 text-sm">
        {exerciseCues(exercise, locale)?.map((cue) => (
          <li key={cue}>{cue}</li>
        ))}
      </ol>
    );
  }

  return (
    <figure className="space-y-2">
      {/* White, as the drawings are: on the dark card a white square would sit hard. */}
      <div className="relative mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-2xl bg-white p-2">
        {state === "loading" && <Skeleton className="absolute inset-2 bg-neutral-200" />}
        {state === "failed" ? (
          <p className="flex h-full items-center p-4 text-center text-sm text-neutral-600">
            {t.failed}
          </p>
        ) : (
          <img
            src={`/api/training/animations/${id}`}
            alt=""
            className="size-full object-contain"
            onLoad={() => setState("shown")}
            onError={() => setState("failed")}
          />
        )}
      </div>
      <figcaption className="text-muted-foreground text-center text-xs">{t.credit}</figcaption>
    </figure>
  );
}

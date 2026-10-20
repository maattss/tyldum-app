import { Brain } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { MAX_MEMORY_LENGTH } from "../contract";
import { trainingMessages } from "../messages";
import { useCoachMemory, useSaveCoachMemory } from "../queries";

const en = {
  open: "What the coach remembers",
  title: "What the coach remembers",
  description:
    "Learnt from your workouts, how they felt and what you have written. The coach reads it every time; correct anything that is wrong or out of date.",
  empty: "Nothing yet. Finish a workout or talk to the coach, and it starts to remember.",
  updated: (when: string) => `Updated ${when}`,
  save: "Save",
  saved: "Saved. The coach goes by this from now on.",
};

const no: typeof en = {
  open: "Hva coachen husker",
  title: "Hva coachen husker",
  description:
    "Lært fra øktene dine, hvordan de føltes og det du har skrevet. Coachen leser dette hver gang; rett det som er feil eller utdatert.",
  empty: "Ingenting ennå. Fullfør en økt eller snakk med coachen, så begynner den å huske.",
  updated: (when: string) => `Oppdatert ${when}`,
  save: "Lagre",
  saved: "Lagret. Coachen går etter dette fra nå.",
};

const messages = { en, no };

/** The coach's memory behind a button, to read and correct. */
export function CoachMemory() {
  const t = useMessages(messages);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.open}>
          <Brain />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <Memory />
      </DialogContent>
    </Dialog>
  );
}

/** Loaded when the dialog opens. */
function Memory() {
  const common = useMessages(trainingMessages);
  const memory = useCoachMemory();

  if (memory.isPending) {
    return <Skeleton className="h-48" />;
  }

  if (memory.isError) {
    return <p className="text-destructive text-sm">{common.loadFailed}</p>;
  }

  return <Editor content={memory.data?.content ?? ""} updatedAt={memory.data?.updatedAt ?? null} />;
}

function Editor({ content, updatedAt }: { content: string; updatedAt: string | null }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [text, setText] = useState(content);
  const save = useSaveCoachMemory();
  const when =
    updatedAt &&
    new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(updatedAt));

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(text, {
          onSuccess: () => toast.success(t.saved),
          onError: () => toast.error(common.saveFailed),
        });
      }}
    >
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t.empty}
        rows={14}
        maxLength={MAX_MEMORY_LENGTH}
        className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 max-h-[55dvh] w-full rounded-2xl border bg-transparent px-3.5 py-3 text-base outline-none focus-visible:ring-3 md:text-sm"
      />
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-xs">{when && t.updated(when)}</p>
        <Button type="submit" pending={save.isPending} disabled={text.trim() === content}>
          {t.save}
        </Button>
      </div>
    </form>
  );
}

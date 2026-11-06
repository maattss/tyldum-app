import { Play, Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMessages } from "@/lib/i18n/context";
import { MAX_TODO_LENGTH } from "@/modules/todo/contract";
import { useAddTodo } from "@/modules/todo/queries";
import { useToday } from "@/modules/training/queries";
import { useBeginWorkout } from "@/modules/training/use-begin-workout";

const en = {
  todo: "To-do",
  newTodo: "Something to remember",
  add: "Add",
  added: "Added to the list.",
  failed: "Could not save that. Try again.",
  training: "Training",
  next: (name: string) => `Next: ${name}`,
  start: "Start",
  inProgress: (name: string) => `In progress: ${name}`,
  carryOn: "Carry on",
};

const no: typeof en = {
  todo: "Huskeliste",
  newTodo: "Noe å huske på",
  add: "Legg til",
  added: "Lagt til på lista.",
  failed: "Kunne ikke lagre det. Prøv igjen.",
  training: "Trening",
  next: (name: string) => `Neste: ${name}`,
  start: "Start",
  inProgress: (name: string) => `Pågår: ${name}`,
  carryOn: "Fortsett",
};

const messages = { en, no };

/** What the quick sheet holds: a to-do field and the next session, for the shown modules. */
export default function QuickActionsSheet({
  todo,
  training,
}: {
  todo: boolean;
  training: boolean;
}) {
  return (
    <div className="space-y-5 px-4 pb-2">
      {todo && <AddTodo />}
      {training && <NextSession />}
    </div>
  );
}

/** One field: the to-do is added and the field cleared for the next, the sheet stays. */
function AddTodo() {
  const t = useMessages(messages);
  const add = useAddTodo();
  const [text, setText] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();

    if (trimmed === "") {
      return;
    }

    setText("");
    add.mutate(trimmed, {
      onSuccess: () => toast.success(t.added),
      onError: () => {
        setText(trimmed);
        toast.error(t.failed);
      },
    });
  }

  return (
    <section>
      <h3 className="eyebrow mb-2">{t.todo}</h3>
      <form onSubmit={submit} className="flex gap-2">
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t.newTodo}
          aria-label={t.newTodo}
          maxLength={MAX_TODO_LENGTH}
          autoComplete="off"
          enterKeyHint="done"
        />
        <Button type="submit" disabled={text.trim() === ""} aria-label={t.add}>
          <Plus />
        </Button>
      </form>
    </section>
  );
}

/**
 * The next session, started from here; the one in progress, carried on. The sheet closes
 * when the page changes (QuickActions), so a start is not cut off by closing it first.
 */
function NextSession() {
  const today = useToday();
  const { begin, starting } = useBeginWorkout();
  const t = useMessages(messages);

  if (!today.data) {
    return null;
  }

  const { inProgress, phase, nextSessionId } = today.data;
  const next = phase?.sessions.find((session) => session.id === nextSessionId);

  if (!inProgress && !next) {
    return null;
  }

  return (
    <section>
      <h3 className="eyebrow mb-2">{t.training}</h3>
      <div className="bg-card flex items-center gap-3 rounded-card p-3.5">
        <p className="min-w-0 flex-1 truncate font-medium">
          {inProgress
            ? t.inProgress(`${inProgress.label}: ${inProgress.name}`)
            : t.next(`${next!.label}: ${next!.name}`)}
        </p>
        {inProgress ? (
          <Button asChild>
            <Link to={`/training/workouts/${inProgress.id}`}>{t.carryOn}</Link>
          </Button>
        ) : (
          <Button disabled={starting} onClick={() => begin(next!.id)}>
            <Play />
            {t.start}
          </Button>
        )}
      </div>
    </section>
  );
}

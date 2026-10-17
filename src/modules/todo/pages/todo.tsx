import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Collapse } from "@/components/collapse";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { MAX_TODO_LENGTH, type Todo } from "../contract";
import { useAddTodo, useDeleteTodo, useTodos, useUpdateTodo } from "../queries";

const en = {
  title: "To-do",
  left: (count: number) => (count === 1 ? "1 left" : `${count} left`),
  allDone: "Nothing left to do.",
  newTodo: "Something to remember",
  add: "Add",
  empty: "Nothing to remember yet. Write it above, so it is not forgotten.",
  tick: (text: string) => `Tick off ${text}`,
  untick: (text: string) => `Open ${text} again`,
  edit: (text: string) => `Change ${text}`,
  editLabel: "Change the to-do",
  remove: (text: string) => `Delete ${text}`,
  done: "Done",
  showDone: (count: number) => `Done (${count})`,
  ticked: "Ticked off.",
  deleted: "Deleted.",
  undo: "Undo",
  failed: "Could not save that. Try again.",
  loadFailed: "Could not load the list. Try reloading.",
};

const no: typeof en = {
  title: "Huskeliste",
  left: (count: number) => `${count} igjen`,
  allDone: "Ingenting igjen å gjøre.",
  newTodo: "Noe å huske på",
  add: "Legg til",
  empty: "Ingenting å huske på ennå. Skriv det over, så blir det ikke glemt.",
  tick: (text: string) => `Kryss av ${text}`,
  untick: (text: string) => `Åpne ${text} igjen`,
  edit: (text: string) => `Endre ${text}`,
  editLabel: "Endre gjøremålet",
  remove: (text: string) => `Slett ${text}`,
  done: "Ferdig",
  showDone: (count: number) => `Ferdige (${count})`,
  ticked: "Krysset av.",
  deleted: "Slettet.",
  undo: "Angre",
  failed: "Kunne ikke lagre det. Prøv igjen.",
  loadFailed: "Kunne ikke hente listen. Prøv å laste inn siden på nytt.",
};

const messages = { en, no };

/**
 * Things to remember to do, without due dates: write one, tick it off. Open ones first;
 * the done ones wait under a fold, where they can be opened again or deleted.
 */
export function TodoPage() {
  const t = useMessages(messages);
  const todos = useTodos();
  const update = useUpdateTodo();
  const add = useAddTodo();
  const remove = useDeleteTodo();
  const [showDone, setShowDone] = useState(false);

  // Here rather than in the row: a ticked row moves to the other list, and a callback tied
  // to the row it left would never run.
  function setDone(todo: Todo, done: boolean) {
    update.mutate({ id: todo.id, done }, { onError: () => toast.error(t.failed) });

    if (done) {
      toast(t.ticked, {
        action: { label: t.undo, onClick: () => setDone(todo, false) },
      });
    }
  }

  // Undo writes it again, ticked off if it was: deleting is one tap, so it should be as
  // easy to take back.
  function deleteTodo(todo: Todo) {
    remove.mutate(todo.id, { onError: () => toast.error(t.failed) });
    toast(t.deleted, {
      action: {
        label: t.undo,
        onClick: () =>
          add.mutate(todo.text, {
            onSuccess: (created) => {
              if (todo.doneAt !== null) {
                update.mutate({ id: created.id, done: true });
              }
            },
            onError: () => toast.error(t.failed),
          }),
      },
    });
  }

  const open = todos.data?.filter((todo) => todo.doneAt === null) ?? [];
  const done = todos.data?.filter((todo) => todo.doneAt !== null) ?? [];

  return (
    <div className="max-w-xl">
      <PageHeader
        title={t.title}
        subtitle={
          todos.data && todos.data.length > 0
            ? open.length > 0
              ? t.left(open.length)
              : t.allDone
            : undefined
        }
      />

      <AddForm />

      {todos.isPending ? (
        <Skeleton className="mt-4 h-40" />
      ) : todos.isError ? (
        <p className="text-destructive mt-4 text-sm">{t.loadFailed}</p>
      ) : todos.data.length === 0 ? (
        <p className="text-muted-foreground mt-6 text-sm">{t.empty}</p>
      ) : (
        <>
          {open.length > 0 && (
            <ul className="mt-3 divide-y">
              {open.map((todo) => (
                <TodoRow
                  key={todo.id}
                  todo={todo}
                  onDone={(done) => setDone(todo, done)}
                  onDelete={() => deleteTodo(todo)}
                />
              ))}
            </ul>
          )}

          {done.length > 0 && (
            <section className="mt-6">
              <button
                type="button"
                aria-expanded={showDone}
                onClick={() => setShowDone(!showDone)}
                className="text-muted-foreground hover:text-foreground flex min-h-11 items-center gap-1.5 text-sm"
              >
                {t.showDone(done.length)}
                <ChevronDown
                  className={cn("size-4 transition-transform", showDone && "rotate-180")}
                />
              </button>
              <Collapse open={showDone}>
                <ul className="divide-y">
                  {done.map((todo) => (
                    <TodoRow
                      key={todo.id}
                      todo={todo}
                      onDone={(done) => setDone(todo, done)}
                      onDelete={() => deleteTodo(todo)}
                    />
                  ))}
                </ul>
              </Collapse>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** One field and a button; the field stays focused after adding, for the next one. */
function AddForm() {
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
      onError: () => {
        setText(trimmed);
        toast.error(t.failed);
      },
    });
  }

  return (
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
        <span className="hidden sm:inline">{t.add}</span>
      </Button>
    </form>
  );
}

function TodoRow({
  todo,
  onDone,
  onDelete,
}: {
  todo: Todo;
  onDone: (done: boolean) => void;
  onDelete: () => void;
}) {
  const t = useMessages(messages);
  const update = useUpdateTodo();
  const [editing, setEditing] = useState(false);
  const isDone = todo.doneAt !== null;
  // A just-added one has a stand-in id until the list is fetched again.
  const saved = todo.id > 0;

  return (
    <li className="animate-in fade-in flex items-center gap-1 duration-300">
      <button
        type="button"
        disabled={!saved}
        onClick={() => onDone(!isDone)}
        aria-label={isDone ? t.untick(todo.text) : t.tick(todo.text)}
        className="press group -ml-2.5 flex size-11 shrink-0 items-center justify-center"
      >
        <span
          className={cn(
            "flex size-[22px] items-center justify-center rounded-full border-[1.5px] transition-colors",
            isDone
              ? "bg-foreground border-foreground text-background"
              : "border-muted-foreground group-hover:border-foreground",
          )}
        >
          {isDone && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      </button>

      {editing ? (
        <EditField
          todo={todo}
          onDelete={onDelete}
          onDone={(text) => {
            setEditing(false);

            if (text !== null && text !== todo.text) {
              update.mutate({ id: todo.id, text }, { onError: () => toast.error(t.failed) });
            }
          }}
        />
      ) : (
        <button
          type="button"
          disabled={!saved}
          onClick={() => setEditing(true)}
          aria-label={t.edit(todo.text)}
          className={cn(
            "min-h-11 min-w-0 flex-1 py-2.5 text-left text-base break-words",
            isDone && "text-muted-foreground line-through",
          )}
        >
          {todo.text}
        </button>
      )}

      {isDone && !editing && (
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground shrink-0"
          aria-label={t.remove(todo.text)}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      )}
    </li>
  );
}

/**
 * The wording in a field: Enter or leaving it saves, Escape keeps what was there. A bin
 * beside it deletes the to-do, for one written by mistake.
 */
function EditField({
  todo,
  onDone,
  onDelete,
}: {
  todo: Todo;
  onDone: (text: string | null) => void;
  onDelete: () => void;
}) {
  const t = useMessages(messages);
  const [text, setText] = useState(todo.text);
  // Blur follows Escape and Enter; only the first answer counts.
  const [finished, setFinished] = useState(false);

  function finish(next: string | null) {
    if (!finished) {
      setFinished(true);
      onDone(next === null || next.trim() === "" ? null : next.trim());
    }
  }

  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-1 py-1"
      onSubmit={(event) => {
        event.preventDefault();
        finish(text);
      }}
    >
      <Input
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => finish(text)}
        onKeyDown={(event) => event.key === "Escape" && finish(null)}
        aria-label={t.editLabel}
        maxLength={MAX_TODO_LENGTH}
        enterKeyHint="done"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground shrink-0"
        aria-label={t.remove(todo.text)}
        // Before the field's blur, which would otherwise end the editing first.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          setFinished(true);
          onDelete();
        }}
      >
        <Trash2 />
      </Button>
    </form>
  );
}

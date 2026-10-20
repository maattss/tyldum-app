import { Link } from "react-router";
import { toast } from "sonner";
import { HomeFigure, HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import type { Todo } from "../contract";
import { useTodos, useUpdateTodo } from "../queries";
import { Tick } from "./tick";

const en = {
  label: "To-do",
  tick: (text: string) => `Tick off ${text}`,
  more: (count: number) => `${count} more`,
  ticked: "Ticked off.",
  undo: "Undo",
  failed: "Could not save that. Try again.",
};

const no: typeof en = {
  label: "Huskeliste",
  tick: (text: string) => `Kryss av ${text}`,
  more: (count: number) => `${count} til`,
  ticked: "Krysset av.",
  undo: "Angre",
  failed: "Kunne ikke lagre det. Prøv igjen.",
};

const messages = { en, no };

/** How many open to-dos home lists before "N more". */
const SHOWN = 5;

/**
 * The open to-dos on the home page, newest first, each ticked off from there; the row
 * above them counts them and leads to the list.
 */
export default function TodoHomeRow() {
  const todos = useTodos();
  const update = useUpdateTodo();
  const t = useMessages(messages);
  const open = todos.data?.filter((todo) => todo.doneAt === null) ?? [];

  function setDone(todo: Todo, done: boolean) {
    update.mutate({ id: todo.id, done }, { onError: () => toast.error(t.failed) });

    if (done) {
      toast(t.ticked, { action: { label: t.undo, onClick: () => setDone(todo, false) } });
    }
  }

  return (
    <div>
      <HomeRow to="/todo" label={t.label}>
        {todos.isPending ? (
          <Skeleton className="h-6 w-8" />
        ) : todos.isError ? null : (
          <HomeFigure>{open.length}</HomeFigure>
        )}
      </HomeRow>

      {open.length > 0 && (
        <ul className="-mt-2 pb-3">
          {open.slice(0, SHOWN).map((todo) => (
            <li key={todo.id} className="animate-in fade-in flex items-center gap-1 duration-300">
              <Tick
                done={false}
                disabled={todo.id < 0}
                label={t.tick(todo.text)}
                onClick={() => setDone(todo, true)}
              />
              <Link
                to="/todo"
                className="tap text-muted-foreground hover:text-foreground min-h-11 min-w-0 flex-1 py-2.5 text-[15px] break-words"
              >
                {todo.text}
              </Link>
            </li>
          ))}
          {open.length > SHOWN && (
            <li>
              <Link
                to="/todo"
                className="tap text-muted-foreground hover:text-foreground flex min-h-11 items-center pl-[34px] text-sm"
              >
                {t.more(open.length - SHOWN)}
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

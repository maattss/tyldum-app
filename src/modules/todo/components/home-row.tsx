import { HomeFigure, HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { useTodos } from "../queries";

const en = { label: "To-do" };
const no: typeof en = { label: "Huskeliste" };
const messages = { en, no };

/** How many to-dos are open, on the home page. */
export default function TodoHomeRow() {
  const todos = useTodos();
  const t = useMessages(messages);

  return (
    <HomeRow to="/todo" label={t.label}>
      {todos.isPending ? (
        <Skeleton className="h-6 w-8" />
      ) : todos.isError ? null : (
        <HomeFigure>{todos.data.filter((todo) => todo.doneAt === null).length}</HomeFigure>
      )}
    </HomeRow>
  );
}

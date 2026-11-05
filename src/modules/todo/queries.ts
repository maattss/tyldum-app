import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ok, okJson } from "../../lib/api/client";
import type { Todo, TodoUpdate } from "./contract";

const queryKey = ["todo"] as const;

/** Open ones first, newest at the top; then the done ones, latest ticked off first. */
export const todosQuery = queryOptions({
  queryKey,
  queryFn: async () => (await okJson(api.api.todo.$get())).todos,
});

export function useTodos() {
  return useQuery(todosQuery);
}

/** The list in the server's order, so an optimistic change lands where a reload puts it. */
function inOrder(todos: Todo[]): Todo[] {
  return todos.toSorted(
    (a, b) =>
      Number(a.doneAt !== null) - Number(b.doneAt !== null) ||
      (b.doneAt ?? "").localeCompare(a.doneAt ?? "") ||
      b.id - a.id,
  );
}

/**
 * A change shown at once and sent behind it, since a tick should feel instant; on failure
 * the list goes back to what it was, and either way it is fetched again.
 */
function useOptimistic<Input, Result = unknown>(
  request: (input: Input) => Promise<Result>,
  apply: (todos: Todo[], input: Input) => Todo[],
) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: request,
    onMutate: async (input: Input) => {
      await client.cancelQueries({ queryKey });
      const before = client.getQueryData<Todo[]>(queryKey);

      if (before) {
        client.setQueryData(queryKey, inOrder(apply(before, input)));
      }

      return { before };
    },
    onError: (_error, _input, context) => {
      if (context?.before) {
        client.setQueryData(queryKey, context.before);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
}

export function useAddTodo() {
  return useOptimistic(
    // The new to-do, so a caller can act on it (Undo after a delete ticks it off again).
    async (text: string) => (await okJson(api.api.todo.$post({ json: { text } }))).todo,
    // A stand-in until the list is fetched again; a negative id cannot clash with a real one.
    (todos, text) => [
      { id: -Date.now(), text, doneAt: null, createdAt: new Date().toISOString() },
      ...todos,
    ],
  );
}

export function useUpdateTodo() {
  return useOptimistic(
    ({ id, ...update }: TodoUpdate & { id: number }) =>
      ok(api.api.todo[":id"].$patch({ param: { id: String(id) }, json: update })),
    (todos, { id, text, done }) =>
      todos.map((todo) =>
        todo.id !== id
          ? todo
          : {
              ...todo,
              text: text ?? todo.text,
              doneAt:
                done === undefined
                  ? todo.doneAt
                  : done
                    ? (todo.doneAt ?? new Date().toISOString())
                    : null,
            },
      ),
  );
}

export function useDeleteTodo() {
  return useOptimistic(
    (id: number) => ok(api.api.todo[":id"].$delete({ param: { id: String(id) } })),
    (todos, id) => todos.filter((todo) => todo.id !== id),
  );
}

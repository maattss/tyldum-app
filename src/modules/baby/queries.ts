import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, okJson } from "../../lib/api/client";

const queryKey = ["baby"] as const;

/** The due date, or null until one is set. */
export const dueDateQuery = queryOptions({
  queryKey,
  queryFn: async () => (await okJson(api.api.baby.$get())).dueDate,
});

export function useDueDate() {
  return useQuery(dueDateQuery);
}

export function useSaveDueDate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (dueDate: string) =>
      (await okJson(api.api.baby.$put({ json: { dueDate } }))).dueDate,
    // The answer is the saved date, so it replaces the cache without another request.
    onSuccess: (dueDate) => client.setQueryData(queryKey, dueDate),
  });
}

export function useRemoveDueDate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async () => (await okJson(api.api.baby.$delete())).dueDate,
    onSuccess: (dueDate) => client.setQueryData(queryKey, dueDate),
  });
}

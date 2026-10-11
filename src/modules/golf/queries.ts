import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ok, okJson } from "../../lib/api/client";
import type { BagInput, ProfileInput } from "./contract";

const queryKeys = { profile: ["golf", "profile"], bag: ["golf", "bag"] } as const;

/** The golf profile; empty fields until the user saves one. */
export function useGolfProfile() {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: async () => (await okJson(api.api.golf.profile.$get())).profile,
  });
}

export function useSaveGolfProfile() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: ProfileInput) => ok(api.api.golf.profile.$put({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

/** The saved bag, or null until the first change (the page then shows the default bag). */
export function useGolfBag() {
  return useQuery({
    queryKey: queryKeys.bag,
    queryFn: async () => (await okJson(api.api.golf.bag.$get())).clubs,
  });
}

export function useSaveGolfBag() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: BagInput) =>
      (await okJson(api.api.golf.bag.$put({ json: input }))).clubs,
    // The answer is the bag in order, so it replaces the cache without another request.
    onSuccess: (clubs) => client.setQueryData(queryKeys.bag, clubs),
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ok, okJson } from "../../lib/api/client";
import type { InferResponseType } from "hono/client";
import type { BagInput, ProfileInput, SwingInput } from "./contract";

const queryKeys = {
  profile: ["golf", "profile"],
  bag: ["golf", "bag"],
  swings: ["golf", "swings"],
} as const;

/** Videos kept on this phone (IndexedDB), and one by its key. */
export const videosKey = ["golf", "videos"] as const;

export type SavedSwing = InferResponseType<typeof api.api.golf.swings.$get, 200>["swings"][number];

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

/** Saved swing analyses, newest first. */
export function useSwings() {
  return useQuery({
    queryKey: queryKeys.swings,
    queryFn: async () => (await okJson(api.api.golf.swings.$get())).swings,
  });
}

export function useSaveSwing() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: SwingInput) =>
      (await okJson(api.api.golf.swings.$post({ json: input }))).swing,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.swings }),
  });
}

export function useDeleteSwing() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(api.api.golf.swings[":id"].$delete({ param: { id: String(id) } })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.swings }),
  });
}

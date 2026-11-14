import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, ok, okJson } from "../../lib/api/client";
import { deleteVideo, getVideo, listVideos } from "./lib/video-store";
import type { InferResponseType } from "hono/client";
import type { BagInput, ProfileInput, SwingInput } from "./contract";

const queryKeys = {
  profile: ["golf", "profile"],
  bag: ["golf", "bag"],
  swings: ["golf", "swings"],
} as const;

/** Videos kept on this phone (IndexedDB), and one by its key. */
export const videosKey = ["golf", "videos"] as const;

/**
 * Every video on this phone. Read once per visit: IndexedDB hands back a new Blob each
 * time, and a new Blob means a new object URL and a 4K video decoded all over again.
 */
export function useLocalVideos() {
  return useQuery({
    queryKey: videosKey,
    queryFn: listVideos,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** One video on this phone, or null; read once, for the same reason. */
export function useLocalVideo(key: string | null) {
  return useQuery({
    queryKey: [...videosKey, key],
    queryFn: () => (key === null ? null : getVideo(key)),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Removes a video from this phone; a saved swing keeps its keyframes and numbers. */
export function useRemoveLocalVideo() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: deleteVideo,
    onSuccess: async (_, key) => {
      client.setQueryData([...videosKey, key], null);
      await client.invalidateQueries({ queryKey: videosKey, exact: true });
    },
  });
}

/** A saved swing in the list, without its keyframes. */
export type SwingSummary = InferResponseType<
  typeof api.api.golf.swings.$get,
  200
>["swings"][number];
/** A saved swing with its keyframes. */
export type SavedSwing = InferResponseType<
  (typeof api.api.golf.swings)[":id"]["$get"],
  200
>["swing"];

/** The golf profile; empty fields until the user saves one. */
export const golfProfileQuery = queryOptions({
  queryKey: queryKeys.profile,
  queryFn: async () => (await okJson(api.api.golf.profile.$get())).profile,
});

export function useGolfProfile() {
  return useQuery(golfProfileQuery);
}

export function useSaveGolfProfile() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: ProfileInput) => ok(api.api.golf.profile.$put({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

/** The saved bag, or null until the first change (the page then shows the default bag). */
export const golfBagQuery = queryOptions({
  queryKey: queryKeys.bag,
  queryFn: async () => (await okJson(api.api.golf.bag.$get())).clubs,
});

export function useGolfBag() {
  return useQuery(golfBagQuery);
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
export const swingsQuery = queryOptions({
  queryKey: queryKeys.swings,
  queryFn: async () => (await okJson(api.api.golf.swings.$get())).swings,
});

export function useSwings() {
  return useQuery(swingsQuery);
}

/** One saved swing with its keyframes; null if there is no such swing. */
export function useSwing(id: number) {
  return useQuery({
    queryKey: [...queryKeys.swings, id],
    queryFn: async () => {
      try {
        return (await okJson(api.api.golf.swings[":id"].$get({ param: { id: String(id) } }))).swing;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return null;
        }

        throw error;
      }
    },
    // Only the coach changes a saved swing, and its answer replaces this.
    staleTime: Infinity,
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

/** Ask the swing coach about a saved swing; the answer is saved with it. */
export function useCoachSwing() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, locale }: { id: number; locale: "en" | "no" }) =>
      (
        await okJson(
          api.api.golf.swings[":id"].coach.$post({ param: { id: String(id) }, json: { locale } }),
        )
      ).swing,
    // The answer is the swing as saved: it replaces the one in the list and its own.
    onSuccess: (swing) => {
      client.setQueryData<SavedSwing>([...queryKeys.swings, swing.id], swing);
      client.setQueryData<SwingSummary[]>(queryKeys.swings, (old) =>
        old?.map((candidate) =>
          candidate.id === swing.id
            ? { ...candidate, coaching: swing.coaching, coachedAt: swing.coachedAt }
            : candidate,
        ),
      );
    },
  });
}

export function useDeleteSwing() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(api.api.golf.swings[":id"].$delete({ param: { id: String(id) } })),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: [...queryKeys.swings, id] });
      return client.invalidateQueries({ queryKey: queryKeys.swings, exact: true });
    },
  });
}

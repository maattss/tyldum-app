import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ok, okJson } from "../../lib/api/client";
import type { ProfileInput } from "./contract";

const queryKeys = { profile: ["golf", "profile"] } as const;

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

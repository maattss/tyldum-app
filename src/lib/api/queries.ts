import { useQuery } from "@tanstack/react-query";
import { ok, useApi } from "./client";

/**
 * Query keys in one place, so a mutation can invalidate exactly what it changed.
 */
export const queryKeys = {
  assets: ["assets"],
  finances: ["finances"],
} as const;

/** Every asset with its full value history, the input to Portfolio. */
export function useAssets() {
  const api = useApi();

  return useQuery({
    queryKey: queryKeys.assets,
    queryFn: async () => (await (await ok(api.api.assets.$get())).json()).assets,
  });
}

/** Every month of cash flow, newest first. */
export function useFinances() {
  const api = useApi();

  return useQuery({
    queryKey: queryKeys.finances,
    queryFn: async () => (await (await ok(api.api.finances.$get())).json()).finances,
  });
}

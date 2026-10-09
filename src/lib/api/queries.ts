import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { YearMonth } from "@/lib/domain/year-month";
import { ok, useApi } from "./client";
import type { AssetInput, CashFlowInput, MonthValuesInput } from "./contract";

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

/** Save one month's income and spending; refreshes the cash flow list. */
export function useSaveCashFlow(at: YearMonth) {
  const api = useApi();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: CashFlowInput) =>
      ok(
        api.api.finances[":year"][":month"].$put({
          param: { year: String(at.year), month: String(at.month) },
          json: input,
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.finances }),
  });
}

/** Save one month's asset values (null deletes); refreshes the assets and their history. */
export function useSaveMonthValues(at: YearMonth) {
  const api = useApi();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: MonthValuesInput) =>
      ok(
        api.api["asset-values"][":year"][":month"].$put({
          param: { year: String(at.year), month: String(at.month) },
          json: input,
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Add an asset or liability. */
export function useCreateAsset() {
  const api = useApi();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: AssetInput) => ok(api.api.assets.$post({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Rename or re-type an asset; its recorded values are kept. */
export function useUpdateAsset() {
  const api = useApi();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: AssetInput }) =>
      ok(api.api.assets[":id"].$patch({ param: { id: String(id) }, json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Delete an asset and every value recorded against it. */
export function useDeleteAsset() {
  const api = useApi();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(api.api.assets[":id"].$delete({ param: { id: String(id) } })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { seriesKey } from "@/modules/budget/domain/estimate";
import { Portfolio } from "@/modules/budget/domain/portfolio";
import type { YearMonth } from "@/modules/budget/domain/year-month";
import { api, ok, okJson } from "../../lib/api/client";
import type {
  AssetInput,
  CashFlowInput,
  EstimatorInput,
  HoldingsInput,
  MonthValuesInput,
} from "./contract";

/**
 * Query keys in one place, so a mutation can invalidate exactly what it changed.
 */
export const queryKeys = {
  assets: ["assets"],
  finances: ["finances"],
} as const;

/**
 * Every asset with its value history, estimate settings and vehicle details, plus a
 * Portfolio over them that already knows the house price index series the estimates use.
 */
export function useAssets() {
  return useQuery({
    queryKey: queryKeys.assets,
    queryFn: fetchAssets,
    select: withPortfolio,
  });
}

const fetchAssets = async () => okJson(api.api.budget.assets.$get());

/**
 * Outside the hook, so TanStack Query runs it once per fetch and every page shares one
 * Portfolio, rather than building it again on every render of every page that uses it.
 */
function withPortfolio({ assets, indexes }: Awaited<ReturnType<typeof fetchAssets>>) {
  return {
    assets,
    portfolio: new Portfolio(
      assets,
      new Map(
        indexes.map((series) => [seriesKey(series.region, series.housingType), series.points]),
      ),
    ),
  };
}

export type AssetWithDetails = NonNullable<ReturnType<typeof useAssets>["data"]>["assets"][number];

/** Every month of cash flow, newest first. */
export function useFinances() {
  return useQuery({
    queryKey: queryKeys.finances,
    queryFn: async () => (await (await ok(api.api.budget.finances.$get())).json()).finances,
  });
}

/** Save one month's income and spending; refreshes the cash flow list. */
export function useSaveCashFlow(at: YearMonth) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: CashFlowInput) =>
      ok(
        api.api.budget.finances[":year"][":month"].$put({
          param: { year: String(at.year), month: String(at.month) },
          json: input,
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.finances }),
  });
}

/** Save one month's asset values (null deletes); refreshes the assets and their history. */
export function useSaveMonthValues(at: YearMonth) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: MonthValuesInput) =>
      ok(
        api.api.budget["asset-values"][":year"][":month"].$put({
          param: { year: String(at.year), month: String(at.month) },
          json: input,
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Add an asset or liability. */
export function useCreateAsset() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: AssetInput) => ok(api.api.budget.assets.$post({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Rename or re-type an asset; its recorded values are kept. */
export function useUpdateAsset() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: AssetInput }) =>
      ok(api.api.budget.assets[":id"].$patch({ param: { id: String(id) }, json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Delete an asset and every value recorded against it. */
export function useDeleteAsset() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(api.api.budget.assets[":id"].$delete({ param: { id: String(id) } })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Turn automatic estimates on or change them; null turns them off. */
export function useSaveEstimator(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (estimator: EstimatorInput | null) => {
      const param = { id: String(assetId) };

      return estimator === null
        ? ok(api.api.budget.assets[":id"].estimator.$delete({ param }))
        : ok(api.api.budget.assets[":id"].estimator.$put({ param, json: estimator }));
    },
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Replace what a stock or fund account holds. */
export function useSaveHoldings(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: HoldingsInput) =>
      ok(
        api.api.budget.assets[":id"].holdings.$put({ param: { id: String(assetId) }, json: input }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Look a car up in Statens vegvesen's register by registration number. */
export function useLookupVehicle(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (registration: string) => {
      const response = await api.api.budget.assets[":id"].vehicle.$post({
        param: { id: String(assetId) },
        json: { registration },
      });

      const body = (await response.clone().json()) as { error?: string };

      if (response.status === 404 && body.error === "vehicle_not_found") {
        throw new LookupError("No vehicle has that registration number.");
      }

      if (response.status === 422) {
        throw new LookupError("That is not a Norwegian registration number.");
      }

      return (await ok(Promise.resolve(response))).json();
    },
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** A lookup failure with a message meant for the user. */
export class LookupError extends Error {}

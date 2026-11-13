import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { seriesKey } from "@/modules/budget/domain/estimate";
import type { Instrument, MarketData } from "@/modules/budget/domain/market";
import { Portfolio } from "@/modules/budget/domain/portfolio";
import type { YearMonth } from "@/modules/budget/domain/year-month";
import { api, ok, okJson } from "../../lib/api/client";
import type {
  AssetInput,
  BudgetItemInput,
  CashFlowInput,
  EstimatorInput,
  LoanInput,
  RentalEventInput,
  RentalUnitInput,
  MonthValuesInput,
  TradeInput,
  TradeUpdateInput,
} from "./contract";

/**
 * Query keys in one place, so a mutation can invalidate exactly what it changed.
 */
export const queryKeys = {
  assets: ["assets"],
  finances: ["finances"],
  items: ["budget-items"],
  rentals: ["rentals"],
  instruments: (query: string) => ["instruments", query],
} as const;

/**
 * Every asset with its value history, estimate settings and vehicle details, plus a
 * Portfolio over them that already knows the house price index series the estimates use.
 */
export function useAssets() {
  return useQuery({ ...assetsQuery, select: withPortfolio });
}

const fetchAssets = async () => okJson(api.api.budget.assets.$get());

export const assetsQuery = queryOptions({ queryKey: queryKeys.assets, queryFn: fetchAssets });

/**
 * Outside the hook, so TanStack Query runs it once per fetch and every page shares one
 * Portfolio, rather than building it again on every render of every page that uses it.
 */
function withPortfolio({ assets, indexes, market }: Awaited<ReturnType<typeof fetchAssets>>) {
  const marketData: MarketData = {
    instruments: new Map(
      market.instruments.map((instrument) => [instrument.id, instrument as Instrument]),
    ),
    prices: new Map(market.prices.map((series) => [series.instrumentId, series.points])),
    rates: new Map(market.rates.map((series) => [series.currency, series.points])),
  };

  return {
    assets,
    portfolio: new Portfolio(
      assets,
      new Map(
        indexes.map((series) => [seriesKey(series.region, series.housingType), series.points]),
      ),
      marketData,
    ),
  };
}

export type AssetWithDetails = NonNullable<ReturnType<typeof useAssets>["data"]>["assets"][number];

/** Every month of cash flow, newest first. */
export const financesQuery = queryOptions({
  queryKey: queryKeys.finances,
  queryFn: async () => (await (await ok(api.api.budget.finances.$get())).json()).finances,
});

export function useFinances() {
  return useQuery(financesQuery);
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

/**
 * Set a loan's terms, or with null clear them. The assets carry the terms, and the
 * budget items page and month page work the loan's term out from them.
 */
export function useSaveLoan(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (terms: LoanInput | null) => {
      const param = { id: String(assetId) };

      return terms === null
        ? ok(api.api.budget.assets[":id"].loan.$delete({ param }))
        : ok(api.api.budget.assets[":id"].loan.$put({ param, json: terms }));
    },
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

/** Shares, funds and ETFs matching what was typed, from the price provider. */
export function useInstrumentSearch(query: string) {
  const trimmed = query.trim();

  return useQuery({
    queryKey: queryKeys.instruments(trimmed),
    queryFn: async () =>
      (await okJson(api.api.budget.instruments.$get({ query: { q: trimmed } }))).instruments,
    enabled: trimmed.length >= 2,
    staleTime: 5 * 60_000,
  });
}

/** Why the API refused a trade, for the form to say. */
export class TradeError extends Error {
  readonly code: "oversold" | "unknown_symbol" | "lookup_failed";

  constructor(code: TradeError["code"]) {
    super(code);
    this.code = code;
  }
}

async function tradeOk<T extends Response>(response: Promise<T>): Promise<T> {
  const resolved = await response;

  if (resolved.status === 422 || resolved.status === 502) {
    const { error } = (await resolved.clone().json()) as { error?: string };

    if (error === "oversold" || error === "unknown_symbol" || error === "lookup_failed") {
      throw new TradeError(error);
    }
  }

  return ok(Promise.resolve(resolved));
}

/** Record a purchase or sale; the account's value and holdings follow. */
export function useAddTrade(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: TradeInput) =>
      tradeOk(
        api.api.budget.assets[":id"].trades.$post({ param: { id: String(assetId) }, json: input }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Correct a trade's date, side, units or amount. */
export function useUpdateTrade(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ tradeId, input }: { tradeId: number; input: TradeUpdateInput }) =>
      tradeOk(
        api.api.budget.assets[":id"].trades[":tradeId"].$patch({
          param: { id: String(assetId), tradeId: String(tradeId) },
          json: input,
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** Delete a trade entered by mistake. */
export function useDeleteTrade(assetId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (tradeId: number) =>
      tradeOk(
        api.api.budget.assets[":id"].trades[":tradeId"].$delete({
          param: { id: String(assetId), tradeId: String(tradeId) },
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.assets }),
  });
}

/** The budget's fixed items: income, costs and savings. */
export const itemsQuery = queryOptions({
  queryKey: queryKeys.items,
  queryFn: async () => (await okJson(api.api.budget.items.$get())).items,
});

export function useBudgetItems() {
  return useQuery(itemsQuery);
}

/** Add a fixed item. */
export function useCreateItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: BudgetItemInput) => ok(api.api.budget.items.$post({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.items }),
  });
}

/** Change a fixed item's name, amount, cadence or months. */
export function useUpdateItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: BudgetItemInput }) =>
      ok(api.api.budget.items[":id"].$put({ param: { id: String(id) }, json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.items }),
  });
}

/** Delete a fixed item. */
export function useDeleteItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(api.api.budget.items[":id"].$delete({ param: { id: String(id) } })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.items }),
  });
}

/** Rented-out homes, and the empty months and one-off costs recorded in them. */
export const rentalsQuery = queryOptions({
  queryKey: queryKeys.rentals,
  queryFn: async () => okJson(api.api.budget.rentals.$get()),
});

export function useRentals() {
  return useQuery(rentalsQuery);
}

/** Add a rental unit, or with an id change it. */
export function useSaveUnit() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, input }: { id: number | null; input: RentalUnitInput }) =>
      id === null
        ? ok(api.api.budget.rentals.$post({ json: input }))
        : ok(api.api.budget.rentals[":id"].$put({ param: { id: String(id) }, json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.rentals }),
  });
}

/** Delete a rental unit and its events; its items become the household's own. */
export function useDeleteUnit() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(api.api.budget.rentals[":id"].$delete({ param: { id: String(id) } })),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.rentals });
      await client.invalidateQueries({ queryKey: queryKeys.items });
    },
  });
}

/** Record an empty month or a one-off cost. */
export function useAddEvent(unitId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: RentalEventInput) =>
      ok(
        api.api.budget.rentals[":id"].events.$post({ param: { id: String(unitId) }, json: input }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.rentals }),
  });
}

/** Delete an event recorded by mistake. */
export function useDeleteEvent(unitId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (eventId: number) =>
      ok(
        api.api.budget.rentals[":id"].events[":eventId"].$delete({
          param: { id: String(unitId), eventId: String(eventId) },
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.rentals }),
  });
}

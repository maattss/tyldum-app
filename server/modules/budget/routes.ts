import { Hono } from "hono";
import {
  assetInput,
  budgetItemInput,
  cashFlowInput,
  estimatorInput,
  loanInput,
  rentalEventInput,
  rentalUnitInput,
  monthValuesInput,
  tradeInput,
  tradeUpdateInput,
  vehicleInput,
} from "../../../src/modules/budget/contract.js";
import { isRealMonth, type YearMonth } from "../../../src/modules/budget/domain/year-month.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json, type ValidationErrorBody } from "../../http.js";
import type { PriceProvider, RateProvider } from "./integrations/market.js";
import { normaliseRegistration, type VehicleLookup } from "./integrations/vegvesen.js";
import {
  createAsset,
  deleteAsset,
  listPortfolio,
  saveMonthValues,
  updateAsset,
} from "./repositories/assets.js";
import {
  clearEstimator,
  clearLoan,
  detailsFor,
  indexSeriesFor,
  ownedAssetType,
  saveVehicle,
  setEstimator,
  setLoan,
} from "./repositories/estimators.js";
import { listFinances, saveFinance } from "./repositories/finances.js";
import { createItem, deleteItem, listItems, updateItem } from "./repositories/items.js";
import {
  addEvent,
  createUnit,
  deleteEvent,
  deleteUnit,
  listRentals,
  ownsUnit,
  updateUnit,
} from "./repositories/rentals.js";
import {
  addTrade,
  deleteTrade,
  updateTrade,
  marketFor,
  refreshMarket,
  tradesFor,
} from "./repositories/market.js";

type Dependencies = {
  database: () => Database;
  /** Statens vegvesen's register; null when no API key is configured. */
  lookupVehicle: VehicleLookup | null;
  /** Share and fund prices, and the currency rates to convert them. */
  prices: PriceProvider;
  rates: RateProvider;
};

/** A year and month from the path, or null if they do not name a real month. */
function monthFrom(params: { year: string; month: string }): YearMonth | null {
  const at = { year: Number(params.year), month: Number(params.month) };

  return isRealMonth(at) ? at : null;
}

/** Whether an item may belong to this unit: none, or one of the user's own. */
async function unitFits(db: Database, userId: string, unitId: number | null): Promise<boolean> {
  return unitId === null || (await ownsUnit(db, userId, unitId));
}

/**
 * The budget module's routes, mounted at /api/budget behind the session check.
 *
 * Chained, like the app itself, so the typed client sees every route.
 */
export function budgetRoutes({ database, lookupVehicle, prices, rates }: Dependencies) {
  return (
    new Hono<AppEnv>()
      .get("/finances", async (c) => {
        return c.json({ finances: await listFinances(database(), c.get("userId")) });
      })

      .put("/finances/:year/:month", json(cashFlowInput), async (c) => {
        const at = monthFrom(c.req.param());

        if (at === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const finance = await saveFinance(database(), c.get("userId"), at, c.req.valid("json"));

        return c.json({ finance });
      })

      // The budget's fixed items: income, costs and savings on their cadences.
      .get("/items", async (c) => {
        return c.json({ items: await listItems(database(), c.get("userId")) });
      })

      .post("/items", json(budgetItemInput), async (c) => {
        const input = c.req.valid("json");

        if (!(await unitFits(database(), c.get("userId"), input.rentalUnitId))) {
          return c.json({ error: "unknown_rental_unit" }, 422);
        }

        const item = await createItem(database(), c.get("userId"), input);

        return c.json({ item }, 201);
      })

      .put("/items/:id", json(budgetItemInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const input = c.req.valid("json");

        if (!(await unitFits(database(), c.get("userId"), input.rentalUnitId))) {
          return c.json({ error: "unknown_rental_unit" }, 422);
        }

        const item = id === null ? null : await updateItem(database(), c.get("userId"), id, input);

        return item ? c.json({ item }) : c.json({ error: "not_found" }, 404);
      })

      .delete("/items/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted = id !== null && (await deleteItem(database(), c.get("userId"), id));

        return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      // Rented-out homes, and the empty months and one-off costs recorded in them.
      .get("/rentals", async (c) => {
        return c.json(await listRentals(database(), c.get("userId")));
      })

      .post("/rentals", json(rentalUnitInput), async (c) => {
        const unit = await createUnit(database(), c.get("userId"), c.req.valid("json"));

        return unit === "wrong_asset"
          ? c.json({ error: "wrong_asset" }, 422)
          : c.json({ unit }, 201);
      })

      .put("/rentals/:id", json(rentalUnitInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const unit =
          id === null
            ? "not_found"
            : await updateUnit(database(), c.get("userId"), id, c.req.valid("json"));

        return unit === "not_found"
          ? c.json({ error: "not_found" }, 404)
          : unit === "wrong_asset"
            ? c.json({ error: "wrong_asset" }, 422)
            : c.json({ unit });
      })

      .delete("/rentals/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted = id !== null && (await deleteUnit(database(), c.get("userId"), id));

        return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      .post("/rentals/:id/events", json(rentalEventInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const event =
          id === null ? null : await addEvent(database(), c.get("userId"), id, c.req.valid("json"));

        return event ? c.json({ event }, 201) : c.json({ error: "not_found" }, 404);
      })

      .delete("/rentals/:id/events/:eventId", async (c) => {
        const id = idFrom(c.req.param("id"));
        const eventId = idFrom(c.req.param("eventId"));
        const deleted =
          id !== null &&
          eventId !== null &&
          (await deleteEvent(database(), c.get("userId"), id, eventId));

        return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      // Assets with their history, estimate settings, vehicle details and trades, plus
      // the index series and market prices those need: everything the pages compute
      // values from.
      .get("/assets", async (c) => {
        const db = database();
        const portfolio = await listPortfolio(db, c.get("userId"));
        const ids = portfolio.map((asset) => asset.id);
        const [{ estimators, vehicles, loans }, trades] = await Promise.all([
          detailsFor(db, ids),
          tradesFor(db, ids),
        ]);
        const [indexes, market] = await Promise.all([
          indexSeriesFor(db, estimators.values()),
          marketFor(db, [...trades.values()].flat()),
        ]);

        return c.json({
          assets: portfolio.map((asset) => ({
            ...asset,
            estimator: estimators.get(asset.id) ?? null,
            vehicle: vehicles.get(asset.id) ?? null,
            loan: loans.get(asset.id) ?? null,
            trades: trades.get(asset.id) ?? [],
          })),
          indexes,
          market,
        });
      })

      // Shares, funds and ETFs by name, ticker or ISIN, for the trade form.
      .get("/instruments", async (c) => {
        const query = (c.req.query("q") ?? "").trim();

        if (query.length < 2) {
          return c.json({ instruments: [] });
        }

        try {
          return c.json({ instruments: await prices.search(query.slice(0, 64)) });
        } catch (error) {
          console.error("Instrument search failed:", error);

          return c.json({ error: "search_failed" }, 502);
        }
      })

      .post("/assets/:id/trades", json(tradeInput), async (c) => {
        const id = idFrom(c.req.param("id"));

        if (id === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const db = database();
        let saved: Awaited<ReturnType<typeof addTrade>>;

        try {
          saved = await addTrade(db, c.get("userId"), id, c.req.valid("json"), prices);
        } catch (error) {
          console.error("Instrument lookup failed:", error);

          return c.json({ error: "lookup_failed" }, 502);
        }

        if (saved.result !== "saved") {
          return saved.result === "not_found"
            ? c.json({ error: "not_found" }, 404)
            : c.json({ error: saved.result }, 422);
        }

        // Prices for a new instrument now rather than tonight, so the value shows at once.
        // The cron catches up if this fails.
        await refreshMarket(db, prices, rates, saved.instrument.id).catch((error: unknown) =>
          console.error("Price refresh after a trade failed:", error),
        );

        return c.json({ trade: saved.trade }, 201);
      })

      .patch("/assets/:id/trades/:tradeId", json(tradeUpdateInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const tradeId = idFrom(c.req.param("tradeId"));

        if (id === null || tradeId === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const db = database();
        const saved = await updateTrade(db, c.get("userId"), id, tradeId, c.req.valid("json"));

        if (saved.result !== "saved") {
          return saved.result === "not_found"
            ? c.json({ error: "not_found" }, 404)
            : c.json({ error: "oversold" }, 422);
        }

        // A trade moved back in time needs the prices from then; the cron catches up if
        // this fails.
        await refreshMarket(db, prices, rates, saved.trade.instrumentId).catch((error: unknown) =>
          console.error("Price refresh after a trade change failed:", error),
        );

        return c.json({ trade: saved.trade });
      })

      .delete("/assets/:id/trades/:tradeId", async (c) => {
        const id = idFrom(c.req.param("id"));
        const tradeId = idFrom(c.req.param("tradeId"));
        const result =
          id === null || tradeId === null
            ? "not_found"
            : await deleteTrade(database(), c.get("userId"), id, tradeId);

        return result === "deleted"
          ? c.body(null, 204)
          : result === "oversold"
            ? c.json({ error: "oversold" }, 422)
            : c.json({ error: "not_found" }, 404);
      })

      .put("/assets/:id/estimator", json(estimatorInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const result =
          id === null
            ? "not_found"
            : await setEstimator(database(), c.get("userId"), id, c.req.valid("json"));

        return result === "saved"
          ? c.body(null, 204)
          : result === "wrong_type"
            ? c.json({ error: "wrong_type" }, 422)
            : c.json({ error: "not_found" }, 404);
      })

      .delete("/assets/:id/estimator", async (c) => {
        const id = idFrom(c.req.param("id"));
        const cleared = id !== null && (await clearEstimator(database(), c.get("userId"), id));

        return cleared ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      // A mortgage's or loan's terms: paid down between recorded values, and budgeted.
      .put("/assets/:id/loan", json(loanInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const result =
          id === null
            ? "not_found"
            : await setLoan(database(), c.get("userId"), id, c.req.valid("json"));

        return result === "saved"
          ? c.body(null, 204)
          : result === "wrong_type"
            ? c.json({ error: "wrong_type" }, 422)
            : c.json({ error: "not_found" }, 404);
      })

      .delete("/assets/:id/loan", async (c) => {
        const id = idFrom(c.req.param("id"));
        const cleared = id !== null && (await clearLoan(database(), c.get("userId"), id));

        return cleared ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      // Look a car up in Statens vegvesen's register by registration and remember it.
      .post("/assets/:id/vehicle", json(vehicleInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const registration = normaliseRegistration(c.req.valid("json").registration);

        if (id === null) {
          return c.json({ error: "not_found" }, 404);
        }

        if (registration === null) {
          return c.json(
            {
              error: "invalid",
              fields: { registration: ["That is not a Norwegian registration number."] },
            } satisfies ValidationErrorBody,
            422,
          );
        }

        if (lookupVehicle === null) {
          return c.json({ error: "lookup_unavailable" }, 503);
        }

        // Whose asset and what kind before asking Vegvesen, not after.
        const type = await ownedAssetType(database(), c.get("userId"), id);

        if (type === null) {
          return c.json({ error: "not_found" }, 404);
        }

        if (type !== "car") {
          return c.json({ error: "wrong_type" }, 422);
        }

        let result: Awaited<ReturnType<VehicleLookup>>;

        try {
          result = await lookupVehicle(registration);
        } catch (error) {
          // Down, slow or answering oddly: say so rather than a bare 500.
          console.error("Vegvesen lookup failed:", error);

          return c.json({ error: "lookup_failed" }, 502);
        }

        if (!result.found) {
          return c.json({ error: "vehicle_not_found" }, 404);
        }

        const saved = await saveVehicle(database(), c.get("userId"), id, result.vehicle);

        return saved === "saved"
          ? c.json({ vehicle: result.vehicle })
          : saved === "wrong_type"
            ? c.json({ error: "wrong_type" }, 422)
            : c.json({ error: "not_found" }, 404);
      })

      .post("/assets", json(assetInput), async (c) => {
        const asset = await createAsset(database(), c.get("userId"), c.req.valid("json"));

        return c.json({ asset }, 201);
      })

      .patch("/assets/:id", json(assetInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const updated =
          id !== null && (await updateAsset(database(), c.get("userId"), id, c.req.valid("json")));

        return updated ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      .delete("/assets/:id", async (c) => {
        const id = idFrom(c.req.param("id"));
        const deleted = id !== null && (await deleteAsset(database(), c.get("userId"), id));

        return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })

      .put("/asset-values/:year/:month", json(monthValuesInput), async (c) => {
        const at = monthFrom(c.req.param());

        if (at === null) {
          return c.json({ error: "not_found" }, 404);
        }

        const result = await saveMonthValues(
          database(),
          c.get("userId"),
          at,
          c.req.valid("json").values,
        );

        return result === "saved" ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
      })
  );
}

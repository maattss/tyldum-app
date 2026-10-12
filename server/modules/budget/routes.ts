import { Hono } from "hono";
import {
  assetInput,
  cashFlowInput,
  estimatorInput,
  holdingsInput,
  monthValuesInput,
  vehicleInput,
} from "../../../src/modules/budget/contract.js";
import { isRealMonth, type YearMonth } from "../../../src/modules/budget/domain/year-month.js";
import type { Database } from "../../db/database.js";
import { type AppEnv, idFrom, json, type ValidationErrorBody } from "../../http.js";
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
  detailsFor,
  indexSeriesFor,
  ownedAssetType,
  saveVehicle,
  setEstimator,
} from "./repositories/estimators.js";
import { listFinances, saveFinance } from "./repositories/finances.js";
import { holdingsFor, saveHoldings } from "./repositories/holdings.js";

type Dependencies = {
  database: () => Database;
  /** Statens vegvesen's register; null when no API key is configured. */
  lookupVehicle: VehicleLookup | null;
};

/** A year and month from the path, or null if they do not name a real month. */
function monthFrom(params: { year: string; month: string }): YearMonth | null {
  const at = { year: Number(params.year), month: Number(params.month) };

  return isRealMonth(at) ? at : null;
}

/**
 * The budget module's routes, mounted at /api/budget behind the session check.
 *
 * Chained, like the app itself, so the typed client sees every route.
 */
export function budgetRoutes({ database, lookupVehicle }: Dependencies) {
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

      // Assets with their history, estimate settings, vehicle details and holdings, plus the index
      // series those estimates need: everything the pages compute values from.
      .get("/assets", async (c) => {
        const db = database();
        const portfolio = await listPortfolio(db, c.get("userId"));
        const ids = portfolio.map((asset) => asset.id);
        const [{ estimators, vehicles }, holdings] = await Promise.all([
          detailsFor(db, ids),
          holdingsFor(db, ids),
        ]);

        return c.json({
          assets: portfolio.map((asset) => ({
            ...asset,
            estimator: estimators.get(asset.id) ?? null,
            vehicle: vehicles.get(asset.id) ?? null,
            holdings: holdings.get(asset.id) ?? [],
          })),
          indexes: await indexSeriesFor(db, estimators.values()),
        });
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

      .put("/assets/:id/holdings", json(holdingsInput), async (c) => {
        const id = idFrom(c.req.param("id"));
        const result =
          id === null
            ? "not_found"
            : await saveHoldings(database(), c.get("userId"), id, c.req.valid("json"));

        return result === "saved"
          ? c.body(null, 204)
          : result === "wrong_type"
            ? c.json({ error: "wrong_type" }, 422)
            : c.json({ error: "not_found" }, 404);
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

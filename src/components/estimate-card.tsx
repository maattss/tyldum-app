import { Car, TrendingUp } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type AssetWithDetails,
  LookupError,
  useLookupVehicle,
  useSaveEstimator,
} from "@/lib/api/queries";
import {
  SSB_HOUSING_TYPES,
  SSB_REGIONS,
  seriesKey,
  type SsbHousingType,
  type SsbRegion,
} from "@/lib/domain/estimate";
import { formatKr } from "@/lib/domain/money";
import type { Portfolio } from "@/lib/domain/portfolio";
import { addMonths, currentYearMonth, monthLabel } from "@/lib/domain/year-month";

/** The default yearly depreciation offered for a car. */
const DEFAULT_CAR_RATE_PERCENT = 12;

/**
 * Automatic estimates for one asset: a home follows SSB's regional house price index, a
 * car loses a fixed share a year and can be identified by its registration number.
 * Other asset types have no estimate to offer, so the card is not shown for them.
 */
export function EstimateCard({
  asset,
  portfolio,
}: {
  asset: AssetWithDetails;
  portfolio: Portfolio;
}) {
  if (asset.type !== "property" && asset.type !== "car") {
    return null;
  }

  const now = currentYearMonth();
  const valuation = portfolio.valuationOf(asset, now);
  const latest = [...asset.values].sort(
    (a, b) => b.year * 100 + b.month - (a.year * 100 + a.month),
  )[0];

  return (
    <section id="estimate" className="bg-card mt-6 scroll-mt-6 space-y-5 rounded-xl border p-5">
      <div className="flex items-start gap-3">
        {asset.type === "property" ? (
          <TrendingUp className="text-muted-foreground mt-0.5 size-5" />
        ) : (
          <Car className="text-muted-foreground mt-0.5 size-5" />
        )}
        <div>
          <h2 className="font-medium">Automatic estimate</h2>
          <p className="text-muted-foreground text-sm">
            {asset.type === "property"
              ? "Follow the price of used homes in your region (SSB), starting from the last value you recorded."
              : "Lose a fixed share of value every year, starting from the last value you recorded."}{" "}
            A value you record yourself always takes over as the new starting point.
          </p>
        </div>
      </div>

      {valuation.source === "estimated" && latest && (
        <p className="bg-muted/50 rounded-lg px-3 py-2 text-sm">
          Estimated now: <span className="font-medium tabular-nums">{formatKr(valuation.ore)}</span>
          <span className="text-muted-foreground">
            {" "}
            from {formatKr(latest.ore)} in {monthLabel(latest)}
          </span>
        </p>
      )}

      {asset.estimator && <EstimateStatus asset={asset} portfolio={portfolio} />}

      {asset.type === "property" ? (
        <HouseIndexSettings asset={asset} />
      ) : (
        <>
          <VehicleLookup asset={asset} />
          <DepreciationSettings asset={asset} />
        </>
      )}
    </section>
  );
}

/**
 * When an estimate has nothing to show yet, say why and when it will, rather than leaving
 * the user to wonder whether it is working.
 */
function EstimateStatus({ asset, portfolio }: { asset: AssetWithDetails; portfolio: Portfolio }) {
  const now = currentYearMonth();
  const valuation = portfolio.valuationOf(asset, now);
  const estimator = asset.estimator;

  if (estimator === null || valuation.source === "estimated" || valuation.source === "none") {
    return null;
  }

  if (estimator.kind === "depreciation") {
    return (
      <p className="text-muted-foreground text-sm">
        Your value for {monthLabel(now)} is the starting point. Estimates begin in{" "}
        {monthLabel(addMonths(now, 1))}.
      </p>
    );
  }

  const series = portfolio.indexes.get(seriesKey(estimator.region, estimator.housingType)) ?? [];
  const published = series.at(-1);

  return (
    <p className="text-muted-foreground text-sm">
      {published
        ? `SSB has published figures up to Q${published.quarter} ${published.year}. `
        : "SSB's figures for this region have not been loaded yet. "}
      The estimate moves once SSB publishes a quarter after the one your latest value was recorded
      in; SSB publishes a few weeks after each quarter ends.
    </p>
  );
}

function HouseIndexSettings({ asset }: { asset: AssetWithDetails }) {
  const current = asset.estimator?.kind === "house_index" ? asset.estimator : null;
  const [region, setRegion] = useState<SsbRegion | "">(current?.region ?? "");
  const [housingType, setHousingType] = useState<SsbHousingType | "">(current?.housingType ?? "");
  const save = useSaveEstimator(asset.id);

  function submit(event: FormEvent) {
    event.preventDefault();

    if (region === "" || housingType === "") {
      return;
    }

    save.mutate(
      { kind: "house_index", region, housingType },
      {
        onSuccess: () => toast.success("Estimates on"),
        onError: () => toast.error("Could not save."),
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div className="w-full space-y-2 sm:w-64">
        <Label htmlFor="ssb-region">Region</Label>
        <Select value={region} onValueChange={(value) => setRegion(value as SsbRegion)}>
          <SelectTrigger id="ssb-region" className="w-full">
            <SelectValue placeholder="Choose a region" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SSB_REGIONS).map(([code, label]) => (
              <SelectItem key={code} value={code}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="w-full space-y-2 sm:w-56">
        <Label htmlFor="ssb-housing-type">Type of home</Label>
        <Select
          value={housingType}
          onValueChange={(value) => setHousingType(value as SsbHousingType)}
        >
          <SelectTrigger id="ssb-housing-type" className="w-full">
            <SelectValue placeholder="Choose a type" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SSB_HOUSING_TYPES).map(([code, label]) => (
              <SelectItem key={code} value={code}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={region === "" || housingType === "" || save.isPending}>
        {current ? "Update" : "Turn on"}
      </Button>
      {current && <TurnOff assetId={asset.id} />}
    </form>
  );
}

function DepreciationSettings({ asset }: { asset: AssetWithDetails }) {
  const current = asset.estimator?.kind === "depreciation" ? asset.estimator : null;
  const [percent, setPercent] = useState(
    String(current ? current.annualRateBp / 100 : DEFAULT_CAR_RATE_PERCENT),
  );
  const [error, setError] = useState<string | null>(null);
  const save = useSaveEstimator(asset.id);

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(percent.replace(",", "."));

    if (!Number.isFinite(value) || value < 0 || value > 50) {
      setError("Use a percentage between 0 and 50.");
      return;
    }

    setError(null);
    save.mutate(
      { kind: "depreciation", annualRateBp: Math.round(value * 100) },
      {
        onSuccess: () => toast.success("Estimates on"),
        onError: () => toast.error("Could not save."),
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div className="space-y-2">
        <Label htmlFor="depreciation">Value lost per year</Label>
        <div className="relative w-32">
          <Input
            id="depreciation"
            inputMode="decimal"
            className="pr-8 text-right tabular-nums"
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
            aria-invalid={error !== null}
          />
          <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
            %
          </span>
        </div>
      </div>
      <Button type="submit" disabled={save.isPending}>
        {current ? "Update" : "Turn on"}
      </Button>
      {current && <TurnOff assetId={asset.id} />}
      {error ? (
        <p className="text-destructive w-full text-sm">{error}</p>
      ) : (
        <p className="text-muted-foreground w-full text-xs">
          Most cars lose 10–15 % a year; new cars and electric cars often more at first.
        </p>
      )}
    </form>
  );
}

function VehicleLookup({ asset }: { asset: AssetWithDetails }) {
  const [registration, setRegistration] = useState(asset.vehicle?.registration ?? "");
  const lookup = useLookupVehicle(asset.id);
  const vehicle = asset.vehicle;

  function submit(event: FormEvent) {
    event.preventDefault();
    lookup.mutate(registration, {
      onError: (error) =>
        toast.error(error instanceof LookupError ? error.message : "The lookup failed. Try again."),
    });
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor="registration">Registration number</Label>
          <Input
            id="registration"
            className="w-36 uppercase"
            placeholder="EK 12345"
            autoComplete="off"
            value={registration}
            onChange={(event) => setRegistration(event.target.value)}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={registration.trim() === "" || lookup.isPending}
        >
          Look up
        </Button>
      </form>
      {vehicle && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Car</dt>
          <dd>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Unknown"}</dd>
          {vehicle.firstRegistered && (
            <>
              <dt className="text-muted-foreground">First registered</dt>
              <dd>{new Date(vehicle.firstRegistered).toLocaleDateString("en-GB")}</dd>
            </>
          )}
          {vehicle.fuel && (
            <>
              <dt className="text-muted-foreground">Fuel</dt>
              <dd>{vehicle.fuel}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Source</dt>
          <dd>Statens vegvesen, {vehicle.registration}</dd>
        </dl>
      )}
    </div>
  );
}

function TurnOff({ assetId }: { assetId: number }) {
  const save = useSaveEstimator(assetId);

  return (
    <Button
      type="button"
      variant="ghost"
      disabled={save.isPending}
      onClick={() =>
        save.mutate(null, {
          onSuccess: () => toast.success("Estimates off"),
          onError: () => toast.error("Could not save."),
        })
      }
    >
      Turn off
    </Button>
  );
}

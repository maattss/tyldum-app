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
} from "@/modules/budget/queries";
import {
  SSB_HOUSING_TYPES,
  SSB_REGIONS,
  seriesKey,
  type SsbHousingType,
  type SsbRegion,
} from "@/modules/budget/domain/estimate";
import type { Portfolio } from "@/modules/budget/domain/portfolio";
import { addMonths, currentYearMonth, monthLabel } from "@/modules/budget/domain/year-month";
import { localizeError } from "@/modules/budget/messages";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { useAmounts } from "../amounts";

/** The default yearly depreciation offered for a car. */
const DEFAULT_CAR_RATE_PERCENT = 12;

const en = {
  title: "Automatic estimate",
  propertyHint:
    "Follow the price of used homes in your region (SSB), starting from the last value you recorded.",
  carHint: "Lose a fixed share of value every year, starting from the last value you recorded.",
  takesOver: "A value you record yourself always takes over as the new starting point.",
  estimatedNow: "Estimated now:",
  estimatedFrom: (amount: string, month: string) => `from ${amount} in ${month}`,
  depreciationStatus: (start: string, next: string) =>
    `Your value for ${start} is the starting point. Estimates begin in ${next}.`,
  ssbPublished: (quarter: number, year: number) =>
    `SSB has published figures up to Q${quarter} ${year}. `,
  ssbNotLoaded: "SSB's figures for this region have not been loaded yet. ",
  ssbMoves:
    "The estimate moves once SSB publishes a quarter after the one your latest value was recorded in; SSB publishes a few weeks after each quarter ends.",
  estimatesOn: "Estimates on",
  estimatesOff: "Estimates off",
  saveFailed: "Could not save.",
  region: "Region",
  chooseRegion: "Choose a region",
  homeType: "Type of home",
  chooseType: "Choose a type",
  update: "Update",
  turnOn: "Turn on",
  turnOff: "Turn off",
  percentRange: "Use a percentage between 0 and 50.",
  valueLostPerYear: "Value lost per year",
  carRateHint: "Most cars lose 10–15 % a year; new cars and electric cars often more at first.",
  lookupFailed: "The lookup failed. Try again.",
  registration: "Registration number",
  lookUp: "Look up",
  car: "Car",
  unknown: "Unknown",
  firstRegistered: "First registered",
  fuel: "Fuel",
  source: "Source",
};

const no: typeof en = {
  title: "Automatisk estimat",
  propertyHint:
    "Følg prisen på brukte boliger i din region (SSB), med utgangspunkt i den siste verdien du registrerte.",
  carHint:
    "Tap en fast andel av verdien hvert år, med utgangspunkt i den siste verdien du registrerte.",
  takesOver: "En verdi du registrerer selv blir alltid det nye utgangspunktet.",
  estimatedNow: "Estimert nå:",
  estimatedFrom: (amount: string, month: string) => `fra ${amount} i ${month.toLowerCase()}`,
  depreciationStatus: (start: string, next: string) =>
    `Verdien din for ${start.toLowerCase()} er utgangspunktet. Estimatene starter i ${next.toLowerCase()}.`,
  ssbPublished: (quarter: number, year: number) =>
    `SSB har publisert tall til og med ${quarter}. kvartal ${year}. `,
  ssbNotLoaded: "SSBs tall for denne regionen er ikke hentet ennå. ",
  ssbMoves:
    "Estimatet endrer seg når SSB publiserer et kvartal etter det kvartalet den siste verdien din ble registrert i. SSB publiserer noen uker etter hvert kvartal.",
  estimatesOn: "Estimat slått på",
  estimatesOff: "Estimat slått av",
  saveFailed: "Kunne ikke lagre.",
  region: "Region",
  chooseRegion: "Velg en region",
  homeType: "Boligtype",
  chooseType: "Velg en type",
  update: "Oppdater",
  turnOn: "Slå på",
  turnOff: "Slå av",
  percentRange: "Bruk en prosent mellom 0 og 50.",
  valueLostPerYear: "Verditap per år",
  carRateHint: "De fleste biler taper 10–15 % i året; nye biler og elbiler ofte mer i starten.",
  lookupFailed: "Oppslaget feilet. Prøv igjen.",
  registration: "Registreringsnummer",
  lookUp: "Slå opp",
  car: "Bil",
  unknown: "Ukjent",
  firstRegistered: "Første gang registrert",
  fuel: "Drivstoff",
  source: "Kilde",
};

const messages = { en, no };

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
  const { kr } = useAmounts();
  const { locale } = useLocale();
  const t = useMessages(messages);

  if (asset.type !== "property" && asset.type !== "car") {
    return null;
  }

  const now = currentYearMonth();
  const valuation = portfolio.valuationOf(asset, now);
  const latest = [...asset.values].sort(
    (a, b) => b.year * 100 + b.month - (a.year * 100 + a.month),
  )[0];

  return (
    <section id="estimate" className="bg-card mt-6 scroll-mt-6 space-y-5 rounded-card p-5">
      <div className="flex items-start gap-3">
        {asset.type === "property" ? (
          <TrendingUp className="text-muted-foreground mt-0.5 size-5 shrink-0" />
        ) : (
          <Car className="text-muted-foreground mt-0.5 size-5 shrink-0" />
        )}
        <div>
          <h2 className="section-title">{t.title}</h2>
          <p className="text-muted-foreground text-sm">
            {asset.type === "property" ? t.propertyHint : t.carHint} {t.takesOver}
          </p>
        </div>
      </div>

      {valuation.source === "estimated" && latest && (
        <p className="bg-muted/50 rounded-lg px-3 py-2 text-sm">
          {t.estimatedNow} <span className="font-medium tabular-nums">{kr(valuation.ore)}</span>
          <span className="text-muted-foreground">
            {" "}
            {t.estimatedFrom(kr(latest.ore), monthLabel(latest, locale))}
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
  const { locale } = useLocale();
  const t = useMessages(messages);
  const now = currentYearMonth();
  const valuation = portfolio.valuationOf(asset, now);
  const estimator = asset.estimator;

  if (estimator === null || valuation.source === "estimated" || valuation.source === "none") {
    return null;
  }

  if (estimator.kind === "depreciation") {
    return (
      <p className="text-muted-foreground text-sm">
        {t.depreciationStatus(monthLabel(now, locale), monthLabel(addMonths(now, 1), locale))}
      </p>
    );
  }

  const series = portfolio.indexes.get(seriesKey(estimator.region, estimator.housingType)) ?? [];
  const published = series.at(-1);

  return (
    <p className="text-muted-foreground text-sm">
      {published ? t.ssbPublished(published.quarter, published.year) : t.ssbNotLoaded}
      {t.ssbMoves}
    </p>
  );
}

function HouseIndexSettings({ asset }: { asset: AssetWithDetails }) {
  const current = asset.estimator?.kind === "house_index" ? asset.estimator : null;
  const [region, setRegion] = useState<SsbRegion | "">(current?.region ?? "");
  const [housingType, setHousingType] = useState<SsbHousingType | "">(current?.housingType ?? "");
  const save = useSaveEstimator(asset.id);
  const { locale } = useLocale();
  const t = useMessages(messages);

  function submit(event: FormEvent) {
    event.preventDefault();

    if (region === "" || housingType === "") {
      return;
    }

    save.mutate(
      { kind: "house_index", region, housingType },
      {
        onSuccess: () => toast.success(t.estimatesOn),
        onError: () => toast.error(t.saveFailed),
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-x-3 gap-y-4">
      {/* A grid, not space-y: Radix puts a hidden native select after the trigger, and
          space-y would give the trigger a bottom margin that lifts it off the button's line. */}
      <div className="grid w-full gap-2 sm:w-64">
        <Label htmlFor="ssb-region">{t.region}</Label>
        <Select value={region} onValueChange={(value) => setRegion(value as SsbRegion)}>
          <SelectTrigger id="ssb-region" className="w-full">
            <SelectValue placeholder={t.chooseRegion} />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SSB_REGIONS).map(([code, label]) => (
              <SelectItem key={code} value={code}>
                {label[locale]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid w-full gap-2 sm:w-56">
        <Label htmlFor="ssb-housing-type">{t.homeType}</Label>
        <Select
          value={housingType}
          onValueChange={(value) => setHousingType(value as SsbHousingType)}
        >
          <SelectTrigger id="ssb-housing-type" className="w-full">
            <SelectValue placeholder={t.chooseType} />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SSB_HOUSING_TYPES).map(([code, label]) => (
              <SelectItem key={code} value={code}>
                {label[locale]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={region === "" || housingType === "" || save.isPending}>
        {current ? t.update : t.turnOn}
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
  const t = useMessages(messages);

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(percent.replace(",", "."));

    if (!Number.isFinite(value) || value < 0 || value > 50) {
      setError(t.percentRange);
      return;
    }

    setError(null);
    save.mutate(
      { kind: "depreciation", annualRateBp: Math.round(value * 100) },
      {
        onSuccess: () => toast.success(t.estimatesOn),
        onError: () => toast.error(t.saveFailed),
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-x-3 gap-y-4">
      <div className="space-y-2">
        <Label htmlFor="depreciation">{t.valueLostPerYear}</Label>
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
      <Button type="submit" pending={save.isPending}>
        {current ? t.update : t.turnOn}
      </Button>
      {current && <TurnOff assetId={asset.id} />}
      {error ? (
        <p className="text-destructive w-full text-sm">{error}</p>
      ) : (
        <p className="text-muted-foreground w-full text-xs">{t.carRateHint}</p>
      )}
    </form>
  );
}

function VehicleLookup({ asset }: { asset: AssetWithDetails }) {
  const [registration, setRegistration] = useState(asset.vehicle?.registration ?? "");
  const lookup = useLookupVehicle(asset.id);
  const vehicle = asset.vehicle;
  const { locale } = useLocale();
  const t = useMessages(messages);

  function submit(event: FormEvent) {
    event.preventDefault();
    lookup.mutate(registration, {
      onError: (error) =>
        toast.error(
          error instanceof LookupError ? localizeError(error.message, locale) : t.lookupFailed,
        ),
    });
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-x-3 gap-y-4">
        <div className="space-y-2">
          <Label htmlFor="registration">{t.registration}</Label>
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
          disabled={registration.trim() === ""}
          pending={lookup.isPending}
        >
          {t.lookUp}
        </Button>
      </form>
      {vehicle && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t.car}</dt>
          <dd>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || t.unknown}</dd>
          {vehicle.firstRegistered && (
            <>
              <dt className="text-muted-foreground">{t.firstRegistered}</dt>
              <dd>{new Date(vehicle.firstRegistered).toLocaleDateString(intlLocale(locale))}</dd>
            </>
          )}
          {vehicle.fuel && (
            <>
              <dt className="text-muted-foreground">{t.fuel}</dt>
              <dd>{vehicle.fuel}</dd>
            </>
          )}
          <dt className="text-muted-foreground">{t.source}</dt>
          <dd>Statens vegvesen, {vehicle.registration}</dd>
        </dl>
      )}
    </div>
  );
}

function TurnOff({ assetId }: { assetId: number }) {
  const save = useSaveEstimator(assetId);
  const t = useMessages(messages);

  return (
    <Button
      type="button"
      variant="ghost"
      pending={save.isPending}
      onClick={() =>
        save.mutate(null, {
          onSuccess: () => toast.success(t.estimatesOff),
          onError: () => toast.error(t.saveFailed),
        })
      }
    >
      {t.turnOff}
    </Button>
  );
}

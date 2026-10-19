import { TriangleAlert } from "lucide-react";
import { Link } from "react-router";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { type SwingMeasurements, swingSigns } from "../domain/swing";
import { limitsCopy, measurementCopy, signCopy } from "../swing-messages";

// Whole numbers: the landmarks wobble by a centimetre or two, so a decimal would be noise.
const whole = (value: number, locale: "en" | "no") =>
  new Intl.NumberFormat(locale === "no" ? "nb-NO" : "en-GB", { maximumFractionDigits: 0 }).format(
    value,
  );

const ORDER: (keyof SwingMeasurements)[] = [
  "handsOutside",
  "earlyExtension",
  "spineAtAddress",
  "spineAtImpact",
  "headToTop",
  "headToImpact",
];

/**
 * What a swing's video showed: the signs past a coach's line first, each linked to its
 * cause in the fault finder, then every measurement the camera angle allows, then what
 * video cannot tell.
 */
export function SwingMeasurementList({ measurements }: { measurements: SwingMeasurements }) {
  const { locale } = useLocale();
  const copy = useMessages(measurementCopy);
  const signs = useMessages(signCopy);
  const found = swingSigns(measurements);
  const shown = ORDER.filter((key) => measurements[key] !== null);

  return (
    <div className="space-y-5">
      {found.length > 0 && (
        <ul className="space-y-2">
          {found.map((sign) => (
            <li key={sign.id}>
              <Link
                to={`/golf/faults/${sign.fault}?cause=${sign.cause}`}
                className="tap hover:bg-muted/50 bg-card flex items-start gap-3 rounded-card p-4 text-sm"
              >
                <TriangleAlert className="text-highlight mt-0.5 size-4 shrink-0" />
                <span>{signs[sign.id]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <dl className="divide-y border-y">
        {shown.map((key) => (
          <div key={key} className="py-3">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="font-medium">{copy[key].label}</dt>
              <dd className="font-heading text-xl font-semibold tabular-nums">
                {whole(measurements[key] ?? 0, locale)} {copy[key].unit}
              </dd>
            </div>
            <p className="text-muted-foreground mt-0.5 text-sm">{copy[key].hint}</p>
          </div>
        ))}
      </dl>

      <p className="text-muted-foreground text-xs">{limitsCopy[locale]}</p>
    </div>
  );
}

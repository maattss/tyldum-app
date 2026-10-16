import type { Locale } from "@/lib/i18n/context";
import { assetType } from "@/modules/budget/domain/asset-type";
import {
  isPartlyOwned,
  type PortfolioAsset,
  shareBp,
  sharePercent,
} from "@/modules/budget/domain/portfolio";
import { MONTH_MESSAGE, RATE_MESSAGE } from "@/modules/budget/forms/item";
import { MESSAGES } from "@/modules/budget/forms/month";

/** Copy that several budget pages and components share. */
const en = {
  netWorth: "Net worth",
  income: "Income",
  spending: "Spending",
  saved: "Saved",
  assets: "Assets",
  liabilities: "Liabilities",
  total: "Total",
  save: "Save",
  cancel: "Cancel",
  savedToast: "Saved",
  saveFailed: "Could not save. Try again.",
  estimated: "estimated",
};

const no: typeof en = {
  netWorth: "Formue",
  income: "Inntekt",
  spending: "Utgifter",
  saved: "Spart",
  assets: "Eiendeler",
  liabilities: "Gjeld",
  total: "Sum",
  save: "Lagre",
  cancel: "Avbryt",
  savedToast: "Lagret",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
  estimated: "estimert",
};

export const budgetMessages = { en, no };

/** An asset's type under its name, with the user's share when it is not the whole: "Bolig · 55 %". */
export function assetTypeLine(asset: PortfolioAsset, locale: Locale): string {
  const label = assetType(asset.type).label[locale];

  return isPartlyOwned(asset) ? `${label} · ${sharePercent(shareBp(asset))} %` : label;
}

/** "Oct", for axis ticks. en-US because en-GB abbreviates September to "Sept". */
export function tickMonthFormat(locale: Locale, withYear = false): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-US", {
    month: "short",
    ...(withYear ? { year: "2-digit" } : {}),
    timeZone: "UTC",
  });
}

/**
 * Validation messages in Norwegian, keyed by the English text that produces them.
 *
 * The zod schemas in contract.ts are shared with the server and keep their English
 * messages; the browser translates them only when showing them.
 */
const ERROR_TRANSLATIONS: Record<string, string> = {
  // contract.ts
  "Enter an amount.": "Skriv inn et beløp.",
  "Amounts are whole øre.": "Beløp må være hele øre.",
  "Amounts cannot be negative.": "Beløp kan ikke være negative.",
  "That amount is too large.": "Det beløpet er for stort.",
  "Give it a name.": "Gi den et navn.",
  "Keep the name under 255 characters.": "Navnet må være kortere enn 255 tegn.",
  "Choose a type.": "Velg en type.",
  "Each asset may appear only once.": "Hver eiendel kan bare være med én gang.",
  "Use 0 % or more.": "Bruk 0 % eller mer.",
  "Use at most 50 %.": "Bruk høyst 50 %.",
  "Enter the registration number.": "Skriv inn registreringsnummeret.",
  "Enter a share.": "Skriv inn en andel.",
  "Use whole hundredths of a percent.": "Bruk høyst to desimaler.",
  "The share must be more than 0 %.": "Andelen må være mer enn 0 %.",
  "The share can be at most 100 %.": "Andelen kan være høyst 100 %.",
  "Enter a date.": "Skriv inn en dato.",
  "Choose a kind.": "Velg hva slags post det er.",
  "Choose a category.": "Velg en kategori.",
  "Enter more than 0 kr.": "Skriv inn mer enn 0 kr.",
  "Choose how often.": "Velg hvor ofte.",
  "The end cannot be before the start.": "Slutten kan ikke være før starten.",
  "Say what it was.": "Si hva det var.",
  "Keep the note under 255 characters.": "Notatet må være kortere enn 255 tegn.",
  "Enter the interest rate.": "Skriv inn renten.",
  "Choose annuity or serial.": "Velg annuitet eller serielån.",
  "Enter the pay before tax.": "Skriv inn lønnen før skatt.",
  "Enter the tax rate.": "Skriv inn skatteprosenten.",
  "Use at most two decimals.": "Bruk høyst to desimaler.",
  "Use at most 100 %.": "Bruk høyst 100 %.",
  "Only monthly income comes from a payslip.": "Bare månedlig inntekt kan komme fra en lønnsslipp.",
  "Tax and deductions leave nothing to pay out.":
    "Skatt og trekk lar ingenting bli igjen til utbetaling.",
  // queries.ts
  "No vehicle has that registration number.": "Ingen kjøretøy har det registreringsnummeret.",
  "That is not a Norwegian registration number.": "Det er ikke et norsk registreringsnummer.",
  // forms/item.ts
  [MONTH_MESSAGE]: "Velg en måned.",
  [RATE_MESSAGE]: "Skriv inn en prosent, for eksempel 32 eller 32,5.",
  // forms/month.ts
  [MESSAGES.notANumber]: "Skriv inn et beløp, for eksempel 45 000.",
  [MESSAGES.blankOrNumber]: "Skriv inn et beløp, eller la feltet stå tomt.",
  [MESSAGES.negative]: "Et beløp kan ikke være negativt.",
};

/** A validation message in the given language, or as it came if there is no translation. */
export function localizeError(message: string, locale: Locale): string {
  return locale === "no" ? (ERROR_TRANSLATIONS[message] ?? message) : message;
}

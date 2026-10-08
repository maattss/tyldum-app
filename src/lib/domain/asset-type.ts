export const ASSET_TYPES = [
  "bank_account",
  "property",
  "stock",
  "cash",
  "car",
  "other_asset",
  "mortgage",
  "loan",
  "credit_card",
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

type AssetTypeDefinition = {
  label: string;
  /** Counts against net worth rather than towards it. */
  isLiability: boolean;
  /**
   * Slot 1-8 in the categorical chart palette.
   *
   * Fixed per type rather than derived from position in a filtered list, so a type keeps
   * its colour as other types come and go. Assets and liabilities reuse the same eight
   * slots (Car and Mortgage are both 5), which is safe because nothing charts the two
   * groups together: the allocation bar is assets only.
   */
  seriesSlot: number;
};

/**
 * Every type, each making an explicit choice.
 *
 * `satisfies Record<AssetType, ...>` makes a new type in ASSET_TYPES a compile error
 * until it is listed here, so nothing defaults to "asset" and quietly skews net worth.
 */
const DEFINITIONS = {
  bank_account: { label: "Bank account", isLiability: false, seriesSlot: 1 },
  property: { label: "Property", isLiability: false, seriesSlot: 2 },
  stock: { label: "Stocks & funds", isLiability: false, seriesSlot: 3 },
  cash: { label: "Cash", isLiability: false, seriesSlot: 4 },
  car: { label: "Car", isLiability: false, seriesSlot: 5 },
  other_asset: { label: "Other asset", isLiability: false, seriesSlot: 8 },
  mortgage: { label: "Mortgage", isLiability: true, seriesSlot: 5 },
  loan: { label: "Loan", isLiability: true, seriesSlot: 6 },
  credit_card: { label: "Credit card", isLiability: true, seriesSlot: 7 },
} as const satisfies Record<AssetType, AssetTypeDefinition>;

export function assetType(type: AssetType): AssetTypeDefinition {
  return DEFINITIONS[type];
}

export function isAssetType(value: unknown): value is AssetType {
  return typeof value === "string" && (ASSET_TYPES as readonly string[]).includes(value);
}

/** Every type that counts towards net worth, in display order. */
export const OWNED_TYPES: readonly AssetType[] = ASSET_TYPES.filter(
  (type) => !DEFINITIONS[type].isLiability,
);

/** Every type that counts against net worth, in display order. */
export const OWED_TYPES: readonly AssetType[] = ASSET_TYPES.filter(
  (type) => DEFINITIONS[type].isLiability,
);

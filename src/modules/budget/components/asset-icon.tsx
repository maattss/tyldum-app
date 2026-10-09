import {
  Archive,
  Banknote,
  Building2,
  Car,
  CreditCard,
  FileText,
  House,
  Landmark,
  type LucideIcon,
  TrendingUp,
} from "lucide-react";
import { type AssetType, assetType } from "@/modules/budget/domain/asset-type";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

/**
 * Each type's icon and badge colours. Class names are written out in full, because
 * Tailwind finds classes by scanning source text and never sees a constructed string.
 */
const APPEARANCE = {
  bank_account: {
    icon: Landmark,
    badge: "bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400",
  },
  property: {
    icon: Building2,
    badge: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
  stock: {
    icon: TrendingUp,
    badge: "bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400",
  },
  cash: {
    icon: Banknote,
    badge: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
  },
  car: { icon: Car, badge: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400" },
  other_asset: {
    icon: Archive,
    badge: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  },
  mortgage: { icon: House, badge: "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400" },
  loan: {
    icon: FileText,
    badge: "bg-orange-50 text-orange-600 dark:bg-orange-950 dark:text-orange-400",
  },
  credit_card: {
    icon: CreditCard,
    badge: "bg-pink-50 text-pink-600 dark:bg-pink-950 dark:text-pink-400",
  },
} as const satisfies Record<AssetType, { icon: LucideIcon; badge: string }>;

const SIZES = {
  sm: { box: "size-7", glyph: "size-4" },
  md: { box: "size-9", glyph: "size-5" },
  lg: { box: "size-11", glyph: "size-6" },
} as const;

export function AssetIcon({ type, size = "md" }: { type: AssetType; size?: keyof typeof SIZES }) {
  const { icon: Icon, badge } = APPEARANCE[type];
  const { locale } = useLocale();

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg",
        SIZES[size].box,
        badge,
      )}
      title={assetType(type).label[locale]}
    >
      <Icon className={SIZES[size].glyph} />
    </span>
  );
}

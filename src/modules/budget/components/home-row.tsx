import { Eye, EyeOff } from "lucide-react";
import { HomeFigure, HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { useAmounts } from "../amounts";
import { currentYearMonth } from "../domain/year-month";
import { budgetMessages } from "../messages";
import { useAssets } from "../queries";

const en = { show: "Show amounts", hide: "Hide amounts" };
const no: typeof en = { show: "Vis beløpene", hide: "Skjul beløpene" };
const messages = { en, no };

/** Net worth on the home page, behind the same eye as the budget's own pages. */
export default function BudgetHomeRow() {
  const assets = useAssets();
  const common = useMessages(budgetMessages);
  const t = useMessages(messages);
  const { visible, toggle, kr } = useAmounts();

  return (
    <HomeRow to="/budget" label={common.netWorth}>
      {assets.isPending ? (
        <Skeleton className="h-6 w-24" />
      ) : assets.isError ? null : (
        <button
          type="button"
          onClick={toggle}
          aria-label={visible ? t.hide : t.show}
          aria-pressed={visible}
          className="flex min-h-11 items-center gap-2"
        >
          <HomeFigure>{kr(assets.data.portfolio.netWorth(currentYearMonth()))}</HomeFigure>
          {visible ? (
            <EyeOff className="text-muted-foreground size-4" />
          ) : (
            <Eye className="text-muted-foreground size-4" />
          )}
        </button>
      )}
    </HomeRow>
  );
}

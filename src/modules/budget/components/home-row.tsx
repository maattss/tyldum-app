import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { HomeFigure, HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { formatKr } from "../domain/money";
import { currentYearMonth } from "../domain/year-month";
import { budgetMessages } from "../messages";
import { useAssets } from "../queries";

const en = { show: "Show amount", hide: "Hide amount" };
const no: typeof en = { show: "Vis beløpet", hide: "Skjul beløpet" };
const messages = { en, no };

/**
 * Net worth on the home page, hidden until tapped: the phone is often out where others
 * can see the screen.
 */
export default function BudgetHomeRow() {
  const assets = useAssets();
  const common = useMessages(budgetMessages);
  const t = useMessages(messages);
  const [shown, setShown] = useState(false);

  return (
    <HomeRow to="/budget" label={common.netWorth}>
      {assets.isPending ? (
        <Skeleton className="h-6 w-24" />
      ) : assets.isError ? null : (
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? t.hide : t.show}
          aria-pressed={shown}
          className="flex min-h-11 items-center gap-2"
        >
          <HomeFigure>
            {shown ? formatKr(assets.data.portfolio.netWorth(currentYearMonth())) : "•• ••• kr"}
          </HomeFigure>
          {shown ? (
            <EyeOff className="text-muted-foreground size-4" />
          ) : (
            <Eye className="text-muted-foreground size-4" />
          )}
        </button>
      )}
    </HomeRow>
  );
}

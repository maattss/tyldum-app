import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { useAmounts } from "../amounts";

const en = { show: "Show amounts", hide: "Hide amounts" };
const no: typeof en = { show: "Vis beløpene", hide: "Skjul beløpene" };

/** The eye that shows or hides every amount. */
export function AmountsToggle({ className }: { className?: string }) {
  const { visible, toggle } = useAmounts();
  const t = useMessages({ en, no });

  return (
    <Button
      variant="outline"
      size="icon-lg"
      className={cn("text-muted-foreground size-11", className)}
      onClick={toggle}
      aria-label={visible ? t.hide : t.show}
      aria-pressed={visible}
    >
      {visible ? <EyeOff /> : <Eye />}
    </Button>
  );
}

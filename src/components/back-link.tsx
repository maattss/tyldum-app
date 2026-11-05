import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The way back from a page reached from a list: to `to`, or with `history`, to wherever
 * the visitor came from (a workout opened from the log goes back to the log), falling
 * back to `to` when the page was opened directly.
 */
export function BackLink({
  to,
  label,
  history = false,
  className,
}: {
  to: string;
  label: string;
  history?: boolean;
  className?: string;
}) {
  const navigate = useNavigate();

  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      // A thumb's size on a phone (the small button's 14 px arrow and 13 px text were hard
      // to hit and read); as before from md up.
      className={cn(
        "-ml-3 mb-2 h-11 gap-1.5 text-base [&_svg:not([class*='size-'])]:size-5 md:h-7 md:gap-1 md:text-[0.8rem] md:[&_svg:not([class*='size-'])]:size-3.5",
        className,
      )}
    >
      <Link
        to={to}
        onClick={(event) => {
          // React Router numbers its history entries; 0 is the first page of the visit.
          if (history && (window.history.state?.idx ?? 0) > 0) {
            event.preventDefault();
            void navigate(-1);
          }
        }}
      >
        <ArrowLeft />
        {label}
      </Link>
    </Button>
  );
}

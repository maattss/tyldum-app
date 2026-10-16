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
    <Button asChild variant="ghost" size="sm" className={cn("-ml-3 mb-2", className)}>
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

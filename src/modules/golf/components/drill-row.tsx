import { Clock } from "lucide-react";
import { ListRow } from "@/components/list-row";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { faultById, faultIdsForDrill } from "../content/faults";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, type Difficulty } from "../domain/kinds";
import type { Drill } from "../domain/types";

/**
 * Difficulty as one to three filled dots, with the word beside them or, in a tight row,
 * for screen readers only.
 */
export function DifficultyDots({
  difficulty,
  withLabel = false,
}: {
  difficulty: Difficulty;
  withLabel?: boolean;
}) {
  const { locale } = useLocale();

  return (
    <span
      className="inline-flex items-center gap-0.5"
      title={DIFFICULTY_LABELS[difficulty][locale]}
    >
      {[1, 2, 3].map((dot) => (
        <span
          key={dot}
          className={cn(
            "size-1.5 rounded-full",
            dot <= difficulty ? "bg-foreground" : "bg-muted-foreground/30",
          )}
        />
      ))}
      <span className={withLabel ? "ml-1" : "sr-only"}>
        {DIFFICULTY_LABELS[difficulty][locale]}
      </span>
    </span>
  );
}

/**
 * A drill in a list: name, what it trains, and how hard and long it is; in the library,
 * also the faults it helps with.
 */
export function DrillRow({
  drill,
  showCategory = false,
  showFaults = false,
  className,
}: {
  drill: Drill;
  showCategory?: boolean;
  showFaults?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const faults = showFaults
    ? faultIdsForDrill(drill.id).flatMap((id) => faultById(id)?.name[locale] ?? [])
    : [];

  return (
    <ListRow
      to={`/golf/drills/${drill.id}`}
      className={className}
      title={drill.name[locale]}
      meta={
        <>
          <span className="line-clamp-2">{drill.goal[locale]}</span>
          <span className="mt-1 flex items-center gap-2 text-xs">
            <DifficultyDots difficulty={drill.difficulty} />
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {drill.minutes} min
            </span>
            {showCategory && <span>{CATEGORY_LABELS[drill.category][locale]}</span>}
          </span>
          {faults.length > 0 && (
            <span className="text-highlight mt-0.5 block text-xs">{faults.join(" · ")}</span>
          )}
        </>
      }
    />
  );
}

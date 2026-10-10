import { ChevronRight, Clock } from "lucide-react";
import { Link } from "react-router";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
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
            dot <= difficulty ? "bg-primary" : "bg-muted-foreground/30",
          )}
        />
      ))}
      <span className={withLabel ? "ml-1" : "sr-only"}>
        {DIFFICULTY_LABELS[difficulty][locale]}
      </span>
    </span>
  );
}

/** A drill in a list: name, what it trains, and how hard and long it is. */
export function DrillRow({
  drill,
  showCategory = false,
}: {
  drill: Drill;
  showCategory?: boolean;
}) {
  const { locale } = useLocale();

  return (
    <Link
      to={`/golf/drills/${drill.id}`}
      className="hover:bg-muted/50 flex items-center gap-3 px-4 py-3 transition-colors"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{drill.name[locale]}</span>
        <span className="text-muted-foreground line-clamp-2 block text-sm">
          {drill.goal[locale]}
        </span>
        <span className="text-muted-foreground mt-1 flex items-center gap-2 text-xs">
          <DifficultyDots difficulty={drill.difficulty} />
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {drill.minutes} min
          </span>
          {showCategory && <span>{CATEGORY_LABELS[drill.category][locale]}</span>}
        </span>
      </span>
      <ChevronRight className="text-muted-foreground size-4 shrink-0" />
    </Link>
  );
}

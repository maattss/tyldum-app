import { Link } from "react-router";
import { useLocale } from "@/lib/i18n/context";
import { drillById } from "../content/drills";

/** Drill names as small pills, each big enough to hit: for a list row that names its drills. */
export function DrillLinks({ ids }: { ids: string[] }) {
  const { locale } = useLocale();
  const drills = ids.flatMap((id) => drillById(id) ?? []);

  if (drills.length === 0) {
    return null;
  }

  return (
    <span className="mt-1 flex flex-wrap gap-1.5 text-[13px]">
      {drills.map((drill) => (
        <Link
          key={drill.id}
          to={`/golf/drills/${drill.id}`}
          className="press bg-muted text-highlight hover:bg-muted/70 active:bg-muted/70 inline-flex min-h-9 items-center rounded-full px-3"
        >
          {drill.name[locale]}
        </Link>
      ))}
    </span>
  );
}

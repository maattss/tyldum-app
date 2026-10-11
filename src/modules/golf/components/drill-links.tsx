import { Link } from "react-router";
import { useLocale } from "@/lib/i18n/context";
import { drillById } from "../content/drills";

/** Drill names as quiet links, separated by dots: for a list row that names its drills. */
export function DrillLinks({ ids }: { ids: string[] }) {
  const { locale } = useLocale();
  const drills = ids.flatMap((id) => drillById(id) ?? []);

  if (drills.length === 0) {
    return null;
  }

  return (
    <span className="flex flex-wrap gap-x-1.5 text-[13px]">
      {drills.map((drill, index) => (
        <span key={drill.id}>
          {index > 0 && <span className="text-muted-foreground mr-1.5">·</span>}
          <Link
            to={`/golf/drills/${drill.id}`}
            className="text-highlight underline-offset-4 hover:underline"
          >
            {drill.name[locale]}
          </Link>
        </span>
      ))}
    </span>
  );
}

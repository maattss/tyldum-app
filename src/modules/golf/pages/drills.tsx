import { Search } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { DrillRow } from "../components/drill-row";
import { DRILLS } from "../content/drills";
import { CATEGORY_LABELS, DRILL_CATEGORIES, type DrillCategory } from "../domain/kinds";

const en = {
  title: "Drills",
  subtitle: (count: number) => `${count} drills for the range, the practice green and your head.`,
  search: "Search drills",
  all: "All",
  none: "No drills match.",
};

const no: typeof en = {
  title: "Drills",
  subtitle: (count: number) => `${count} drills for rangen, puttegreenen og hodet.`,
  search: "Søk i drills",
  all: "Alle",
  none: "Ingen drills passer.",
};

const messages = { en, no };

export function DrillsPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DrillCategory | null>(null);
  const needle = query.trim().toLowerCase();
  const matches = DRILLS.filter(
    (drill) =>
      (category === null || drill.category === category) &&
      [drill.name[locale], drill.goal[locale]].join(" ").toLowerCase().includes(needle),
  );

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.subtitle(DRILLS.length)}</p>
      </div>

      <div className="relative mb-3">
        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.search}
          aria-label={t.search}
          className="h-10 pl-8"
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {[null, ...DRILL_CATEGORIES].map((option) => (
          <button
            key={option ?? "all"}
            type="button"
            aria-pressed={category === option}
            onClick={() => setCategory(option)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              category === option
                ? "bg-primary text-primary-foreground border-primary"
                : "hover:bg-muted",
            )}
          >
            {option === null ? t.all : CATEGORY_LABELS[option][locale]}
          </button>
        ))}
      </div>

      {matches.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.none}</p>
      ) : (
        <div className="bg-card divide-y rounded-xl border">
          {matches.map((drill) => (
            <DrillRow key={drill.id} drill={drill} showCategory={category === null} />
          ))}
        </div>
      )}
    </div>
  );
}

import { Search } from "lucide-react";
import { useState } from "react";
import { Chips } from "@/components/chips";
import { Input } from "@/components/ui/input";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { DrillRow } from "../components/drill-row";
import { DRILLS } from "../content/drills";
import { CATEGORY_LABELS, DRILL_CATEGORIES, type DrillCategory } from "../domain/kinds";
import { PageHeader } from "@/components/page-header";

const en = {
  title: "Drills",
  subtitle: (count: number) => `${count} drills for the range, the practice green and your head.`,
  search: "Search drills",
  all: "All",
  category: "Category",
  none: "No drills match.",
};

const no: typeof en = {
  title: "Drills",
  subtitle: (count: number) => `${count} drills for rangen, puttegreenen og hodet.`,
  search: "Søk i drills",
  all: "Alle",
  category: "Kategori",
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
      <PageHeader title={t.title} subtitle={t.subtitle(DRILLS.length)} />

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

      <div className="mb-4">
        <Chips
          label={t.category}
          value={category}
          onChange={setCategory}
          options={[
            { value: null, label: t.all },
            ...DRILL_CATEGORIES.map((option) => ({
              value: option,
              label: CATEGORY_LABELS[option][locale],
            })),
          ]}
        />
      </div>

      {matches.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.none}</p>
      ) : (
        <div className="divide-y">
          {matches.map((drill) => (
            <DrillRow key={drill.id} drill={drill} showCategory={category === null} />
          ))}
        </div>
      )}
    </div>
  );
}

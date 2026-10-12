import { Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Chips } from "@/components/chips";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { DrillRow } from "../components/drill-row";
import { DRILLS, drillById } from "../content/drills";
import { FAULTS, drillsForFault, faultById } from "../content/faults";
import { CATEGORY_LABELS, DRILL_CATEGORIES, type DrillCategory } from "../domain/kinds";
import { PageHeader } from "@/components/page-header";

const en = {
  title: "Drills",
  subtitle: (count: number) => `${count} drills for the range, the practice green and your head.`,
  search: "Search drills",
  all: "All",
  category: "Category",
  fault: "Fault",
  anyFault: "Any fault",
  forFault: (fault: string, count: number) =>
    `${count} drills for ${fault.toLowerCase()}, the most common cause's first.`,
  none: "No drills match.",
};

const no: typeof en = {
  title: "Drills",
  subtitle: (count: number) => `${count} drills for rangen, puttegreenen og hodet.`,
  search: "Søk i drills",
  all: "Alle",
  category: "Kategori",
  fault: "Feil",
  anyFault: "Alle feil",
  forFault: (fault: string, count: number) =>
    `${count} drills for ${fault.toLowerCase()}, de for den vanligste årsaken først.`,
  none: "Ingen drills passer.",
};

const messages = { en, no };

export function DrillsPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DrillCategory | null>(null);
  // In the address, so the fault page can link here with its fault chosen.
  const [params, setParams] = useSearchParams();
  const fault = faultById(params.get("fault") ?? "");
  const needle = query.trim().toLowerCase();
  // With a fault chosen, its drills in the fault finder's order; otherwise the library's.
  const pool = fault ? drillsForFault(fault.id).flatMap((id) => drillById(id) ?? []) : DRILLS;
  const matches = pool.filter(
    (drill) =>
      (category === null || drill.category === category) &&
      [drill.name[locale], drill.goal[locale]].join(" ").toLowerCase().includes(needle),
  );

  function chooseFault(id: string) {
    setParams(id === "any" ? {} : { fault: id }, { replace: true });
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={t.title}
        subtitle={fault ? t.forFault(fault.name[locale], pool.length) : t.subtitle(DRILLS.length)}
      />

      <div className="mb-3 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="pl-9"
          />
        </div>
        <Select value={fault?.id ?? "any"} onValueChange={chooseFault}>
          <SelectTrigger aria-label={t.fault} className="w-36 shrink-0 sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">{t.anyFault}</SelectItem>
            {FAULTS.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.name[locale]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
            <DrillRow
              key={drill.id}
              drill={drill}
              showCategory={category === null}
              showFaults={fault === undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}

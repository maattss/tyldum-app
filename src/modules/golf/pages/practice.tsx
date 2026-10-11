import { useState } from "react";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { DrillLinks } from "../components/drill-links";
import { PRACTICE_TEMPLATES, type PracticeTemplate } from "../content/practice";

const en = {
  title: "Practice",
  subtitle: "Four sessions with a plan. Change club, target or distance nearly every ball.",
  minutes: ({ min, max }: PracticeTemplate["minutes"]) =>
    min === max ? `${min} min` : `${min}–${max} min`,
  extra: (max: number) => `If you have ${max} min`,
  watch: "What to watch",
};

const no: typeof en = {
  title: "Øving",
  subtitle: "Fire økter med en plan. Bytt kølle, mål eller lengde nesten hver ball.",
  minutes: ({ min, max }) => (min === max ? `${min} min` : `${min}–${max} min`),
  extra: (max: number) => `Hvis du har ${max} min`,
  watch: "Hva du ser etter",
};

const messages = { en, no };

export function PracticePage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [id, setId] = useState(PRACTICE_TEMPLATES[0]!.id);
  const template = PRACTICE_TEMPLATES.find((option) => option.id === id)!;

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <h1 className="page-title">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.subtitle}</p>
      </div>

      <div className="mb-5 flex flex-wrap gap-1.5">
        {PRACTICE_TEMPLATES.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === id}
            onClick={() => setId(option.id)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              option.id === id
                ? "bg-muted text-highlight border-transparent font-semibold"
                : "hover:bg-muted",
            )}
          >
            {option.name[locale]}
          </button>
        ))}
      </div>

      <h2 className="font-heading text-2xl font-bold">
        {template.name[locale]}{" "}
        <span className="text-muted-foreground text-base font-normal">
          {t.minutes(template.minutes)}
        </span>
      </h2>
      <p className="text-muted-foreground mb-3 text-sm">{template.intro[locale]}</p>

      <ol className="divide-y">
        {template.blocks.map((block) => (
          <li key={block.name.en} className="flex gap-4 py-3.5">
            <span className="font-heading w-12 shrink-0 text-lg tabular-nums">
              {block.minutes}′
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {block.extra && (
                <span className="text-muted-foreground text-[11px] tracking-wide uppercase">
                  {t.extra(template.minutes.max)}
                </span>
              )}
              <span className="text-base">{block.name[locale]}</span>
              <span className="text-muted-foreground text-[13px]">{block.how[locale]}</span>
              <span className="mt-1">
                <DrillLinks ids={block.drills} />
              </span>
            </span>
          </li>
        ))}
      </ol>

      {template.watch && (
        <section className="mt-6">
          <h2 className="text-muted-foreground mb-1 text-[13px]">{t.watch}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {template.watch[locale].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

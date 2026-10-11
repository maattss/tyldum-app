import { useLocale, useMessages } from "@/lib/i18n/context";
import { CLUBS, GEAR } from "../content/bag";
import { NARROW_GAP, WIDE_GAP, carryGaps } from "../domain/bag";

const en = {
  title: "The bag",
  carry: "Carry",
  wide: (metres: number) => `${metres} m gap`,
  narrow: (metres: number) => `Only ${metres} m apart`,
};

const no: typeof en = {
  title: "Bagen",
  carry: "Carry",
  wide: (metres: number) => `${metres} m hull`,
  narrow: (metres: number) => `Bare ${metres} m mellom`,
};

const messages = { en, no };

/** The clubs with their carry, the gaps worth a look between them, and the rest of the gear. */
export function Bag() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  // Keyed by the shorter club: a gap shows above it.
  const gaps = new Map(carryGaps(CLUBS).map((gap) => [gap.to.id, gap.metres]));

  return (
    <section>
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="font-heading text-2xl font-bold">{t.title}</h2>
        <span className="text-muted-foreground text-[13px]">{t.carry}</span>
      </div>
      <ul className="divide-y">
        {CLUBS.map((club) => {
          const gap = gaps.get(club.id);
          const note =
            gap === undefined
              ? null
              : gap >= WIDE_GAP
                ? t.wide(gap)
                : gap <= NARROW_GAP
                  ? t.narrow(gap)
                  : null;

          return (
            <li key={club.id} className="flex items-baseline gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                {note && <span className="text-highlight block text-[11px]">↑ {note}</span>}
                <span className="block text-base">{club.name[locale]}</span>
                <span className="text-muted-foreground block text-[13px]">{club.model}</span>
              </span>
              <span className="font-heading text-lg tabular-nums">
                {club.carry === null ? "–" : `${club.carry} m`}
              </span>
            </li>
          );
        })}
      </ul>
      <dl className="mt-4 space-y-2 text-sm">
        {GEAR.map((item) => (
          <div key={item.label.en} className="flex gap-3">
            <dt className="text-muted-foreground w-20 shrink-0">{item.label[locale]}</dt>
            <dd>{item.value[locale]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

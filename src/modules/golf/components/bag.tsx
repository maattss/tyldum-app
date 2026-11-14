import { Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { GEAR, defaultClubs } from "../content/bag";
import {
  type Club,
  MAX_CARRY,
  MAX_CLUBS,
  NARROW_GAP,
  type Swing,
  WIDE_GAP,
  WIDE_SHORT_GAP,
  carryGaps,
  hasPartials,
  parseCarry,
  partialsInOrder,
  wedgeShots,
} from "../domain/bag";
import { useGolfBag, useSaveGolfBag } from "../queries";

const en = {
  title: "Clubs",
  count: (count: number) => `${count} of ${MAX_CLUBS}`,
  tooMany: (count: number) => `${count} of ${MAX_CLUBS}: ${count - MAX_CLUBS} too many for a round`,
  carry: "Carry",
  wide: (metres: number) => `${metres} m gap`,
  narrow: (metres: number) => `Only ${metres} m apart`,
  edit: (name: string) => `Edit ${name}`,
  add: "Add club",
  addTitle: "Add a club",
  editTitle: "Edit club",
  dialogBody: "The bag sorts itself by carry.",
  name: "Name",
  model: "Model",
  carryLabel: "Carry (m)",
  carryHint: "Leave empty for the putter.",
  partialsLabel: "Wedge: ½ and ¾ swing (m)",
  halfLabel: "Carry with a half swing (m)",
  threeQuarterLabel: "Carry with a three-quarter swing (m)",
  partialsHint: "Only for wedges; leave empty for other clubs.",
  partialsOrder: "½ shorter than ¾, and both shorter than the full carry.",
  nameRequired: "Give the club a name.",
  carryInvalid: `A whole number of metres, up to ${MAX_CARRY}.`,
  shortTitle: "Short distances",
  shortBody: "Every wedge with a half, three-quarter and full swing.",
  swing: { half: "½ swing", threeQuarter: "¾ swing", full: "full" } as Record<Swing, string>,
  remove: "Remove",
  removed: (name: string) => `${name} removed.`,
  undo: "Undo",
  cancel: "Cancel",
  save: "Save",
  saveFailed: "Could not save the bag. Try again.",
  loadFailed: "Could not load the bag. Try reloading.",
};

const no: typeof en = {
  title: "Køller",
  count: (count: number) => `${count} av ${MAX_CLUBS}`,
  tooMany: (count: number) =>
    `${count} av ${MAX_CLUBS}: ${count - MAX_CLUBS} for mange til en runde`,
  carry: "Carry",
  wide: (metres: number) => `${metres} m hull`,
  narrow: (metres: number) => `Bare ${metres} m mellom`,
  edit: (name: string) => `Endre ${name}`,
  add: "Legg til kølle",
  addTitle: "Legg til en kølle",
  editTitle: "Endre kølle",
  dialogBody: "Bagen sorterer seg selv etter carry.",
  name: "Navn",
  model: "Modell",
  carryLabel: "Carry (m)",
  carryHint: "La stå tom for putteren.",
  partialsLabel: "Wedge: ½ og ¾ sving (m)",
  halfLabel: "Carry med halv sving (m)",
  threeQuarterLabel: "Carry med trekvart sving (m)",
  partialsHint: "Bare for wedger; la stå tomt for andre køller.",
  partialsOrder: "½ kortere enn ¾, og begge kortere enn full carry.",
  nameRequired: "Gi køllen et navn.",
  carryInvalid: `Et helt antall meter, opptil ${MAX_CARRY}.`,
  shortTitle: "Korte avstander",
  shortBody: "Hver wedge med halv, trekvart og full sving.",
  swing: { half: "½ sving", threeQuarter: "¾ sving", full: "full" },
  remove: "Fjern",
  removed: (name: string) => `${name} er fjernet.`,
  undo: "Angre",
  cancel: "Avbryt",
  save: "Lagre",
  saveFailed: "Kunne ikke lagre bagen. Prøv igjen.",
  loadFailed: "Kunne ikke hente bagen. Prøv å laste inn siden på nytt.",
};

const messages = { en, no };

/** Which club the dialog is open for: an existing one, a new one, or none. */
type Editing = { club: Club } | { club: null } | null;

/**
 * The clubs with their carry, the gaps worth a look between them, and the rest of the
 * gear. A club opens a dialog to rename it or change its carry; the whole bag is saved at
 * once, and the server puts it in order.
 */
export function Bag() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const bag = useGolfBag();
  const save = useSaveGolfBag();
  const [editing, setEditing] = useState<Editing>(null);

  if (bag.isPending) {
    return <Skeleton className="h-96" />;
  }

  if (bag.isError) {
    return <p className="text-destructive text-sm">{t.loadFailed}</p>;
  }

  const clubs = bag.data ?? defaultClubs(locale);
  // Keyed by the shorter club: a gap shows above it.
  const gaps = new Map(carryGaps(clubs).map((gap) => [gap.to.id, gap.metres]));
  // The bars are drawn against the longest club, so the bag reads as a gapping chart.
  const longest = Math.max(0, ...clubs.map((club) => club.carry ?? 0));

  function saveClubs(next: Club[], onSuccess?: () => void) {
    save.mutate({ clubs: next }, { onSuccess, onError: () => toast.error(t.saveFailed) });
  }

  function remove(club: Club) {
    const before = clubs;

    saveClubs(
      clubs.filter((other) => other.id !== club.id),
      () => {
        setEditing(null);
        toast(t.removed(club.name), {
          action: { label: t.undo, onClick: () => saveClubs(before) },
        });
      },
    );
  }

  return (
    <section className="animate-in fade-in duration-500">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="section-title">
          {t.title}{" "}
          <span
            className={cn(
              "font-sans text-[13px] font-normal tabular-nums",
              clubs.length > MAX_CLUBS ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {clubs.length > MAX_CLUBS ? t.tooMany(clubs.length) : t.count(clubs.length)}
          </span>
        </h2>
        <span className="text-muted-foreground text-[13px]">{t.carry}</span>
      </div>
      <ul className="divide-y">
        {clubs.map((club) => {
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
            <li key={club.id}>
              <button
                type="button"
                aria-label={t.edit(club.name)}
                onClick={() => setEditing({ club })}
                className="tap hover:text-highlight group flex w-full items-baseline gap-3 py-2.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  {note && <span className="text-highlight block text-[11px]">↑ {note}</span>}
                  <span className="group-hover:text-highlight block text-base transition-colors">
                    {club.name}
                  </span>
                  <span className="text-muted-foreground block text-[13px]">{club.model}</span>
                  {club.carry !== null && longest > 0 && <CarryBar club={club} longest={longest} />}
                </span>
                {/* Faint but there on a phone, which has no hover to reveal it: the row is editable. */}
                <Pencil className="text-muted-foreground size-3.5 self-center opacity-40 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:hover)]:opacity-0" />
                {/* A fixed width, so every bar is drawn against the same length. */}
                <span className="w-24 shrink-0 text-right">
                  {/* No carry for the putter: nothing to show. */}
                  {club.carry !== null && (
                    <span className="font-heading block text-lg tabular-nums">{club.carry} m</span>
                  )}
                  {hasPartials(club) && (
                    <span className="text-muted-foreground block text-[13px] tabular-nums">
                      {partialsLine(club)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => setEditing({ club: null })}
      >
        <Plus />
        {t.add}
      </Button>
      <ShortDistances clubs={clubs} />
      <dl className="mt-6 space-y-2 text-sm">
        {GEAR.map((item) => (
          <div key={item.label.en} className="flex gap-3">
            <dt className="text-muted-foreground w-20 shrink-0">{item.label[locale]}</dt>
            <dd>{item.value[locale]}</dd>
          </div>
        ))}
      </dl>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing && (
            // Keyed by the club, so the form starts from it each time it opens.
            <ClubForm
              key={editing.club?.id ?? "new"}
              club={editing.club}
              pending={save.isPending}
              onCancel={() => setEditing(null)}
              onRemove={editing.club ? () => remove(editing.club!) : undefined}
              onSave={(club) =>
                saveClubs(
                  editing.club
                    ? clubs.map((other) => (other.id === club.id ? club : other))
                    : [...clubs, club],
                  () => setEditing(null),
                )
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ClubForm({
  club,
  pending,
  onSave,
  onCancel,
  onRemove,
}: {
  club: Club | null;
  pending: boolean;
  onSave: (club: Club) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) {
  const t = useMessages(messages);
  const [name, setName] = useState(club?.name ?? "");
  const [model, setModel] = useState(club?.model ?? "");
  const [carry, setCarry] = useState(club?.carry?.toString() ?? "");
  const [half, setHalf] = useState(club?.half?.toString() ?? "");
  const [threeQuarter, setThreeQuarter] = useState(club?.threeQuarter?.toString() ?? "");
  const [errors, setErrors] = useState<{ name?: string; carry?: string; partials?: string }>({});

  function submit(event: FormEvent) {
    event.preventDefault();
    const carries = {
      carry: parseCarry(carry),
      half: parseCarry(half),
      threeQuarter: parseCarry(threeQuarter),
    };
    const found = {
      name: name.trim() === "" ? t.nameRequired : undefined,
      carry: carries.carry === undefined ? t.carryInvalid : undefined,
      partials:
        carries.half === undefined || carries.threeQuarter === undefined
          ? t.carryInvalid
          : carries.carry !== undefined && !partialsInOrder({ ...carries, carry: carries.carry })
            ? t.partialsOrder
            : undefined,
    };

    if (found.name || found.carry || found.partials) {
      setErrors(found);
      return;
    }

    onSave({
      id: club?.id ?? crypto.randomUUID(),
      name: name.trim(),
      model: model.trim(),
      carry: carries.carry!,
      half: carries.half!,
      threeQuarter: carries.threeQuarter!,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{club ? t.editTitle : t.addTitle}</DialogTitle>
        <DialogDescription>{t.dialogBody}</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="club-name">{t.name}</Label>
        <Input
          id="club-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setErrors((current) => ({ ...current, name: undefined }));
          }}
          aria-invalid={errors.name !== undefined}
          maxLength={60}
        />
        {errors.name && <p className="text-destructive text-sm">{errors.name}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="club-model">{t.model}</Label>
        <Input
          id="club-model"
          value={model}
          onChange={(event) => setModel(event.target.value)}
          maxLength={80}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="club-carry">{t.carryLabel}</Label>
        <Input
          id="club-carry"
          inputMode="numeric"
          value={carry}
          onChange={(event) => {
            setCarry(event.target.value);
            setErrors((current) => ({ ...current, carry: undefined }));
          }}
          aria-invalid={errors.carry !== undefined}
          aria-describedby="club-carry-hint"
          className="w-28 tabular-nums"
        />
        <p
          id="club-carry-hint"
          className={errors.carry ? "text-destructive text-xs" : "text-muted-foreground text-xs"}
        >
          {errors.carry ?? t.carryHint}
        </p>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium">{t.partialsLabel}</legend>
        <div className="flex gap-3">
          {(
            [
              ["half", "½", t.halfLabel, half, setHalf],
              ["three-quarter", "¾", t.threeQuarterLabel, threeQuarter, setThreeQuarter],
            ] as const
          ).map(([id, mark, label, value, setValue]) => (
            <div key={id} className="relative w-28">
              <span
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm"
              >
                {mark}
              </span>
              <Input
                id={`club-${id}`}
                inputMode="numeric"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setErrors((current) => ({ ...current, partials: undefined }));
                }}
                aria-label={label}
                aria-invalid={errors.partials !== undefined}
                aria-describedby="club-partials-hint"
                className="pl-8 tabular-nums"
              />
            </div>
          ))}
        </div>
        <p
          id="club-partials-hint"
          className={errors.partials ? "text-destructive text-xs" : "text-muted-foreground text-xs"}
        >
          {errors.partials ?? t.partialsHint}
        </p>
      </fieldset>
      {/* Above the footer rather than in it: on a phone the footer's buttons stack, and
          three made a tall pile with the destructive one in the middle of it. Removing has
          Undo, so a quiet button is enough. */}
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          onClick={onRemove}
          disabled={pending}
          className="text-destructive hover:text-destructive -ml-3"
        >
          <Trash2 />
          {t.remove}
        </Button>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button type="submit" pending={pending}>
          {t.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * A thin bar as long as the club's carry against the longest club's, with a tick at a
 * wedge's half and three-quarter carry. Drawn, not read: the figures are beside it.
 */
function CarryBar({ club, longest }: { club: Club; longest: number }) {
  const share = (metres: number) => `${(metres / longest) * 100}%`;

  return (
    <span aria-hidden className="bg-muted relative mt-2 block h-1 rounded-full">
      <span
        className="bg-highlight/70 absolute inset-y-0 left-0 rounded-full"
        style={{ width: share(club.carry!) }}
      />
      {[club.half, club.threeQuarter].map(
        (metres, index) =>
          metres != null && (
            <span
              key={index}
              className="bg-background absolute inset-y-0 w-0.5"
              style={{ left: share(metres) }}
            />
          ),
      )}
    </span>
  );
}

/** A wedge's partial carries beside its full one: "½ 40 · ¾ 60". */
function partialsLine(club: Club): string {
  return [
    club.half != null && `½ ${club.half}`,
    club.threeQuarter != null && `¾ ${club.threeQuarter}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The wedges' distances in one ladder, longest first, so a gap the full swings hide (say
 * between the 50°'s half swing and the 56°'s three-quarter) shows.
 */
function ShortDistances({ clubs }: { clubs: Club[] }) {
  const t = useMessages(messages);
  const shots = wedgeShots(clubs);

  if (shots.length === 0) {
    return null;
  }

  return (
    <div className="mt-8">
      <h3 className="font-heading text-xl font-bold">{t.shortTitle}</h3>
      <p className="text-muted-foreground mb-1 text-[13px]">{t.shortBody}</p>
      <ul className="divide-y">
        {shots.map((shot, index) => {
          const gap = index === 0 ? 0 : shots[index - 1]!.metres - shot.metres;

          return (
            <li key={`${shot.club.id}-${shot.swing}`} className="flex items-baseline gap-3 py-2">
              <span className="min-w-0 flex-1">
                {gap >= WIDE_SHORT_GAP && (
                  <span className="text-highlight block text-[11px]">↑ {t.wide(gap)}</span>
                )}
                <span className="text-base">{shot.club.name}</span>{" "}
                <span className="text-muted-foreground text-[13px]">{t.swing[shot.swing]}</span>
              </span>
              <span className="font-heading text-lg tabular-nums">{shot.metres} m</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

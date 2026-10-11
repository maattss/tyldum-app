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
import { GEAR, defaultClubs } from "../content/bag";
import { type Club, MAX_CARRY, NARROW_GAP, WIDE_GAP, carryGaps, parseCarry } from "../domain/bag";
import { useGolfBag, useSaveGolfBag } from "../queries";

const en = {
  title: "The bag",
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
  nameRequired: "Give the club a name.",
  carryInvalid: `A whole number of metres, up to ${MAX_CARRY}.`,
  remove: "Remove",
  removed: (name: string) => `${name} removed.`,
  undo: "Undo",
  cancel: "Cancel",
  save: "Save",
  saveFailed: "Could not save the bag. Try again.",
  loadFailed: "Could not load the bag. Try reloading.",
};

const no: typeof en = {
  title: "Bagen",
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
  nameRequired: "Gi køllen et navn.",
  carryInvalid: `Et helt antall meter, opptil ${MAX_CARRY}.`,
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
        <h2 className="font-heading text-2xl font-bold">{t.title}</h2>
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
                className="group flex w-full items-baseline gap-3 py-2.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  {note && <span className="text-highlight block text-[11px]">↑ {note}</span>}
                  <span className="group-hover:text-highlight block text-base transition-colors">
                    {club.name}
                  </span>
                  <span className="text-muted-foreground block text-[13px]">{club.model}</span>
                </span>
                <Pencil className="text-muted-foreground size-3.5 self-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                <span className="font-heading text-lg tabular-nums">
                  {club.carry === null ? "–" : `${club.carry} m`}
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
  const [errors, setErrors] = useState<{ name?: string; carry?: string }>({});

  function submit(event: FormEvent) {
    event.preventDefault();
    const metres = parseCarry(carry);
    const found = {
      name: name.trim() === "" ? t.nameRequired : undefined,
      carry: metres === undefined ? t.carryInvalid : undefined,
    };

    if (found.name || found.carry) {
      setErrors(found);
      return;
    }

    onSave({
      id: club?.id ?? crypto.randomUUID(),
      name: name.trim(),
      model: model.trim(),
      carry: metres!,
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
          className="h-10"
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
          className="h-10"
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
          className="h-10 w-28 tabular-nums"
        />
        <p
          id="club-carry-hint"
          className={errors.carry ? "text-destructive text-xs" : "text-muted-foreground text-xs"}
        >
          {errors.carry ?? t.carryHint}
        </p>
      </div>
      <DialogFooter>
        {onRemove && (
          <Button
            type="button"
            variant="destructive"
            onClick={onRemove}
            disabled={pending}
            className="sm:mr-auto"
          >
            <Trash2 />
            {t.remove}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {t.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

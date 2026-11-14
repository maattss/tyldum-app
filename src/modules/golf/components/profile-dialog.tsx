import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Chips } from "@/components/chips";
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
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { FAULTS } from "../content/faults";
import { formatHandicap, parseHandicap } from "../domain/handicap";
import type { FaultId } from "../domain/kinds";
import { useSaveGolfProfile } from "../queries";

const en = {
  title: "Handicap and main fault",
  body: "Your main fault shows first here, and the swing coach sees both.",
  handicap: "Handicap index",
  handicapHint: "One decimal, e.g. 18.4. A plus handicap with a plus sign: +1.2.",
  handicapInvalid: "Write it as a number between +10 and 54, with at most one decimal.",
  mainFault: "Main fault",
  none: "None yet",
  cancel: "Cancel",
  save: "Save",
  saved: "Saved.",
  saveFailed: "Could not save. Try again.",
};

const no: typeof en = {
  title: "Handicap og hovedfeil",
  body: "Hovedfeilen din vises først her, og svingcoachen ser begge.",
  handicap: "Handicap",
  handicapHint: "Én desimal, f.eks. 18,4. Et plusshandicap med plusstegn: +1,2.",
  handicapInvalid: "Skriv det som et tall mellom +10 og 54, med høyst én desimal.",
  mainFault: "Hovedfeil",
  none: "Ingen ennå",
  cancel: "Avbryt",
  save: "Lagre",
  saved: "Lagret.",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
};

const messages = { en, no };

/** The golf profile, handicap and main fault, edited in a dialog. */
export function ProfileDialog({
  open,
  onOpenChange,
  handicap,
  mainFault,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  handicap: number | null;
  mainFault: FaultId | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Mounted while open only, so the form starts from the saved profile each time. */}
        {open && (
          <ProfileForm
            handicap={handicap}
            mainFault={mainFault}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProfileForm({
  handicap,
  mainFault,
  onDone,
}: {
  handicap: number | null;
  mainFault: FaultId | null;
  onDone: () => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const [handicapText, setHandicapText] = useState(
    handicap === null ? "" : formatHandicap(handicap, locale),
  );
  const [fault, setFault] = useState<FaultId | null>(mainFault);
  const [error, setError] = useState<string | null>(null);
  const save = useSaveGolfProfile();

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseHandicap(handicapText);

    if (parsed === undefined) {
      setError(t.handicapInvalid);
      return;
    }

    save.mutate(
      { handicap: parsed, mainFault: fault },
      {
        onSuccess: () => {
          toast.success(t.saved);
          onDone();
        },
        onError: () => toast.error(t.saveFailed),
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <DialogHeader>
        <DialogTitle>{t.title}</DialogTitle>
        <DialogDescription>{t.body}</DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Label htmlFor="handicap">{t.handicap}</Label>
        <Input
          id="handicap"
          inputMode="decimal"
          value={handicapText}
          onChange={(event) => {
            setHandicapText(event.target.value);
            setError(null);
          }}
          aria-invalid={error !== null}
          aria-describedby="handicap-hint"
          className="w-32 tabular-nums"
        />
        <p
          id="handicap-hint"
          className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}
        >
          {error ?? t.handicapHint}
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t.mainFault}</legend>
        <Chips
          label={t.mainFault}
          value={fault}
          onChange={setFault}
          options={[
            { value: null, label: t.none },
            ...FAULTS.map((option) => ({ value: option.id, label: option.name[locale] })),
          ]}
        />
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t.cancel}
        </Button>
        <Button type="submit" pending={save.isPending}>
          {t.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

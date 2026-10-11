import { Check } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { Bag } from "../components/bag";
import { FAULTS } from "../content/faults";
import type { FaultId } from "../domain/kinds";
import { useGolfProfile, useSaveGolfProfile } from "../queries";
import { formatHandicap, parseHandicap } from "../domain/handicap";

const en = {
  title: "Golf profile",
  subtitle: "Your handicap, your main fault and what is in the bag.",
  handicap: "Handicap index",
  handicapHint: "One decimal, e.g. 18.4. A plus handicap with a plus sign: +1.2.",
  handicapInvalid: "Write it as a number between +10 and 54, with at most one decimal.",
  mainFault: "Main fault",
  none: "None yet",
  save: "Save",
  saved: "Profile saved.",
  saveFailed: "Could not save. Try again.",
  loadFailed: "Could not load your profile. Try reloading.",
};

const no: typeof en = {
  title: "Golfprofil",
  subtitle: "Handicap, hovedfeil og hva som er i bagen.",
  handicap: "Handicap",
  handicapHint: "Én desimal, f.eks. 18,4. Et plusshandicap med plusstegn: +1,2.",
  handicapInvalid: "Skriv det som et tall mellom +10 og 54, med høyst én desimal.",
  mainFault: "Hovedfeil",
  none: "Ingen ennå",
  save: "Lagre",
  saved: "Profilen er lagret.",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
  loadFailed: "Kunne ikke hente profilen din. Prøv å laste inn siden på nytt.",
};

const messages = { en, no };

export function ProfilePage() {
  const profile = useGolfProfile();
  const t = useMessages(messages);

  return (
    <div className="max-w-xl">
      <div className="mb-5">
        <h1 className="page-title">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.subtitle}</p>
      </div>
      {profile.isPending ? (
        <Skeleton className="h-64" />
      ) : profile.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : (
        <ProfileForm handicap={profile.data.handicap} mainFault={profile.data.mainFault} />
      )}
      <div className="mt-8">
        <Bag />
      </div>
    </div>
  );
}

function ProfileForm({
  handicap,
  mainFault,
}: {
  handicap: number | null;
  mainFault: FaultId | null;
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
      { onSuccess: () => toast.success(t.saved), onError: () => toast.error(t.saveFailed) },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="bg-card space-y-6 rounded-[20px] p-5">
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
          className="h-10 w-32 tabular-nums"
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
        <div className="flex flex-wrap gap-1.5">
          {[null, ...FAULTS.map((f) => f.id)].map((option) => (
            <button
              key={option ?? "none"}
              type="button"
              aria-pressed={fault === option}
              onClick={() => setFault(option)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm",
                fault === option
                  ? "bg-muted text-highlight border-transparent font-semibold"
                  : "hover:bg-muted",
              )}
            >
              {option === null ? t.none : FAULTS.find((f) => f.id === option)!.name[locale]}
            </button>
          ))}
        </div>
      </fieldset>

      <Button type="submit" disabled={save.isPending}>
        <Check />
        {t.save}
      </Button>
    </form>
  );
}

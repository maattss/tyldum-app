import { LoaderCircle, Sparkles } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { ScalePicker } from "../components/scale-picker";
import { useActiveProgram, useCreateProgram } from "../queries";

const en = {
  title: "Make a program",
  intro:
    "Say in your own words what you want to train for. The coach makes a block of training from it, which you can adjust with the coach afterwards.",
  description: "What do you want?",
  placeholder:
    "E.g. Get stronger in squat and bench. An hour per session, full gym. I have trained steadily for two years. Sore left knee, so no jumping.",
  hints:
    "Worth mentioning: goal, experience, time per session, equipment, injuries, exercises you dislike.",
  days: "Days a week",
  make: "Make the program",
  replaces: "Your current program is archived, and you can make it active again.",
  creating: "Making your program… this takes up to a minute.",
  created: "Your program is ready.",
  createFailed: "Could not make the program. Try again in a moment.",
  describeFirst: "Say what you want to train for first.",
};

const no: typeof en = {
  title: "Lag et program",
  intro:
    "Si med dine egne ord hva du vil trene mot. Coachen lager en treningsblokk av det, som du kan justere med coachen etterpå.",
  description: "Hva vil du?",
  placeholder:
    "F.eks. Bli sterkere i knebøy og benk. En time per økt, fullt gym. Har trent jevnt i to år. Vondt venstre kne, så ingen hopp.",
  hints: "Verdt å nevne: mål, erfaring, tid per økt, utstyr, skader, øvelser du ikke liker.",
  days: "Dager i uka",
  make: "Lag programmet",
  replaces: "Programmet du har nå blir arkivert, og du kan gjøre det aktivt igjen.",
  creating: "Lager programmet ditt… dette tar opptil et minutt.",
  created: "Programmet ditt er klart.",
  createFailed: "Kunne ikke lage programmet. Prøv igjen om litt.",
  describeFirst: "Si først hva du vil trene mot.",
};

const messages = { en, no };

/**
 * A new program from one description: what to train for and how many days a week. One
 * model call; adjusting it afterwards is the coach's job.
 */
export function StartPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const navigate = useNavigate();
  const active = useActiveProgram();
  const [description, setDescription] = useState("");
  const [days, setDays] = useState(3);
  const create = useCreateProgram();

  function submit(event: FormEvent) {
    event.preventDefault();

    if (description.trim() === "") {
      toast.error(t.describeFirst);
      return;
    }

    create.mutate(
      { description: description.trim(), daysPerWeek: days, locale },
      {
        onSuccess: () => {
          toast.success(t.created);
          void navigate("/training");
        },
        onError: () => toast.error(t.createFailed),
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.intro}</p>
      </div>

      <label className="block">
        <span className="mb-2 block text-sm font-medium">{t.description}</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={t.placeholder}
          rows={6}
          maxLength={4000}
          disabled={create.isPending}
          className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 w-full rounded-lg border bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-3 md:text-sm"
        />
        <span className="text-muted-foreground mt-1 block text-xs">{t.hints}</span>
      </label>

      <ScalePicker
        label={t.days}
        value={days}
        onChange={(value) => setDays(value ?? days)}
        max={7}
        allowClear={false}
      />

      {create.isPending ? (
        <p className="text-muted-foreground flex items-center gap-2 text-sm" aria-live="polite">
          <LoaderCircle className="size-4 animate-spin" />
          {t.creating}
        </p>
      ) : (
        <div className="space-y-2">
          <Button type="submit" size="lg">
            <Sparkles />
            {t.make}
          </Button>
          {active.data && <p className="text-muted-foreground text-xs">{t.replaces}</p>}
        </div>
      )}
    </form>
  );
}

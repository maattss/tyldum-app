import { CalendarDays, Check, LoaderCircle, Sparkles } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { ChatComposer, ChatLog, type ChatTurn } from "../components/chat";
import { trainingMessages } from "../messages";
import { type ProgramPreview, useCreateProgram, useOnboardingReply } from "../queries";

const en = {
  title: "Make a program",
  intro:
    "What do you want to train for? Say it in your own words: your goal, how many days a week, how long a session can be, what equipment you have, and anything to avoid.",
  placeholder: "E.g. Get stronger, three days a week, an hour each, full gym, sore left knee",
  send: "Send",
  thinking: "The coach is thinking…",
  proposeNow: "Suggest a program now",
  daysPerWeek: (days: number) => (days === 1 ? "1 day a week" : `${days} days a week`),
  accept: "Make this program",
  notQuite: "Not quite",
  notQuiteHint: "Say what to change, and the coach suggests another.",
  creating: "Making your program… this takes up to a minute.",
  created: "Your program is ready.",
  createFailed: "Could not make the program. Try again.",
};

const no: typeof en = {
  title: "Lag et program",
  intro:
    "Hva vil du trene mot? Si det med dine egne ord: målet ditt, hvor mange dager i uka, hvor lang en økt kan være, hvilket utstyr du har, og hva du bør unngå.",
  placeholder: "F.eks. Bli sterkere, tre dager i uka, en time hver, fullt gym, vondt venstre kne",
  send: "Send",
  thinking: "Coachen tenker…",
  proposeNow: "Foreslå et program nå",
  daysPerWeek: (days: number) => (days === 1 ? "1 dag i uka" : `${days} dager i uka`),
  accept: "Lag dette programmet",
  notQuite: "Ikke helt",
  notQuiteHint: "Si hva som skal endres, så foreslår coachen et nytt.",
  creating: "Lager programmet ditt… dette tar opptil et minutt.",
  created: "Programmet ditt er klart.",
  createFailed: "Kunne ikke lage programmet. Prøv igjen.",
};

const messages = { en, no };

/**
 * The conversation before a program: the coach asks what it needs, then offers a preview,
 * and accepting it makes the program from everything the user said.
 */
export function StartPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const navigate = useNavigate();
  const [turns, setTurns] = useState<ChatTurn[]>([{ role: "assistant", content: t.intro }]);
  const [preview, setPreview] = useState<ProgramPreview | null>(null);
  const reply = useOnboardingReply();
  const create = useCreateProgram();

  function send(message: string, forcePreview = false) {
    const history = turns.slice(1);

    setTurns([...turns, { role: "user", content: message }]);
    setPreview(null);
    reply.mutate(
      { message, history, forcePreview, locale },
      {
        onSuccess: (answer) => {
          setTurns((current) => [...current, { role: "assistant", content: answer.response }]);
          setPreview(answer.programPreview ?? null);
        },
        onError: () => {
          toast.error(common.aiFailed);
          setTurns((current) => current.slice(0, -1));
        },
      },
    );
  }

  function accept() {
    if (preview === null) {
      return;
    }

    const description = turns
      .filter((turn) => turn.role === "user")
      .map((turn) => turn.content)
      .join("\n");

    create.mutate(
      { description, daysPerWeek: preview.daysPerWeek, locale },
      {
        onSuccess: () => {
          toast.success(t.created);
          void navigate("/training");
        },
        onError: () => toast.error(t.createFailed),
      },
    );
  }

  const userHasSpoken = turns.some((turn) => turn.role === "user");

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>

      <ChatLog turns={turns} thinking={reply.isPending} thinkingLabel={t.thinking}>
        {preview && (
          <PreviewCard
            preview={preview}
            creating={create.isPending}
            onAccept={accept}
            onReject={() => {
              setPreview(null);
              toast(t.notQuiteHint);
            }}
          />
        )}
      </ChatLog>

      {create.isPending ? (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <LoaderCircle className="size-4 animate-spin" />
          {t.creating}
        </p>
      ) : (
        <>
          <ChatComposer
            placeholder={t.placeholder}
            sendLabel={t.send}
            disabled={reply.isPending}
            onSend={(message) => send(message)}
          />
          {userHasSpoken && !preview && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              disabled={reply.isPending}
              onClick={() =>
                send(locale === "no" ? "Foreslå et program nå." : "Suggest a program now.", true)
              }
            >
              <Sparkles />
              {t.proposeNow}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function PreviewCard({
  preview,
  creating,
  onAccept,
  onReject,
}: {
  preview: ProgramPreview;
  creating: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  const t = useMessages(messages);

  return (
    <section className="bg-card space-y-3 rounded-xl border p-4">
      <div>
        <h2 className="font-semibold">{preview.name}</h2>
        <p className="text-muted-foreground text-sm">{preview.description}</p>
      </div>
      <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="size-4" />
          {t.daysPerWeek(preview.daysPerWeek)}
        </span>
        <span>{preview.duration}</span>
        <span>{preview.focus}</span>
      </p>
      {preview.sampleWorkouts.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {preview.sampleWorkouts.map((workout) => (
            <li key={workout} className="bg-muted rounded-full px-2.5 py-0.5 text-xs">
              {workout}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={onAccept} disabled={creating}>
          <Check />
          {t.accept}
        </Button>
        <Button variant="outline" onClick={onReject} disabled={creating}>
          {t.notQuite}
        </Button>
      </div>
    </section>
  );
}

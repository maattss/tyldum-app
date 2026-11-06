import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCopy, KeyRound, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { api, okJson } from "@/lib/api/client";
import { authClient, signOut, useSession } from "@/lib/auth-client";
import { copyCrashLog } from "@/lib/crash-log";
import {
  intlLocale,
  LANGUAGE_NAMES,
  type Locale,
  LOCALES,
  useLocale,
  useMessages,
} from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { setModuleHidden, useHiddenModules } from "@/lib/hidden-modules";
import { modules } from "@/modules";
import { cn } from "@/lib/utils";
import { type Theme, useTheme } from "@/lib/theme/context";

const passkeysKey = ["passkeys"] as const;

/** Must match minPasswordLength in server/auth.ts. */
const MIN_PASSWORD_LENGTH = 12;

const THEMES: readonly Theme[] = ["light", "dark", "system"];

const en = {
  preferences: "Preferences",
  preferencesHint: "How tyldum.app looks on this device.",
  modulesTitle: "Modules",
  modulesHint:
    "What shows in the menu and on home on this device. A hidden module keeps its data and its pages.",
  shown: "Shown",
  hidden: "Hidden",
  toggleModule: (name: string, shown: boolean) => (shown ? `Hide ${name}` : `Show ${name}`),
  passkeys: "Passkeys",
  passkeysHint: "Sign in with Face ID, Touch ID or a security key instead of your password.",
  addPasskey: "Add a passkey",
  passkeyAdded: "Passkey added",
  passkeyNotAdded: "The passkey was not added.",
  passkeyRemoved: "Passkey removed",
  removeFailed: "Could not remove it. Try again.",
  loadFailed: "Could not load your passkeys.",
  noPasskeys: "No passkeys yet.",
  passkey: "Passkey",
  added: (date: string) => `Added ${date}`,
  removeNamed: (name: string) => `Remove ${name}`,
  removeTitle: "Remove this passkey?",
  removeBody: "That device can no longer sign in without your password.",
  cancel: "Cancel",
  remove: "Remove",
  password: "Password",
  currentPassword: "Current password",
  newPassword: "New password",
  repeatPassword: "Repeat new password",
  tooShort: (min: number) => `Use at least ${min} characters.`,
  mismatch: "The new passwords do not match.",
  wrongCurrent: "Your current password is not right.",
  passwordChanged: "Password changed. Other devices have been signed out.",
  changePassword: "Change password",
  ai: "AI credits",
  aiHint: "What the coach draws on, in AI Gateway. Top up in Vercel when it runs low.",
  aiLeft: "left",
  aiUsed: (amount: string) => `${amount} used so far`,
  aiFailed: "Could not fetch the balance right now.",
  otherDevices: "Other devices",
  otherDevicesHint: "Sign out every other browser and device that is signed in as you.",
  signOutOthers: "Sign out other devices",
  signedOutOthers: "Signed out everywhere else",
  signOutOthersFailed: "Could not sign out other devices. Try again.",
  diagnostics: "Diagnostics",
  diagnosticsHint:
    "What the app did last on this device, and any error it stopped on. Copy it to paste to Claude after something went wrong.",
  copyDiagnostics: "Copy diagnostics",
  copied: "Copied. Paste it to Claude, and the log starts afresh.",
  copyFailed: "Could not copy. Try again.",
};

const no: typeof en = {
  preferences: "Innstillinger",
  preferencesHint: "Hvordan tyldum.app ser ut på denne enheten.",
  modulesTitle: "Moduler",
  modulesHint:
    "Hva som vises i menyen og på hjem på denne enheten. En skjult modul beholder dataene og sidene sine.",
  shown: "Vises",
  hidden: "Skjult",
  toggleModule: (name: string, shown: boolean) => (shown ? `Skjul ${name}` : `Vis ${name}`),
  passkeys: "Passnøkler",
  passkeysHint: "Logg inn med Face ID, Touch ID eller en sikkerhetsnøkkel i stedet for passord.",
  addPasskey: "Legg til passnøkkel",
  passkeyAdded: "Passnøkkel lagt til",
  passkeyNotAdded: "Passnøkkelen ble ikke lagt til.",
  passkeyRemoved: "Passnøkkel fjernet",
  removeFailed: "Kunne ikke fjerne den. Prøv igjen.",
  loadFailed: "Kunne ikke hente passnøklene dine.",
  noPasskeys: "Ingen passnøkler ennå.",
  passkey: "Passnøkkel",
  added: (date: string) => `Lagt til ${date}`,
  removeNamed: (name: string) => `Fjern ${name}`,
  removeTitle: "Fjerne denne passnøkkelen?",
  removeBody: "Den enheten kan ikke lenger logge inn uten passordet ditt.",
  cancel: "Avbryt",
  remove: "Fjern",
  password: "Passord",
  currentPassword: "Nåværende passord",
  newPassword: "Nytt passord",
  repeatPassword: "Gjenta nytt passord",
  tooShort: (min: number) => `Bruk minst ${min} tegn.`,
  mismatch: "De nye passordene er ikke like.",
  wrongCurrent: "Det nåværende passordet er feil.",
  passwordChanged: "Passordet er endret. Andre enheter er logget ut.",
  changePassword: "Endre passord",
  ai: "AI-kreditt",
  aiHint: "Det coachen bruker, i AI Gateway. Fyll på i Vercel når det blir lite.",
  aiLeft: "igjen",
  aiUsed: (amount: string) => `${amount} brukt så langt`,
  aiFailed: "Kunne ikke hente saldoen akkurat nå.",
  otherDevices: "Andre enheter",
  otherDevicesHint: "Logg ut alle andre nettlesere og enheter som er logget inn som deg.",
  signOutOthers: "Logg ut andre enheter",
  signedOutOthers: "Logget ut alle andre steder",
  signOutOthersFailed: "Kunne ikke logge ut andre enheter. Prøv igjen.",
  diagnostics: "Diagnose",
  diagnosticsHint:
    "Det appen gjorde sist på denne enheten, og en eventuell feil den stoppet på. Kopier den og lim den inn til Claude når noe har gått galt.",
  copyDiagnostics: "Kopier diagnose",
  copied: "Kopiert. Lim den inn til Claude, og loggen starter på nytt.",
  copyFailed: "Kunne ikke kopiere. Prøv igjen.",
};

const messages = { en, no };

export function AccountPage() {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const shell = useMessages(shellMessages);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={shell.account} />

      <section className="-mt-4 flex items-center gap-4">
        <Avatar className="size-16" />
        <div className="min-w-0">
          <h2 className="truncate font-medium">{session?.user.name}</h2>
          <p className="text-muted-foreground truncate text-sm">{session?.user.email}</p>
        </div>
      </section>

      <Preferences />
      <Modules />

      <Passkeys />
      <ChangePassword />
      <OtherSessions />
      <AiCredits />
      <Diagnostics />

      {/* The sidebar has this on a wide screen; on a phone this is the only way out. */}
      <Button
        variant="ghost"
        className="text-muted-foreground h-12 w-full"
        onClick={async () => {
          await signOut();
          void navigate("/sign-in", { replace: true });
        }}
      >
        {shell.signOut}
      </Button>
    </div>
  );
}

/** Language and theme. Phones have no sidebar, so this is where they get changed. */
function Preferences() {
  const { locale, setLocale } = useLocale();
  const { theme, setTheme } = useTheme();
  const t = useMessages(messages);
  const shell = useMessages(shellMessages);

  return (
    <section className="border-t pt-6">
      <h2 className="section-title">{t.preferences}</h2>
      <p className="text-muted-foreground text-sm">{t.preferencesHint}</p>
      <div className="mt-4 grid max-w-sm gap-4">
        <div className="space-y-2">
          <Label htmlFor="language">{shell.language}</Label>
          <Select value={locale} onValueChange={(value) => setLocale(value as Locale)}>
            <SelectTrigger id="language" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LOCALES.map((value) => (
                <SelectItem key={value} value={value}>
                  {LANGUAGE_NAMES[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="theme">{shell.theme}</Label>
          <Select value={theme} onValueChange={(value) => setTheme(value as Theme)}>
            <SelectTrigger id="theme" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {THEMES.map((value) => (
                <SelectItem key={value} value={value}>
                  {shell.themes[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </section>
  );
}

/** Which modules show in the menu and on home; golf starts hidden. */
function Modules() {
  const hidden = useHiddenModules();
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <section className="border-t pt-6">
      <h2 className="section-title">{t.modulesTitle}</h2>
      <p className="text-muted-foreground text-sm">{t.modulesHint}</p>
      <ul className="mt-3 max-w-sm divide-y">
        {modules.map((module) => {
          const Icon = module.icon;
          const shown = !hidden.includes(module.id);

          return (
            <li key={module.id}>
              <button
                type="button"
                role="switch"
                aria-checked={shown}
                aria-label={t.toggleModule(module.name[locale], shown)}
                onClick={() => setModuleHidden(module.id, shown)}
                className="tap flex min-h-12 w-full items-center gap-3 text-left"
              >
                <Icon
                  className={cn("size-5", shown ? "text-highlight" : "text-muted-foreground")}
                />
                <span className={cn("flex-1", !shown && "text-muted-foreground")}>
                  {module.name[locale]}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "relative h-6 w-10 rounded-full transition-colors",
                    shown ? "bg-highlight" : "bg-input",
                  )}
                >
                  <span
                    className={cn(
                      "bg-background absolute top-0.5 left-0.5 size-5 rounded-full shadow transition-transform",
                      shown && "translate-x-4",
                    )}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Passkeys() {
  const client = useQueryClient();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const passkeys = useQuery({
    queryKey: passkeysKey,
    queryFn: async () => {
      const { data, error } = await authClient.passkey.listUserPasskeys();

      if (error) {
        throw new Error(error.message);
      }

      return data;
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      // The browser asks which device to use and confirms with Face ID, Touch ID or a PIN.
      const result = await authClient.passkey.addPasskey({ name: deviceName() });

      if (result?.error) {
        throw new Error(result.error.message);
      }
    },
    onSuccess: () => {
      toast.success(t.passkeyAdded);
      void client.invalidateQueries({ queryKey: passkeysKey });
    },
    onError: () => toast.error(t.passkeyNotAdded),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await authClient.passkey.deletePasskey({ id });

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: () => {
      toast.success(t.passkeyRemoved);
      void client.invalidateQueries({ queryKey: passkeysKey });
    },
    onError: () => toast.error(t.removeFailed),
  });

  return (
    <section className="border-t pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{t.passkeys}</h2>
          <p className="text-muted-foreground text-sm">{t.passkeysHint}</p>
        </div>
        <Button size="sm" onClick={() => add.mutate()} pending={add.isPending}>
          <KeyRound />
          {t.addPasskey}
        </Button>
      </div>

      <div className="mt-4">
        {passkeys.isPending ? (
          <Skeleton className="h-10" />
        ) : passkeys.isError ? (
          <p className="text-destructive text-sm">{t.loadFailed}</p>
        ) : passkeys.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.noPasskeys}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {passkeys.data.map((key) => (
              <li key={key.id} className="flex items-center gap-3 px-3 py-2">
                <KeyRound className="text-muted-foreground size-4" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{key.name ?? t.passkey}</div>
                  <div className="text-muted-foreground text-xs">
                    {t.added(new Date(key.createdAt).toLocaleDateString(intlLocale(locale)))}
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.removeNamed(key.name ?? t.passkey.toLowerCase())}
                    >
                      <Trash2 />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t.removeTitle}</AlertDialogTitle>
                      <AlertDialogDescription>{t.removeBody}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => remove.mutate(key.id)}
                      >
                        {t.remove}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useMessages(messages);

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(t.tooShort(MIN_PASSWORD_LENGTH));
      return;
    }

    if (next !== repeat) {
      setError(t.mismatch);
      return;
    }

    setBusy(true);
    setError(null);
    const { error } = await authClient.changePassword({
      currentPassword: current,
      newPassword: next,
      // Anyone signed in elsewhere with the old password is signed out.
      revokeOtherSessions: true,
    });
    setBusy(false);

    if (error) {
      setError(t.wrongCurrent);
      return;
    }

    setCurrent("");
    setNext("");
    setRepeat("");
    toast.success(t.passwordChanged);
  }

  return (
    <section className="border-t pt-6">
      <h2 className="section-title">{t.password}</h2>
      <form onSubmit={submit} className="mt-4 max-w-sm space-y-4">
        {/* Lets password managers file the change under the right account. */}
        <input type="hidden" autoComplete="username" />
        {(
          [
            ["current-password", t.currentPassword, current, setCurrent, "current-password"],
            ["new-password", t.newPassword, next, setNext, "new-password"],
            ["repeat-password", t.repeatPassword, repeat, setRepeat, "new-password"],
          ] as const
        ).map(([id, label, value, setValue, autoComplete]) => (
          <div key={id} className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
              id={id}
              type="password"
              autoComplete={autoComplete}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              required
            />
          </div>
        ))}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {t.changePassword}
        </Button>
      </form>
    </section>
  );
}

function OtherSessions() {
  const t = useMessages(messages);
  const signOutOthers = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.revokeOtherSessions();

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: () => toast.success(t.signedOutOthers),
    onError: () => toast.error(t.signOutOthersFailed),
  });

  return (
    <section className="border-t pt-6">
      <h2 className="section-title">{t.otherDevices}</h2>
      <p className="text-muted-foreground text-sm">{t.otherDevicesHint}</p>
      <Button
        variant="outline"
        className="mt-4"
        onClick={() => signOutOthers.mutate()}
        pending={signOutOthers.isPending}
      >
        {t.signOutOthers}
      </Button>
    </section>
  );
}

/** The AI Gateway balance, so it is clear when to top up before the coach stops. */
function AiCredits() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const credits = useQuery({
    queryKey: ["ai", "credits"],
    queryFn: async () => (await okJson(api.api.ai.credits.$get())).credits,
  });
  const dollars = (amount: number) =>
    new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "USD" }).format(
      amount,
    );

  return (
    <section className="border-t pt-6">
      <h2 className="section-title">{t.ai}</h2>
      <p className="text-muted-foreground text-sm">{t.aiHint}</p>
      <div className="mt-4">
        {credits.isPending ? (
          <Skeleton className="h-12 w-40" />
        ) : credits.isError ? (
          <p className="text-muted-foreground text-sm">{t.aiFailed}</p>
        ) : (
          <>
            <p className="font-heading text-3xl font-bold tabular-nums">
              {dollars(credits.data.balance)}{" "}
              <span className="text-muted-foreground font-sans text-base font-normal">
                {t.aiLeft}
              </span>
            </p>
            <p className="text-muted-foreground text-sm">{t.aiUsed(dollars(credits.data.used))}</p>
          </>
        )}
      </div>
    </section>
  );
}

/** The crash log (crash-log.ts), to copy after the app went wrong. */
function Diagnostics() {
  const t = useMessages(messages);

  return (
    <section className="border-t pt-6">
      <h2 className="section-title">{t.diagnostics}</h2>
      <p className="text-muted-foreground text-sm">{t.diagnosticsHint}</p>
      <Button
        variant="outline"
        className="mt-4"
        onClick={() =>
          void copyCrashLog().then((ok) =>
            ok ? toast.success(t.copied) : toast.error(t.copyFailed),
          )
        }
      >
        <ClipboardCopy />
        {t.copyDiagnostics}
      </Button>
    </section>
  );
}

/** A label for a new passkey, so the list says which device each one is. */
function deviceName(): string {
  const agent = navigator.userAgent;

  if (/iPhone/.test(agent)) return "iPhone";
  if (/iPad/.test(agent)) return "iPad";
  if (/Android/.test(agent)) return "Android";
  if (/Macintosh/.test(agent)) return "Mac";
  if (/Windows/.test(agent)) return "Windows PC";

  return "Passkey";
}

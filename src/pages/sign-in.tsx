import { KeyRound, Lock } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, useSession } from "@/lib/auth-client";
import { useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import {
  type Challenge,
  FRESH_FOR_MS,
  fetchChallenge,
  isFresh,
  signInWithChallenge,
} from "@/lib/passkey";
import { safeRedirect } from "@/lib/redirect";
import { cn } from "@/lib/utils";

const en = {
  private: "Private",
  oneApp: "One app.",
  oneUser: "One user.",
  notYou: "And it isn't you. Unless you're Mats.",
  title: "Sign in",
  usePassword: "Use email and password",
  withPasskey: "Sign in with a passkey",
  or: "or",
  email: "Email",
  password: "Password",
  submit: "Sign in",
  tooManyAttempts: "Too many attempts. Wait a minute and try again.",
  wrongPassword: "That email and password do not match.",
  passkeyFailed: "Signing in with a passkey did not work. Try again, or use your password.",
};

const no: typeof en = {
  private: "Privat",
  oneApp: "Én app.",
  oneUser: "Én bruker.",
  notYou: "Og det er ikke deg. Med mindre du er Mats.",
  title: "Logg inn",
  usePassword: "Bruk e-post og passord",
  withPasskey: "Logg inn med passnøkkel",
  or: "eller",
  email: "E-post",
  password: "Passord",
  submit: "Logg inn",
  tooManyAttempts: "For mange forsøk. Vent et minutt og prøv igjen.",
  wrongPassword: "E-posten og passordet stemmer ikke.",
  passkeyFailed: "Innlogging med passnøkkel virket ikke. Prøv igjen, eller bruk passordet ditt.",
};

export function SignInPage() {
  const { data: session, isPending } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const destination = safeRedirect(params.get("redirect"));
  const t = useMessages({ en, no });
  const shell = useMessages(shellMessages);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // On a phone the password form waits behind a link; the passkey is the way in.
  const [showPassword, setShowPassword] = useState(false);

  // A passkey challenge fetched ahead, so the button goes straight to the dialog.
  const challenge = useRef<Challenge | null>(null);
  const refreshChallenge = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    const autoFill =
      window.PublicKeyCredential?.isConditionalMediationAvailable?.() ?? Promise.resolve(false);

    async function refresh() {
      const next = await fetchChallenge();

      if (!active || next === null) {
        return;
      }

      challenge.current = next;

      // Offer saved passkeys in the email field's autofill, where the browser supports it.
      // The new challenge replaced the old one on the server, so autofill restarts with it.
      if (
        (await autoFill) &&
        (await signInWithChallenge(next, { autoFill: true })) === "signed-in"
      ) {
        if (active) {
          void navigate(destination, { replace: true });
        }
      }
    }

    function refreshIfStale() {
      if (document.visibilityState === "visible" && !isFresh(challenge.current)) {
        void refresh();
      }
    }

    refreshChallenge.current = () => void refresh();
    void refresh();
    // Kept fresh while the page is open, and on coming back to it (a phone wakes a
    // backgrounded app with the page as it was).
    const timer = setInterval(refreshIfStale, FRESH_FOR_MS / 4);
    document.addEventListener("visibilitychange", refreshIfStale);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [destination, navigate]);

  if (isPending) {
    return null;
  }

  if (session?.user) {
    return <Navigate to={destination} replace />;
  }

  async function signInWithPassword(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const { error } = await authClient.signIn.email({ email, password });

    setBusy(false);

    if (error) {
      // One message whatever went wrong, so the form never reveals whether an email exists.
      setError(error.status === 429 ? t.tooManyAttempts : t.wrongPassword);
      return;
    }

    void navigate(destination, { replace: true });
  }

  async function signInWithPasskey() {
    setError(null);
    // No waiting before the dialog when the challenge is ready: Safari opens it only
    // shortly after the tap.
    const ready = isFresh(challenge.current) ? challenge.current : await fetchChallenge();
    const result = ready === null ? "failed" : await signInWithChallenge(ready);

    if (result !== "signed-in") {
      setError(t.passkeyFailed);
      // The dialog took the autofill's place; start that again with a new challenge.
      refreshChallenge.current();
      return;
    }

    void navigate(destination, { replace: true });
  }

  // Deliberately says nothing about what is inside: the modules change, and a visitor who
  // cannot sign in should see no data, not even blurred.
  return (
    <main className="grid min-h-svh md:grid-cols-[1fr_26rem]">
      <section className="flex flex-col px-7 pt-[max(env(safe-area-inset-top),3.5rem)] pb-6 md:px-16 md:py-12">
        <div className="flex items-center justify-between md:justify-start md:gap-4">
          <span className="font-heading text-xl font-bold tracking-wide">
            {shell.appName.replace(/\.app$/, "")}
            <span className="text-highlight">.app</span>
          </span>
          <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Lock className="size-3" />
            {t.private}
          </span>
        </div>

        <div className="mt-auto space-y-3 pt-16">
          <h1 className="font-heading text-[3.5rem] leading-[0.95] font-bold md:text-[8rem] md:leading-[0.88]">
            {t.oneApp}
            <br />
            <span className="text-highlight">{t.oneUser}</span>
          </h1>
          <p className="text-muted-foreground text-[15px] md:text-lg">{t.notYou}</p>
        </div>
      </section>

      <section className="flex flex-col justify-center gap-4 px-7 pb-[max(env(safe-area-inset-bottom),2rem)] md:bg-card md:px-12">
        <h2 className="font-heading hidden text-3xl font-bold md:block">{t.title}</h2>

        <Button size="lg" className="h-13 w-full text-base" onClick={signInWithPasskey}>
          <KeyRound />
          {t.withPasskey}
        </Button>

        {!showPassword && (
          <Button
            variant="ghost"
            className="text-muted-foreground h-12 md:hidden"
            onClick={() => setShowPassword(true)}
          >
            {t.usePassword}
          </Button>
        )}

        <div className="text-muted-foreground hidden items-center gap-3 text-xs md:flex">
          <span className="bg-border h-px flex-1" />
          {t.or}
          <span className="bg-border h-px flex-1" />
        </div>

        <form
          onSubmit={signInWithPassword}
          className={cn("space-y-4", showPassword ? "block" : "hidden md:block")}
        >
          <div className="space-y-2">
            <Label htmlFor="email">{t.email}</Label>
            <Input
              id="email"
              type="email"
              className="h-12 rounded-xl"
              // "webauthn" lets the browser offer saved passkeys here as well.
              autoComplete="username webauthn"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t.password}</Label>
            <Input
              id="password"
              type="password"
              className="h-12 rounded-xl"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <Button type="submit" variant="outline" className="h-12 w-full" disabled={busy}>
            {t.submit}
          </Button>
        </form>

        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

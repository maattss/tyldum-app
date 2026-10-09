import { KeyRound } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, useSession } from "@/lib/auth-client";
import { safeRedirect } from "@/lib/redirect";

export function SignInPage() {
  const { data: session, isPending } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const destination = safeRedirect(params.get("redirect"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Offer saved passkeys in the email field's autofill, where the browser supports it.
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      if (!(await window.PublicKeyCredential?.isConditionalMediationAvailable?.())) {
        return;
      }

      const result = await authClient.signIn.passkey({ autoFill: true });

      if (!cancelled && !result?.error) {
        void navigate(destination, { replace: true });
      }
    })();

    return () => {
      cancelled = true;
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
      setError(
        error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : "That email and password do not match.",
      );
      return;
    }

    void navigate(destination, { replace: true });
  }

  async function signInWithPasskey() {
    setError(null);
    const result = await authClient.signIn.passkey();

    if (result?.error) {
      setError("Signing in with a passkey did not work. Try again, or use your password.");
      return;
    }

    void navigate(destination, { replace: true });
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex items-center gap-2">
        <img src="/favicon.svg" alt="" className="size-8" />
        <span className="text-xl font-semibold">Saldo</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>With your passkey, or your email and password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Button variant="outline" className="w-full" onClick={signInWithPasskey}>
            <KeyRound />
            Sign in with a passkey
          </Button>

          <div className="text-muted-foreground flex items-center gap-3 text-xs">
            <span className="bg-border h-px flex-1" />
            or
            <span className="bg-border h-px flex-1" />
          </div>

          <form onSubmit={signInWithPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                // "webauthn" lets the browser offer saved passkeys here as well.
                autoComplete="username webauthn"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              Sign in
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

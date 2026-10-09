import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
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
import { Skeleton } from "@/components/ui/skeleton";
import { authClient, useSession } from "@/lib/auth-client";

const passkeysKey = ["passkeys"] as const;

/** Must match minPasswordLength in server/auth.ts. */
const MIN_PASSWORD_LENGTH = 12;

export function AccountPage() {
  const { data: session } = useSession();

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Account" />

      <section className="bg-card rounded-xl border p-5">
        <h2 className="font-medium">{session?.user.name}</h2>
        <p className="text-muted-foreground text-sm">{session?.user.email}</p>
      </section>

      <Passkeys />
      <ChangePassword />
      <OtherSessions />
    </div>
  );
}

function Passkeys() {
  const client = useQueryClient();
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
      toast.success("Passkey added");
      void client.invalidateQueries({ queryKey: passkeysKey });
    },
    onError: () => toast.error("The passkey was not added."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await authClient.passkey.deletePasskey({ id });

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: () => {
      toast.success("Passkey removed");
      void client.invalidateQueries({ queryKey: passkeysKey });
    },
    onError: () => toast.error("Could not remove it. Try again."),
  });

  return (
    <section className="bg-card rounded-xl border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-medium">Passkeys</h2>
          <p className="text-muted-foreground text-sm">
            Sign in with Face ID, Touch ID or a security key instead of your password.
          </p>
        </div>
        <Button size="sm" onClick={() => add.mutate()} disabled={add.isPending}>
          <KeyRound />
          Add a passkey
        </Button>
      </div>

      <div className="mt-4">
        {passkeys.isPending ? (
          <Skeleton className="h-10" />
        ) : passkeys.isError ? (
          <p className="text-destructive text-sm">Could not load your passkeys.</p>
        ) : passkeys.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">No passkeys yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {passkeys.data.map((key) => (
              <li key={key.id} className="flex items-center gap-3 px-3 py-2">
                <KeyRound className="text-muted-foreground size-4" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{key.name ?? "Passkey"}</div>
                  <div className="text-muted-foreground text-xs">
                    Added {new Date(key.createdAt).toLocaleDateString("en-GB")}
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${key.name ?? "passkey"}`}
                    >
                      <Trash2 />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove this passkey?</AlertDialogTitle>
                      <AlertDialogDescription>
                        That device can no longer sign in without your password.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => remove.mutate(key.id)}
                      >
                        Remove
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

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (next !== repeat) {
      setError("The new passwords do not match.");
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
      setError("Your current password is not right.");
      return;
    }

    setCurrent("");
    setNext("");
    setRepeat("");
    toast.success("Password changed. Other devices have been signed out.");
  }

  return (
    <section className="bg-card rounded-xl border p-5">
      <h2 className="font-medium">Password</h2>
      <form onSubmit={submit} className="mt-4 max-w-sm space-y-4">
        {/* Lets password managers file the change under the right account. */}
        <input type="hidden" autoComplete="username" />
        {(
          [
            ["current-password", "Current password", current, setCurrent, "current-password"],
            ["new-password", "New password", next, setNext, "new-password"],
            ["repeat-password", "Repeat new password", repeat, setRepeat, "new-password"],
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
          Change password
        </Button>
      </form>
    </section>
  );
}

function OtherSessions() {
  const signOutOthers = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.revokeOtherSessions();

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: () => toast.success("Signed out everywhere else"),
    onError: () => toast.error("Could not sign out other devices. Try again."),
  });

  return (
    <section className="bg-card rounded-xl border p-5">
      <h2 className="font-medium">Other devices</h2>
      <p className="text-muted-foreground text-sm">
        Sign out every other browser and device that is signed in as you.
      </p>
      <Button
        variant="outline"
        className="mt-4"
        onClick={() => signOutOthers.mutate()}
        disabled={signOutOthers.isPending}
      >
        Sign out other devices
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

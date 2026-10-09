import { SignIn } from "@clerk/react";

export function SignInPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex items-center gap-2">
        <img src="/favicon.svg" alt="" className="size-8" />
        <span className="text-xl font-semibold">Saldo</span>
      </div>
      {/* routing="path" lets Clerk's multi-step flow (password, 2FA) live under /sign-in/*. */}
      <SignIn routing="path" path="/sign-in" />
    </main>
  );
}

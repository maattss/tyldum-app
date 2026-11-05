import { ClipboardCopy, RotateCw } from "lucide-react";
import { Component, type ReactNode, useEffect, useState } from "react";
import { useRouteError } from "react-router";
import { Button } from "@/components/ui/button";
import { copyCrashLog, errorDetails, noteEvent } from "@/lib/crash-log";
import { isStaleCodeError, mayReloadForNewCode, reloadForNewCode } from "@/lib/stale-code";

const en = {
  title: "Something went wrong",
  body: "The app stopped on an error. What you had saved is kept; open it again to carry on.",
  reload: "Open again",
  copy: "Copy diagnostics",
  copied: "Copied. Paste it to Claude.",
  copyFailed: "Could not copy.",
};

const no: typeof en = {
  title: "Noe gikk galt",
  body: "Appen stoppet på en feil. Det du hadde lagret er tatt vare på; åpne den igjen for å fortsette.",
  reload: "Åpne igjen",
  copy: "Kopier diagnose",
  copied: "Kopiert. Lim den inn til Claude.",
  copyFailed: "Kunne ikke kopiere.",
};

/**
 * The language without the locale provider, which may be what failed: the stored
 * choice, else the browser's (as LocaleProvider decides).
 */
function copy(): typeof en {
  try {
    const stored = localStorage.getItem("tyldum-locale");

    if (stored === "en" || stored === "no") {
      return stored === "no" ? no : en;
    }
  } catch {
    // Fall through to the browser language.
  }

  return /^(nb|nn|no)\b/i.test(navigator.language) ? no : en;
}

/**
 * In place of the page when it fails to draw: what happened, a way back in and the log
 * to copy, rather than a black screen. Needs no provider, so it works whatever failed.
 */
export function CrashScreen({ error }: { error: unknown }) {
  const t = copy();
  const [copied, setCopied] = useState<boolean | null>(null);
  const message = error instanceof Error ? error.message : String(error);

  return (
    <div className="bg-background text-foreground flex min-h-svh items-center justify-center px-5 pt-[env(safe-area-inset-top)]">
      <div className="w-full max-w-md space-y-4">
        <h1 className="page-title">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.body}</p>
        <p className="bg-card text-muted-foreground rounded-2xl p-3 font-mono text-xs break-words">
          {message}
        </p>
        <div className="grid gap-2">
          <Button size="cta" onClick={() => location.reload()}>
            <RotateCw />
            {t.reload}
          </Button>
          <Button
            variant="outline"
            onClick={() => void copyCrashLog().then(setCopied)}
            disabled={copied === true}
          >
            <ClipboardCopy />
            {copied === null ? t.copy : copied ? t.copied : t.copyFailed}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Around the whole app, providers included: an error there would otherwise leave React
 * nothing to draw. Noted by the root's onCaughtError (main.tsx).
 */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error("Unknown error") };
  }

  render() {
    return this.state.error ? <CrashScreen error={this.state.error} /> : this.props.children;
  }
}

/**
 * A route's error: a page that failed to draw, or its code that failed to load (a new
 * deploy while the app was open). Noted here, as a failed load reaches no error handler.
 * Code that failed to load is fetched again by reloading, once, instead of the error
 * screen; if that fails too within a minute, the screen shows.
 */
export function RouteError() {
  const error = useRouteError();
  const [reload] = useState(() => isStaleCodeError(error) && mayReloadForNewCode());

  useEffect(() => {
    const details = { path: location.pathname, ...errorDetails(error) };

    if (reload) {
      // Not a "route error", so the next start offers no crash log for it.
      noteEvent("old version, reloading", details);
      reloadForNewCode();
    } else {
      noteEvent("route error", details);
    }
  }, [error, reload]);

  return reload ? null : <CrashScreen error={error} />;
}

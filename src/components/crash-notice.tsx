import { useEffect } from "react";
import { toast } from "sonner";
import { copyCrashLog, previousCrash } from "@/lib/crash-log";
import { useMessages } from "@/lib/i18n/context";

const en = {
  error: "The app stopped on an error last time.",
  ended: "The app closed by itself last time.",
  copy: "Copy diagnostics",
  copied: "Copied. Paste it to Claude.",
  copyFailed: "Could not copy.",
};

const no: typeof en = {
  error: "Appen stoppet på en feil sist.",
  ended: "Appen lukket seg selv sist.",
  copy: "Kopier diagnose",
  copied: "Kopiert. Lim den inn til Claude.",
  copyFailed: "Kunne ikke kopiere.",
};

const messages = { en, no };

/** Once per start, so strict mode's second mount does not say it twice. */
let told = false;

/**
 * After a crash, the next start says so, with the log a tap away: copying needs a tap
 * (Safari allows the clipboard only then), and Mats pastes it back (see crash-log.ts).
 */
export function CrashNotice() {
  const t = useMessages(messages);

  useEffect(() => {
    const crash = previousCrash();

    if (crash === null || told) {
      return;
    }

    told = true;
    // A moment after start, once the toaster listens and the page has drawn.
    setTimeout(
      () =>
        toast.warning(crash.kind === "error" ? t.error : t.ended, {
          duration: 20_000,
          action: {
            label: t.copy,
            onClick: () =>
              void copyCrashLog().then((ok) =>
                ok ? toast.success(t.copied) : toast.error(t.copyFailed),
              ),
          },
        }),
      1000,
    );
  }, [t]);

  return null;
}

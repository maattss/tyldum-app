import { ClipboardCopy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/lib/i18n/context";
import { clearDiagnostics, diagnosticsText } from "../lib/diagnostics";

const en = {
  copy: "Copy diagnostics",
  copied: "Copied. Paste it to Claude, and the log starts afresh.",
  failed: "Could not copy. Try again.",
};

const no: typeof en = {
  copy: "Kopier diagnose",
  copied: "Kopiert. Lim den inn til Claude, og loggen starter på nytt.",
  failed: "Kunne ikke kopiere. Prøv igjen.",
};

const messages = { en, no };

/**
 * What the swing pages noted on this phone, to the clipboard, for when something went
 * wrong (see diagnostics.ts). The log is cleared once copied, so the next copy holds only
 * what happened since.
 */
export function DiagnosticsButton() {
  const t = useMessages(messages);

  async function copy() {
    try {
      await navigator.clipboard.writeText(diagnosticsText());
      clearDiagnostics();
      toast.success(t.copied);
    } catch {
      toast.error(t.failed);
    }
  }

  return (
    <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => void copy()}>
      <ClipboardCopy />
      {t.copy}
    </Button>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { CloudOff } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useOnline } from "@/hooks/use-data-status";
import { formatShownAt, oldestShownAt } from "@/lib/data-age";
import { useLocale, useMessages } from "@/lib/i18n/context";

const messages = {
  en: {
    offline: "Offline",
    shownAt: (time: string) => `Offline · showing data from ${time}`,
    savedLater: "Offline. Saved once you're back online, as long as the app stays open.",
  },
  no: {
    offline: "Uten nett",
    shownAt: (time: string) => `Uten nett · viser data fra ${time}`,
    savedLater: "Uten nett. Lagres når nettet er tilbake, så lenge appen er åpen.",
  },
};

/**
 * Over a page while offline: that what it shows is from the phone, and how old. In the
 * page's flow, not over it, so it never covers a title; offline is rare enough that the
 * page moving down once is fine.
 */
export function OfflineNotice() {
  const online = useOnline();
  const t = useMessages(messages);
  const { locale } = useLocale();
  const client = useQueryClient();
  const cache = client.getQueryCache();
  // Re-read when the cache changes: a page opened offline shows its own data's age.
  const shownAt = useSyncExternalStore(
    (onChange) => cache.subscribe(onChange),
    () => oldestShownAt(cache.getAll()),
  );

  if (online) {
    return null;
  }

  return (
    <p
      role="status"
      className="text-muted-foreground mx-auto mb-4 flex max-w-5xl items-center gap-1.5 text-sm"
    >
      <CloudOff className="size-4 shrink-0" aria-hidden />
      {shownAt === null ? t.offline : t.shownAt(formatShownAt(shownAt, locale))}
    </p>
  );
}

/**
 * A change made offline waits (TanStack Query pauses it) and is sent once the connection
 * is back, but only while the app is open, so say so once.
 */
export function OfflineSaveNotice() {
  const client = useQueryClient();
  const t = useMessages(messages);

  useEffect(
    () =>
      client.getMutationCache().subscribe((event) => {
        if (event.type === "updated" && event.mutation.state.isPaused) {
          toast(t.savedLater, { id: "offline-save" });
        }
      }),
    [client, t],
  );

  return null;
}

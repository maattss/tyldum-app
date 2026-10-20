import { useEffect, useMemo } from "react";

/** Addresses on their way out, so a mount straight after the unmount can keep its own. */
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * An address a video element can load a blob from, for as long as the component shows.
 * It is revoked a moment after the component goes rather than at once: React's strict
 * mode unmounts and mounts again in development, and an address revoked in between made
 * the video fail to load (error 4) on every swing page in development.
 */
export function useObjectUrl(blob: Blob): string {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);

  useEffect(() => {
    clearTimeout(leaving.get(url));
    leaving.delete(url);

    return () => {
      leaving.set(
        url,
        setTimeout(() => {
          leaving.delete(url);
          URL.revokeObjectURL(url);
        }),
      );
    };
  }, [url]);

  return url;
}

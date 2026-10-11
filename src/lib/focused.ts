import { useMatches } from "react-router";

/**
 * Whether the current page wants the shell's navigation out of the way, as a workout in
 * progress does. A route asks for it with `handle: { focused: true }`, so the shell needs
 * to know nothing about any module's pages.
 */
export function useFocusedPage(): boolean {
  return useMatches().some(
    (match) => (match.handle as { focused?: boolean } | undefined)?.focused === true,
  );
}

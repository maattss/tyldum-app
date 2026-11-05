import { useEffect, useState } from "react";
import { useNavigation } from "react-router";

/**
 * A thin line at the top while the next page is on its way, but only once it has taken
 * 150 ms: most pages open at once (their code is fetched ahead), and a line that flashes
 * for every tap would be noise. The current page stays on screen meanwhile.
 */
export function NavigationProgress() {
  const navigation = useNavigation();
  const loading = navigation.state !== "idle";
  // Which navigation has been waited on for 150 ms; the line shows only for that one.
  const [slow, setSlow] = useState<string | null>(null);
  const key = loading ? (navigation.location?.key ?? "pending") : null;

  useEffect(() => {
    if (key === null) {
      return;
    }

    const timer = setTimeout(() => setSlow(key), 150);
    return () => clearTimeout(timer);
  }, [key]);

  const shown = key !== null && slow === key;

  if (!shown) {
    return null;
  }

  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 pt-[env(safe-area-inset-top)]"
    >
      <div className="navigation-progress bg-highlight h-full origin-left" />
    </div>
  );
}

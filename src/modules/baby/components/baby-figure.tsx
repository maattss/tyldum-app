import { cn } from "@/lib/utils";

/** The length the drawing fills its circle at: a baby at term. */
const FULL_LENGTH_CM = 51.2;

/**
 * A drawing of the baby in a circle, grown to its length this week: an embryo until week
 * 8, then curled up. The square root keeps the first weeks visible (a poppy seed would
 * otherwise be a speck) while the growth still shows week by week.
 */
export function BabyFigure({
  pregnancyWeek,
  lengthCm,
  className,
}: {
  pregnancyWeek: number;
  lengthCm: number;
  className?: string;
}) {
  const scale = 0.22 + 0.78 * Math.sqrt(Math.min(lengthCm / FULL_LENGTH_CM, 1));
  const fill = "color-mix(in oklch, var(--highlight) 28%, var(--card))";

  return (
    <svg viewBox="0 0 120 120" aria-hidden className={cn("shrink-0", className)}>
      <circle cx="60" cy="60" r="58" fill="var(--muted)" />
      <g
        transform={`translate(60 62) scale(${scale}) translate(-60 -68)`}
        fill={fill}
        stroke="var(--highlight)"
        strokeWidth={1.6 / scale}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {pregnancyWeek < 9 ? (
          <>
            <path d="M50 46 C34 58 36 88 58 94 C72 98 82 88 74 82 C66 77 60 84 56 78 C50 70 52 58 62 54 Z" />
            <circle cx="62" cy="44" r="17" />
            <circle cx="68" cy="42" r="2" fill="var(--highlight)" stroke="none" />
          </>
        ) : (
          <>
            {/* Back and belly, then the leg drawn up in front, the head, the arm to the chin. */}
            <path d="M50 50 C32 60 30 88 48 98 C62 106 84 102 88 86 C91 74 83 64 72 62 C64 61 57 58 50 50 Z" />
            <path d="M52 94 C58 84 72 74 84 72 C92 71 96 78 92 84 C88 89 82 90 78 92 C82 94 86 98 84 101 C82 104 74 104 64 103 C56 102 50 100 52 94 Z" />
            <circle cx="66" cy="38" r="21" />
            <path d="M62 64 C68 64 74 60 78 55" fill="none" strokeWidth={6.5} />
            <path d="M62 64 C68 64 74 60 78 55" fill="none" stroke={fill} strokeWidth={3.6} />
            <circle cx="79" cy="54" r="4" />
            <path d="M74 38 q4 3 8 0" fill="none" />
            <path d="M60 36 q-4 4 0 8" fill="none" />
          </>
        )}
      </g>
    </svg>
  );
}

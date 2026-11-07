import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** The length the drawing fills its circle at: a baby at term. */
const FULL_LENGTH_CM = 51.2;

/** Specks in the water, in the circle's own coordinates, each with its own start. */
const MOTES = [
  { x: 28, y: 70, r: 1.4, delay: 0 },
  { x: 92, y: 40, r: 1, delay: 2.4 },
  { x: 40, y: 32, r: 1.2, delay: 4.1 },
  { x: 98, y: 82, r: 1.5, delay: 6.3 },
  { x: 22, y: 50, r: 0.9, delay: 7.8 },
  { x: 74, y: 100, r: 1.1, delay: 3.2 },
];

/**
 * A drawing of the baby in a circle, grown to its length this week: an embryo until week
 * 8, then curled up, its head a smaller share of it as it grows, its eyes open from week
 * 28. The square root keeps the first weeks visible (a poppy seed would otherwise be a
 * speck) while the growth still shows week by week.
 *
 * Animated, it floats slowly in the water, its heart beats at this week's rate, it kicks
 * now and then and, with its eyes open, blinks. That is the one place the app loops on
 * purpose; anyone who asks for less motion gets the still drawing.
 */
export function BabyFigure({
  pregnancyWeek,
  lengthCm,
  heartRate = null,
  animated = false,
  className,
}: {
  pregnancyWeek: number;
  lengthCm: number;
  /** Beats per minute, for the heart's pulse; none draws no heart. */
  heartRate?: number | null;
  animated?: boolean;
  className?: string;
}) {
  const scale = 0.22 + 0.7 * Math.sqrt(Math.min(lengthCm / FULL_LENGTH_CM, 1));
  const fill = "url(#baby-skin)";
  const embryo = pregnancyWeek < 9;
  // The head is about half the baby at 9 weeks and a quarter at term.
  const headR = Math.max(16.5, 21.5 - 0.17 * (pregnancyWeek - 9));
  const eyesOpen = pregnancyWeek >= 28;
  // Where the lips are, and the hand just under them by the chin.
  const mouthX = 72 + headR * 1.08;
  const mouthY = 58 - headR + headR * 0.53;
  const handX = 72 + headR * 1.0;
  const handY = 58 - headR + headR * 0.86;
  const beat = heartRate ? ({ "--beat": `${60 / heartRate}s` } as CSSProperties) : undefined;
  const limb = (d: string, width: number) => (
    <>
      <path d={d} fill="none" strokeWidth={width + 2.8} />
      <path d={d} fill="none" stroke={fill} strokeWidth={width} />
    </>
  );

  return (
    <svg viewBox="0 0 120 120" aria-hidden className={cn("shrink-0", className)}>
      <defs>
        <radialGradient id="baby-water" cx="50%" cy="40%" r="62%">
          <stop
            offset="0%"
            style={{ stopColor: "color-mix(in oklch, var(--highlight) 14%, var(--muted))" }}
          />
          <stop offset="70%" style={{ stopColor: "var(--muted)" }} />
          <stop
            offset="100%"
            style={{ stopColor: "color-mix(in oklch, var(--muted) 80%, var(--background))" }}
          />
        </radialGradient>
        <radialGradient id="baby-glow">
          <stop offset="0%" style={{ stopColor: "var(--highlight)", stopOpacity: 0.28 }} />
          <stop offset="100%" style={{ stopColor: "var(--highlight)", stopOpacity: 0 }} />
        </radialGradient>
        {/* The skin, lit from the top left, in the drawing's own coordinates. */}
        <linearGradient
          id="baby-skin"
          gradientUnits="userSpaceOnUse"
          x1="40"
          y1="20"
          x2="92"
          y2="108"
        >
          <stop
            offset="0%"
            style={{ stopColor: "color-mix(in oklch, var(--highlight) 64%, var(--card))" }}
          />
          <stop
            offset="100%"
            style={{ stopColor: "color-mix(in oklch, var(--highlight) 26%, var(--card))" }}
          />
        </linearGradient>
        <radialGradient id="baby-heart-fill" cx="40%" cy="35%" r="70%">
          <stop
            offset="0%"
            style={{ stopColor: "color-mix(in oklch, var(--highlight) 25%, white)" }}
          />
          <stop
            offset="100%"
            style={{ stopColor: "color-mix(in oklch, var(--highlight) 65%, white)" }}
          />
        </radialGradient>
        <radialGradient id="baby-heart">
          <stop
            offset="0%"
            style={{ stopColor: "color-mix(in oklch, var(--highlight) 55%, white)" }}
          />
          <stop offset="45%" style={{ stopColor: "var(--highlight)" }} />
          <stop offset="100%" style={{ stopColor: "var(--highlight)", stopOpacity: 0 }} />
        </radialGradient>
        <clipPath id="baby-womb">
          <circle cx="60" cy="60" r="58" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="58" fill="url(#baby-water)" />
      {/* The sac's wall, and the light catching it at the top left. */}
      <circle
        cx="60"
        cy="60"
        r="57.4"
        fill="none"
        stroke="var(--highlight)"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path
        d="M18 42 A46 46 0 0 1 46 15"
        fill="none"
        stroke="var(--highlight)"
        strokeOpacity="0.35"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {animated &&
        MOTES.map((mote) => (
          <circle
            key={`${mote.x}-${mote.y}`}
            className="baby-mote"
            cx={mote.x}
            cy={mote.y}
            r={mote.r}
            fill="var(--highlight)"
            style={{ animationDelay: `${mote.delay}s` }}
          />
        ))}

      <g clipPath="url(#baby-womb)">
        <g className={cn(animated && "baby-float")}>
          <circle
            className={cn(animated && "baby-breathe")}
            cx="60"
            cy="60"
            r={20 + 36 * scale}
            fill="url(#baby-glow)"
          />
          <g
            transform={`translate(60 60) scale(${scale}) translate(-62 -70)`}
            fill={fill}
            stroke="var(--highlight)"
            strokeWidth={1.6 / scale}
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            {embryo ? (
              <>
                {/* A C: the big head, the back curving down to a tail that curls in. */}
                <path d="M52 52 C36 62 34 86 50 96 C60 103 76 101 80 90 C82 83 77 79 72 82 C70 88 66 90 62 88 C56 84 55 70 61 59 Z" />
                {/* The heart bulges out under the head before the chest closes over it. */}
                <ellipse cx="65" cy="66" rx="8.5" ry="8" />
                {pregnancyWeek >= 7 && (
                  <>
                    {/* Limb buds: an arm under the heart, a leg near the tail. */}
                    <ellipse cx="68" cy="77" rx="5.5" ry="3" transform="rotate(30 68 77)" />
                    <ellipse cx="70" cy="93" rx="5" ry="3" transform="rotate(-20 70 93)" />
                  </>
                )}
                <circle cx="62" cy="42" r="17" />
                {pregnancyWeek >= 6 && (
                  <circle cx="69" cy="41" r="2.2" fill="var(--highlight)" stroke="none" />
                )}
                {heartRate && (
                  <Heart x={65} y={66} scale={scale} animated={animated} style={beat} />
                )}
              </>
            ) : (
              // Tipped a little forward, as it lies curled up.
              <g transform="rotate(10 62 70)">
                {/* The cord, from the belly out past the wall, where the circle cuts it. */}
                <path
                  d="M80 88 C92 98 98 84 108 94 C120 106 140 100 160 116 C190 140 220 150 300 170"
                  fill="none"
                  strokeWidth={3.4}
                />
                {/* Back, belly and bottom. */}
                <path d="M52 50 C34 60 30 88 44 100 C54 108 72 106 82 98 C88 90 90 74 82 64 C74 58 62 58 52 50 Z" />
                {/* The leg folded up in front, knee to the chin: it is what kicks. */}
                <path
                  className={cn(animated && "baby-kick")}
                  d="M46 98 C56 86 72 72 86 66 C94 63 98 72 94 80 C92 88 90 94 88 98 C92 100 92 106 86 106 L72 106 C68 106 68 101 72 100 C76 99 80 96 82 90 C76 92 62 98 52 104 C46 107 42 102 46 98 Z"
                />
                {heartRate && (
                  <Heart x={58} y={80} scale={scale} animated={animated} style={beat} />
                )}
                {/* The head in profile: crown, brow, nose, lips and the chin to the chest. */}
                <path d={profile(72, 58 - headR, headR)} />
                {/* The arm up to the face, the hand at the mouth with its thumb in. */}
                {limb(`M58 62 C60 76 ${handX - 10} 80 ${handX - 2} ${handY + 5}`, 6)}
                <ellipse
                  cx={handX}
                  cy={handY}
                  rx="4.2"
                  ry="3.6"
                  transform={`rotate(-30 ${handX} ${handY})`}
                />
                <path
                  d={`M${handX + 1.5} ${handY - 2.5} L${mouthX - 0.5} ${mouthY + 0.5}`}
                  fill="none"
                  strokeWidth={2.6}
                />
                {/* Ear, then the eye: a closed lid, or open and blinking. */}
                <path
                  d={`M${72 - headR * 0.3} ${58 - headR - 3} q-3.5 3.5 0 7`}
                  fill="none"
                  strokeWidth={1.2 / scale}
                />
                {eyesOpen ? (
                  <ellipse
                    className={cn(animated && "baby-blink")}
                    cx={72 + headR * 0.6}
                    cy={58 - headR - headR * 0.04}
                    rx="1.8"
                    ry="2"
                    fill="var(--highlight)"
                    stroke="none"
                  />
                ) : (
                  <path
                    d={`M${69 + headR * 0.6} ${58 - headR - headR * 0.04} q3 2.2 6 0`}
                    fill="none"
                    strokeWidth={1.2 / scale}
                  />
                )}
              </g>
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

/**
 * A head of radius r around cx cy, facing right in profile: round at the back and top,
 * then the brow, a small nose, the lips, and a chin tucked in towards the chest.
 */
function profile(cx: number, cy: number, r: number) {
  const point = (x: number, y: number) => `${cx + x * r} ${cy + y * r}`;

  return [
    `M${point(-0.6, 0.8)}`,
    `A${r} ${r} 0 1 1 ${point(0.9, -0.42)}`,
    // The brow, then down the bridge to the tip of the nose.
    `C${point(1.0, -0.22)} ${point(0.98, -0.02)} ${point(1.06, 0.12)}`,
    `C${point(1.2, 0.2)} ${point(1.24, 0.32)} ${point(1.06, 0.36)}`,
    // Upper and lower lip.
    `C${point(1.12, 0.42)} ${point(1.12, 0.5)} ${point(1.04, 0.53)}`,
    `C${point(1.1, 0.58)} ${point(1.08, 0.66)} ${point(0.98, 0.66)}`,
    // The chin, tucked towards the chest, and the jaw back to the neck.
    `C${point(1.02, 0.78)} ${point(0.86, 0.9)} ${point(0.66, 0.86)}`,
    `C${point(0.38, 0.82)} ${point(-0.2, 0.95)} ${point(-0.6, 0.8)}`,
    "Z",
  ].join(" ");
}

/** A heart shape, 10 wide, its middle at 0 0. */
const HEART =
  "M0 3.6 C-1.2 2.6 -5 0 -5 -2.4 C-5 -4.4 -3.5 -5.4 -2.3 -5.4 C-1.2 -5.4 -0.4 -4.8 0 -4 C0.4 -4.8 1.2 -5.4 2.3 -5.4 C3.5 -5.4 5 -4.4 5 -2.4 C5 0 1.2 2.6 0 3.6 Z";

/**
 * The beating heart, in the drawing's coordinates: a soft glow and a heart shape on it,
 * kept big enough to see in the first weeks. Each sits in its own group, since the beat
 * animates the transform and would otherwise replace its position.
 */
function Heart({
  x,
  y,
  scale,
  animated,
  style,
}: {
  x: number;
  y: number;
  scale: number;
  animated: boolean;
  style?: CSSProperties;
}) {
  const size = Math.max(1.15, 0.62 / scale);

  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        className={cn(animated && "baby-heart")}
        style={style}
        r={6.5 * size}
        fill="url(#baby-heart)"
        stroke="none"
        opacity={0.6}
      />
      <g transform={`scale(${size})`}>
        <path
          className={cn(animated && "baby-heart")}
          style={style}
          d={HEART}
          fill="url(#baby-heart-fill)"
          stroke="var(--highlight)"
          strokeWidth={0.7}
        />
      </g>
    </g>
  );
}

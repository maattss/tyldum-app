import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { clamp, formatSeconds } from "../video/geometry";

const en = {
  play: "Play",
  pause: "Pause",
  back: "One frame back",
  forward: "One frame on",
  speed: "Speed",
  position: "Position in the video",
};

const no: typeof en = {
  play: "Spill av",
  pause: "Pause",
  back: "Én ramme tilbake",
  forward: "Én ramme fram",
  speed: "Fart",
  position: "Hvor i videoen",
};

const messages = { en, no };

/** Slow enough to see the club, as fractions so they read the same in both languages. */
const RATES = [
  { value: 0.25, label: "¼×" },
  { value: 0.5, label: "½×" },
  { value: 1, label: "1×" },
];

/**
 * The box a video and its drawings share: exactly the video's shape, so a point on the
 * drawing is the same point on the picture. On a phone it leaves room under it for the
 * timeline and the buttons above the tab bar; `className` can set `--video-max-h` instead.
 */
export function VideoFrame({
  width,
  height,
  className,
  children,
}: {
  width: number;
  height: number;
  className?: string;
  children: ReactNode;
}) {
  const style: CSSProperties = {
    aspectRatio: `${width} / ${height}`,
    width: `min(100%, calc(var(--video-max-h) * ${width / height}))`,
  };

  return (
    <div
      style={style}
      className={cn(
        "relative mx-auto overflow-hidden rounded-2xl bg-black [--video-max-h:calc(100svh-22rem)] md:[--video-max-h:68svh]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * A timeline that follows the thumb: press anywhere and drag, and the frame follows. The
 * whole 44 px strip takes the touch, not just the knob. Marked moments sit on it as ticks.
 */
export function Scrubber({
  value,
  min = 0,
  max,
  onSeek,
  onRelease,
  step,
  marks = [],
}: {
  value: number;
  min?: number;
  max: number;
  onSeek: (value: number) => void;
  /** When the thumb lets go. */
  onRelease?: () => void;
  /** What an arrow key moves by: a frame. */
  step: number;
  marks?: { value: number; label: string }[];
}) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const track = useRef<HTMLDivElement>(null);
  const span = max - min || 1;
  const fraction = clamp((value - min) / span, 0, 1);

  const fromPointer = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0) {
      return value;
    }
    return min + clamp((clientX - box.left) / box.width, 0, 1) * span;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowLeft: -step,
      ArrowDown: -step,
      ArrowRight: step,
      ArrowUp: step,
      PageDown: -span / 10,
      PageUp: span / 10,
    };
    if (event.key in moves) {
      event.preventDefault();
      onSeek(clamp(value + moves[event.key]!, min, max));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      onSeek(event.key === "Home" ? min : max);
    }
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={t.position}
      aria-valuemin={Number(min.toFixed(2))}
      aria-valuemax={Number(max.toFixed(2))}
      aria-valuenow={Number(value.toFixed(2))}
      aria-valuetext={formatSeconds(value, locale)}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onSeek(fromPointer(event.clientX));
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          onSeek(fromPointer(event.clientX));
        }
      }}
      onPointerUp={() => onRelease?.()}
      onPointerCancel={() => onRelease?.()}
      className="focus-visible:ring-ring/50 relative h-11 cursor-pointer touch-none rounded-full outline-none select-none focus-visible:ring-3"
    >
      <div ref={track} className="absolute inset-x-2.5 top-1/2 h-1 -translate-y-1/2">
        <div className="bg-muted absolute inset-0 rounded-full" />
        <div
          className="bg-foreground/70 absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${fraction * 100}%` }}
        />
        {marks.map((mark) => (
          <span
            key={mark.label}
            className="text-highlight absolute -top-4 -translate-x-1/2 text-[10px] leading-none font-semibold"
            style={{ left: `${clamp((mark.value - min) / span, 0, 1) * 100}%` }}
          >
            {mark.label}
            <span className="bg-highlight absolute top-3 left-1/2 h-3 w-0.5 -translate-x-1/2 rounded-full" />
          </span>
        ))}
        <span
          className="bg-foreground border-background absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow"
          style={{ left: `${fraction * 100}%` }}
        />
      </div>
    </div>
  );
}

/** Where the video is, in a corner of the picture, so the buttons fit on one row. */
export function TimeBadge({ time, duration }: { time: number; duration?: number }) {
  const { locale } = useLocale();

  return (
    <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white tabular-nums">
      {formatSeconds(time, locale)}
      {duration !== undefined && ` / ${formatSeconds(duration, locale)}`}
    </span>
  );
}

/** Frame back, play or pause, frame on; and the speed. */
export function PlayerControls({
  paused,
  rate,
  onTogglePlay,
  onStep,
  onRate,
}: {
  paused: boolean;
  rate: number;
  onTogglePlay: () => void;
  onStep: (frames: number) => void;
  onRate: (rate: number) => void;
}) {
  const t = useMessages(messages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" aria-label={t.back} onClick={() => onStep(-1)}>
          <ChevronLeft />
        </Button>
        <Button size="icon" aria-label={paused ? t.play : t.pause} onClick={onTogglePlay}>
          {paused ? <Play /> : <Pause />}
        </Button>
        <Button variant="outline" size="icon" aria-label={t.forward} onClick={() => onStep(1)}>
          <ChevronRight />
        </Button>
      </div>

      <div role="group" aria-label={t.speed} className="bg-muted flex rounded-full p-0.5">
        {RATES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={rate === option.value}
            onClick={() => onRate(option.value)}
            className={cn(
              "press h-10 min-w-12 rounded-full px-2 text-sm tabular-nums md:h-8",
              rate === option.value
                ? "bg-background text-highlight font-semibold shadow-sm"
                : "text-muted-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

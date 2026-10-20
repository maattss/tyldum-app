import { ChevronLeft, ChevronRight, MoveHorizontal, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chips } from "@/components/chips";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMessages } from "@/lib/i18n/context";
import {
  fitsBetween,
  frameAt,
  type Phases,
  type PoseFrame,
  SKELETON,
  SWING_PHASES,
  type SwingPhase,
} from "../domain/swing";
import { note, videoState } from "../lib/diagnostics";
import { phaseLabels } from "../swing-messages";

const en = {
  play: "Play",
  pause: "Pause",
  back: "One frame back",
  forward: "One frame forward",
  speed: "Speed",
  position: "Position in the video",
  phases: "Jump to a phase",
  movePhase: "Move a phase here",
};

const no: typeof en = {
  play: "Spill av",
  pause: "Pause",
  back: "Ett bilde tilbake",
  forward: "Ett bilde frem",
  speed: "Hastighet",
  position: "Posisjon i videoen",
  phases: "Hopp til en fase",
  movePhase: "Flytt en fase hit",
};

const messages = { en, no };

/** A phone films at 30 or 60 fps; a step of a 60th lands on every frame of either. */
const FRAME = 1 / 60;

const SPEEDS = [0.25, 0.5, 1] as const;

/**
 * The swing video with what a coach's app has: slow motion, a frame at a time, a scrubber
 * wide enough for a thumb, the phases a tap away, and the body's lines drawn over it once
 * the video has been read.
 */
export function SwingPlayer({
  src,
  aspect,
  frames,
  phases,
  startAt,
  onVideo,
  onMovePhase,
}: {
  src: string;
  /** Width over height; until known, a phone's portrait 9:16. */
  aspect: number | null;
  frames: PoseFrame[] | null;
  phases: Phases | null;
  /** Where the video opens, in seconds; the start if not given. */
  startAt?: number;
  /** The video element, for a page that reads frames from it. */
  onVideo?: (element: HTMLVideoElement | null) => void;
  /** With it, a phase that landed wrong can be moved to the frame showing. */
  onMovePhase?: (phase: SwingPhase, time: number) => void;
}) {
  const t = useMessages(messages);
  const phaseLabel = useMessages(phaseLabels);
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(0.5);
  // The video's own shape once it is known; until then the reading's, or a phone's 9:16.
  const [shape, setShape] = useState<number | null>(null);
  const started = useRef(false);
  const ratio = shape ?? aspect ?? 9 / 16;

  const draw = useCallback(() => {
    const element = video.current;
    const surface = canvas.current;

    if (element === null || surface === null) {
      return;
    }

    const scale = window.devicePixelRatio || 1;
    const width = surface.clientWidth * scale;
    const height = surface.clientHeight * scale;

    // Resizing a canvas clears and reallocates it; only when the size changed.
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }

    const context = surface.getContext("2d");
    const frame = frames ? frameAt(frames, element.currentTime) : null;

    context?.clearRect(0, 0, width, height);

    if (context === null || frame === null) {
      return;
    }

    // Where the picture sits in the box: the video is letterboxed (object-contain) if the
    // box's shape differs from the video's, and the landmarks are fractions of the picture.
    const fit = Math.min(
      width / Math.max(1, element.videoWidth),
      height / Math.max(1, element.videoHeight),
    );
    const pictureWidth = element.videoWidth * fit || width;
    const pictureHeight = element.videoHeight * fit || height;
    const left = (width - pictureWidth) / 2;
    const top = (height - pictureHeight) / 2;
    const x = (value: number) => left + value * pictureWidth;
    const y = (value: number) => top + value * pictureHeight;

    context.lineWidth = 3 * scale;
    context.lineCap = "round";
    context.strokeStyle = "rgba(228, 196, 111, 0.9)";

    for (const [from, to] of SKELETON) {
      const a = frame.image[from];
      const b = frame.image[to];

      if (a && b) {
        context.beginPath();
        context.moveTo(x(a.x), y(a.y));
        context.lineTo(x(b.x), y(b.y));
        context.stroke();
      }
    }

    context.fillStyle = "white";

    for (const index of [0, 15, 16]) {
      const point = frame.image[index];

      if (point) {
        context.beginPath();
        context.arc(x(point.x), y(point.y), 4 * scale, 0, Math.PI * 2);
        context.fill();
      }
    }
  }, [frames]);

  // Redraw on every frame while playing, and after each seek.
  useEffect(() => {
    const element = video.current;

    if (element === null) {
      return;
    }

    let handle = 0;
    const tick = () => {
      setTime(element.currentTime);
      draw();

      if (!element.paused) {
        handle = requestAnimationFrame(tick);
      }
    };
    const onPlay = () => {
      setPlaying(true);
      handle = requestAnimationFrame(tick);
    };
    const onPause = () => {
      setPlaying(false);
      cancelAnimationFrame(handle);
      tick();
    };
    const onMeta = () => {
      setDuration(element.duration);

      // Once, as the video loads: a redraw (new frames) re-binds this and must not jump back.
      if (startAt !== undefined && !started.current) {
        started.current = true;
        element.currentTime = startAt;
      }

      if (element.videoWidth > 0 && element.videoHeight > 0) {
        setShape(element.videoWidth / element.videoHeight);
      }
    };

    element.addEventListener("play", onPlay);
    element.addEventListener("pause", onPause);
    element.addEventListener("seeked", tick);
    element.addEventListener("loadedmetadata", onMeta);
    element.addEventListener("loadeddata", tick);
    window.addEventListener("resize", draw);

    if (element.readyState >= 1) {
      onMeta();
      tick();
    }

    return () => {
      cancelAnimationFrame(handle);
      element.removeEventListener("play", onPlay);
      element.removeEventListener("pause", onPause);
      element.removeEventListener("seeked", tick);
      element.removeEventListener("loadedmetadata", onMeta);
      element.removeEventListener("loadeddata", tick);
      window.removeEventListener("resize", draw);
    };
  }, [draw, startAt]);

  useEffect(() => {
    if (video.current) {
      video.current.playbackRate = speed;
    }
  }, [speed]);

  // A video element keeps its decoder until its source is cleared, even after it leaves
  // the page, and an iPhone has only a few: a reading stuck at 1 % (2026-10-19) was likely
  // the phone out of them. So the source goes when the player does. Only once the element
  // is out of the page: React's strict mode unmounts and mounts again in development,
  // leaving it in place, and by then the page has revoked the video's address.
  useEffect(() => {
    const element = video.current;

    return () => {
      setTimeout(() => {
        if (element && !element.isConnected) {
          element.pause();
          element.removeAttribute("src");
          element.load();
        }
      });
    };
  }, [src]);

  /** A frame back or forward from where the video is, not from the last drawn time: quick
   * taps arrive before the seek before them has finished, and were one step. */
  function step(by: number) {
    seek((video.current?.currentTime ?? time) + by);
  }

  function seek(to: number) {
    const element = video.current;

    if (element) {
      element.pause();
      element.currentTime = Math.min(Math.max(0, to), element.duration || 0);
    }
  }

  function toggle() {
    const element = video.current;

    if (element) {
      if (element.paused) {
        if (element.ended) {
          element.currentTime = 0;
        }

        element.playbackRate = speed;
        void element.play();
      } else {
        element.pause();
      }
    }
  }

  return (
    <div className="space-y-3">
      <div
        className="relative mx-auto overflow-hidden rounded-card bg-black"
        style={{ aspectRatio: ratio, width: `min(100%, calc(70svh * ${ratio}))` }}
      >
        <video
          ref={(element) => {
            video.current = element;
            onVideo?.(element);
          }}
          src={src}
          muted
          playsInline
          preload="auto"
          className="absolute inset-0 size-full object-contain"
          onClick={toggle}
          // What the phone says when the player fails, for the diagnostics log.
          onError={(event) => note("player error", videoState(event.currentTarget))}
          onStalled={(event) => note("player stalled", videoState(event.currentTarget))}
        />
        <canvas
          ref={canvas}
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full"
        />
      </div>

      {/* The timeline across the whole width, the buttons under it, as a phone's player. */}
      <input
        type="range"
        aria-label={t.position}
        min={0}
        max={duration || 1}
        step={0.001}
        value={time}
        onChange={(event) => seek(Number(event.target.value))}
        className="accent-highlight block h-11 w-full"
      />

      {/* Playing and its speed on one row: the frame steps and play on the left, the
          speed on the right. */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" aria-label={t.back} onClick={() => step(-FRAME)}>
            <ChevronLeft />
          </Button>
          <Button
            size="icon"
            className="rounded-full"
            aria-label={playing ? t.pause : t.play}
            onClick={toggle}
          >
            {playing ? <Pause /> : <Play />}
          </Button>
          <Button variant="outline" size="icon" aria-label={t.forward} onClick={() => step(FRAME)}>
            <ChevronRight />
          </Button>
        </div>
        <Chips
          label={t.speed}
          options={SPEEDS.map((value) => ({ value, label: `${value}×` }))}
          value={speed}
          onChange={setSpeed}
        />
      </div>

      {phases && (
        <div role="group" aria-label={t.phases} className="grid grid-cols-4 gap-1.5">
          {SWING_PHASES.map((phase) => (
            <Button
              key={phase}
              variant={Math.abs(time - phases[phase]) < FRAME ? "secondary" : "outline"}
              size="sm"
              onClick={() => seek(phases[phase])}
            >
              {phaseLabel[phase]}
            </Button>
          ))}
        </div>
      )}

      {phases && onMovePhase && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <MoveHorizontal />
              {t.movePhase}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {SWING_PHASES.map((phase) => (
              <DropdownMenuItem
                key={phase}
                // Only where the phases stay in order: address, top, impact, finish.
                disabled={!fitsBetween(phases, phase, time)}
                onSelect={() => onMovePhase(phase, time)}
              >
                {phaseLabel[phase]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

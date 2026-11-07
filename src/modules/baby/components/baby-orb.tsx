import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** The length the orb fills its room at: a baby at term. */
const FULL_LENGTH_CM = 51.2;

type Rgb = [number, number, number];

/** A mote in the water: where it starts (0–1 of the canvas), how big, how fast. */
type Mote = { x: number; y: number; size: number; speed: number; phase: number };

const MOTES: Mote[] = Array.from({ length: 34 }, (_, index) => {
  // A fixed spread, the same on every render, so nothing jumps between frames or pages.
  const random = (salt: number) => {
    const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };

  return {
    x: random(1),
    y: random(2),
    size: 0.5 + random(3) * 1.3,
    speed: 0.006 + random(4) * 0.014,
    phase: random(5) * Math.PI * 2,
  };
});

/**
 * The baby as light rather than a drawing: a brass orb in the water that grows with its
 * length this week (the square root keeps the first weeks visible), light moving through
 * it, specks drifting past, and the heart at its centre beating at this week's rate, each
 * beat sending a ring out through the water.
 *
 * Drawn on a canvas so it stays smooth on a phone; it only runs while on screen and the
 * page is shown, and anyone who asks for less motion (or a still one) gets a single frame.
 */
export function BabyOrb({
  lengthCm,
  heartRate = null,
  animated = false,
  className,
}: {
  lengthCm: number;
  /** Beats per minute; none draws no heartbeat. */
  heartRate?: number | null;
  animated?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) {
      return;
    }

    const growth = 0.3 + 0.7 * Math.sqrt(Math.min(lengthCm / FULL_LENGTH_CM, 1));
    const period = heartRate ? 60 / heartRate : null;
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let colours = readColours(context);
    let frame = 0;
    let visible = true;
    let start: number | null = null;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const paint = (seconds: number) => {
      const { width, height } = canvas.getBoundingClientRect();
      draw(context, width, height, seconds, growth, period, colours);
    };

    const running = () => animated && visible && !document.hidden && !lessMotion.matches;

    const tick = (now: number) => {
      start ??= now;
      paint((now - start) / 1000);
      frame = running() ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      if (running() && frame === 0) {
        frame = requestAnimationFrame(tick);
      } else if (!running()) {
        cancelAnimationFrame(frame);
        frame = 0;
        // A still frame with the beat at rest, light and specks where they are.
        paint(2.5);
      }
    };

    resize();
    paint(2.5);
    wake();

    const sizeObserver = new ResizeObserver(() => {
      resize();
      paint(2.5);
    });
    sizeObserver.observe(canvas);

    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      wake();
    });
    viewObserver.observe(canvas);

    // The theme can change while the page is open: read the brass again.
    const themeObserver = new MutationObserver(() => {
      colours = readColours(context);
      paint(2.5);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });

    document.addEventListener("visibilitychange", wake);
    lessMotion.addEventListener("change", wake);

    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      viewObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", wake);
      lessMotion.removeEventListener("change", wake);
    };
  }, [lengthCm, heartRate, animated]);

  return <canvas ref={canvasRef} aria-hidden className={cn("block shrink-0", className)} />;
}

type Colours = { brass: Rgb; dark: boolean };

/** The theme's brass and whether the page is dark, read from the CSS tokens. */
function readColours(context: CanvasRenderingContext2D): Colours {
  const styles = getComputedStyle(document.documentElement);

  return {
    brass: toRgb(context, styles.getPropertyValue("--highlight").trim() || "#c9a758"),
    dark: luminance(toRgb(context, styles.getPropertyValue("--background").trim() || "#000")) < 0.4,
  };
}

/** Any CSS colour as RGB: the canvas normalises what it is given to #rrggbb. */
function toRgb(context: CanvasRenderingContext2D, colour: string): Rgb {
  context.fillStyle = "#000";
  context.fillStyle = colour;
  const hex = String(context.fillStyle);
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);

  return match
    ? [parseInt(match[1]!, 16), parseInt(match[2]!, 16), parseInt(match[3]!, 16)]
    : [201, 167, 88];
}

function luminance([red, green, blue]: Rgb) {
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
}

function rgba([red, green, blue]: Rgb, alpha: number) {
  return `rgba(${red}, ${green}, ${blue}, ${Math.max(0, Math.min(alpha, 1))})`;
}

/** Brass lifted towards white, for the lit side of the orb. */
function lift([red, green, blue]: Rgb, amount: number): Rgb {
  return [red + (255 - red) * amount, green + (255 - green) * amount, blue + (255 - blue) * amount];
}

/**
 * How strong the beat is, 0 to 1, at a time within a beat: a sharp "lub" and a softer
 * "dub" just after it, as a heart sounds.
 */
function beatAt(phase: number) {
  const pulse = (at: number, width: number) => Math.exp(-(((phase - at) / width) ** 2));

  return Math.min(1, pulse(0.08, 0.06) + 0.55 * pulse(0.3, 0.07));
}

function draw(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  seconds: number,
  growth: number,
  period: number | null,
  { brass, dark }: Colours,
) {
  const size = Math.min(width, height);
  const room = size * 0.34;
  const beat = period ? beatAt((seconds % period) / period) : 0;
  const radius = room * growth * (1 + 0.035 * beat);
  // It drifts a little in the water.
  const x = width / 2 + Math.sin(seconds * 0.45) * size * 0.012;
  const y = height / 2 + Math.cos(seconds * 0.33) * size * 0.016;
  const strength = dark ? 1 : 1.35;

  context.clearRect(0, 0, width, height);

  // The glow around it, brighter on the beat.
  // Both stay inside the canvas, so its edge never shows as a square.
  const reach = size * 0.48;
  const glow = context.createRadialGradient(x, y, radius * 0.6, x, y, reach);
  glow.addColorStop(0, rgba(brass, (0.22 + 0.1 * beat) * strength));
  glow.addColorStop(0.45, rgba(brass, 0.06 * strength));
  glow.addColorStop(1, rgba(brass, 0));
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  // Rings through the water, one sent out by each beat, fading as they spread.
  if (period) {
    const lifetime = 2.4;
    const newest = Math.floor(seconds / period);

    for (let beatIndex = newest; beatIndex >= 0; beatIndex--) {
      const age = seconds - beatIndex * period - period * 0.08;

      if (age > lifetime) {
        break;
      }
      if (age < 0) {
        continue;
      }

      const progress = age / lifetime;
      const eased = 1 - (1 - progress) ** 2.2;
      context.beginPath();
      context.arc(x, y, radius * 1.02 + (reach - radius * 1.02) * eased, 0, Math.PI * 2);
      context.strokeStyle = rgba(brass, 0.32 * (1 - progress) ** 1.6 * strength);
      context.lineWidth = Math.max(0.6, size * 0.006 * (1 - progress));
      context.stroke();
    }
  }

  // The orb: lit from the top left, deeper at the far edge.
  const body = context.createRadialGradient(
    x - radius * 0.35,
    y - radius * 0.4,
    radius * 0.05,
    x,
    y,
    radius,
  );
  body.addColorStop(0, rgba(lift(brass, 0.55), 0.95));
  body.addColorStop(0.35, rgba(brass, 0.75));
  body.addColorStop(0.8, rgba(brass, 0.38));
  body.addColorStop(1, rgba(brass, 0.22));
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = body;
  context.fill();

  // Light moving through it.
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.clip();
  for (let index = 0; index < 4; index++) {
    const angle = seconds * (0.21 + index * 0.07) + index * 1.7;
    const blobX = x + Math.cos(angle) * radius * 0.45;
    const blobY = y + Math.sin(angle * 1.3) * radius * 0.4;
    const light = context.createRadialGradient(blobX, blobY, 0, blobX, blobY, radius * 0.75);
    light.addColorStop(0, rgba(lift(brass, 0.7), 0.22));
    light.addColorStop(1, rgba(lift(brass, 0.7), 0));
    context.fillStyle = light;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.restore();

  // The rim, and a soft highlight where the light falls on it.
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.strokeStyle = rgba(lift(brass, 0.3), 0.55);
  context.lineWidth = Math.max(0.75, size * 0.004);
  context.stroke();

  const shine = context.createRadialGradient(
    x - radius * 0.42,
    y - radius * 0.48,
    0,
    x - radius * 0.42,
    y - radius * 0.48,
    radius * 0.42,
  );
  shine.addColorStop(0, "rgba(255, 255, 255, 0.45)");
  shine.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = shine;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();

  // The heart at its centre.
  if (period) {
    const heart = radius * (0.1 + 0.06 * beat);
    const core = context.createRadialGradient(x, y, 0, x, y, heart * 2.6);
    core.addColorStop(0, `rgba(255, 250, 235, ${0.55 + 0.45 * beat})`);
    core.addColorStop(0.35, rgba(lift(brass, 0.5), 0.35 + 0.4 * beat));
    core.addColorStop(1, rgba(brass, 0));
    context.fillStyle = core;
    context.beginPath();
    context.arc(x, y, heart * 2.6, 0, Math.PI * 2);
    context.fill();
  }

  // Specks drifting up through the water, twinkling.
  for (const mote of MOTES) {
    const rise = (mote.y - seconds * mote.speed) % 1;
    const moteY = (rise < 0 ? rise + 1 : rise) * height;
    const moteX = mote.x * width + Math.sin(seconds * 0.6 + mote.phase) * size * 0.015;
    // Fade in at the bottom and out at the top, so none pops in or out.
    const edge = Math.min(moteY / height, 1 - moteY / height) * 5;
    const twinkle = 0.5 + 0.5 * Math.sin(seconds * 1.3 + mote.phase * 3);
    context.beginPath();
    context.arc(moteX, moteY, mote.size, 0, Math.PI * 2);
    context.fillStyle = rgba(lift(brass, 0.3), Math.min(edge, 1) * (0.15 + 0.35 * twinkle));
    context.fill();
  }
}

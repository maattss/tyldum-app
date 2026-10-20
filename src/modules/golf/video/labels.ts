import { intlLocale, type Locale, type Localized } from "../../../lib/i18n/locale.js";
import { formatSeconds, type SwingPhase, type Tool } from "./geometry";
import type { CameraAngle, SwingVideo } from "./store";

export const PHASE_LABELS: Record<SwingPhase, Localized> = {
  address: { en: "Address", no: "Adresse" },
  top: { en: "Top", no: "Topp" },
  impact: { en: "Impact", no: "Treff" },
  finish: { en: "Finish", no: "Finish" },
};

/** A letter or two for the tick on the timeline. */
export const PHASE_INITIALS: Record<SwingPhase, Localized> = {
  address: { en: "A", no: "A" },
  top: { en: "T", no: "Tp" },
  impact: { en: "I", no: "Tr" },
  finish: { en: "F", no: "F" },
};

export const ANGLE_LABELS: Record<CameraAngle, Localized> = {
  "face-on": { en: "Face-on", no: "Forfra" },
  "down-the-line": { en: "Down the line", no: "Bakfra" },
};

export const TOOL_LABELS: Record<Tool, Localized> = {
  line: { en: "Line", no: "Linje" },
  angle: { en: "Angle", no: "Vinkel" },
  circle: { en: "Circle", no: "Sirkel" },
  box: { en: "Head", no: "Hode" },
  plane: { en: "Plane", no: "Plan" },
};

/** What each tool is for and how to draw it, under the tools while one is chosen. */
export const TOOL_HINTS: Record<Tool, Localized> = {
  line: {
    en: "Drag from one end to the other: the spine, the shaft, the lead arm.",
    no: "Dra fra den ene enden til den andre: ryggen, skaftet, venstrearmen.",
  },
  angle: {
    en: "Drag from the vertex along one arm, then drag again for the other.",
    no: "Dra fra toppunktet langs den ene armen, og dra igjen for den andre.",
  },
  circle: {
    en: "Drag from the centre out: the ball, the hips.",
    no: "Dra fra midten og ut: ballen, hoftene.",
  },
  box: {
    en: "Draw a box around the head at address and step on to see it move.",
    no: "Tegn en boks rundt hodet ved adresse og gå videre for å se det flytte seg.",
  },
  plane: {
    en: "Two points on the shaft at address; the line runs across the whole picture.",
    no: "To punkter på skaftet ved adresse; linjen går over hele bildet.",
  },
};

/** When, from where and how long: "20 Oct 14:05 · Down the line · 3.20 s". */
export function describe(swing: SwingVideo, locale: Locale): string {
  const when = new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(swing.createdAt));
  return [
    when,
    swing.angle && ANGLE_LABELS[swing.angle][locale],
    swing.duration !== null && formatSeconds(swing.duration, locale),
  ]
    .filter(Boolean)
    .join(" · ");
}

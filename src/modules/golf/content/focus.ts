import type { Localized } from "../../../lib/i18n/locale.js";

/** One thing Mats is working on, from what he has seen in his own swing. */
export type FocusPoint = {
  id: string;
  name: Localized;
  /** The one thing to think about, short enough to remember on the tee. */
  cue: Localized;
  /** Drill ids, most useful first. */
  drills: string[];
};

/**
 * Mats's own diagnosis (handicap 15, autumn 2026): a slice, inconsistent contact and poor
 * feel for putting distance. From his notes and a video in August.
 */
export const FOCUS_POINTS: FocusPoint[] = [
  {
    id: "grip",
    name: { en: "Lead hand in the fingers", no: "Fremste hånd i fingrene" },
    // The lead-hand grip keeps sliding into the palm, again and again.
    cue: {
      en: "Look down before every full shot: two to three knuckles.",
      no: "Se ned før hvert fulle slag: to til tre knoker.",
    },
    drills: ["grip-before-round", "grip-check"],
  },
  {
    id: "posture",
    name: { en: "Posture to the top", no: "Holdningen helt til toppen" },
    // Video in August: the posture is lost in the backswing.
    cue: {
      en: "Chest over the ball to the top; turn, do not stand up.",
      no: "Brystet over ballen til toppen; roter, ikke reis deg.",
    },
    drills: ["posture-hold", "foot-spray"],
  },
  {
    id: "chest",
    name: { en: "Turn the chest", no: "Roter brystet" },
    // Video in August: an arm-driven swing with too little chest rotation.
    cue: {
      en: "The chest moves the club; the arms come along.",
      no: "Brystet flytter køllen; armene følger med.",
    },
    drills: ["chest-turn", "pump-drill"],
  },
  {
    id: "putting-distance",
    name: { en: "Putting distance", no: "Lengde på puttene" },
    // Poor feel for distance on the greens; too many three-putts.
    cue: {
      en: "Speed first: every long putt finishes within a metre.",
      no: "Fart først: hver lange putt stopper innenfor en meter.",
    },
    drills: ["ladder-putting", "lag-zone"],
  },
];

import type { SwingMeasurements, SwingPhase, SwingSign } from "./domain/swing";

/** Copy the swing pages share: the phases, the measurements and the signs. */

export const phaseLabels: { en: Record<SwingPhase, string>; no: Record<SwingPhase, string> } = {
  en: { address: "Address", top: "Top", impact: "Impact", finish: "Finish" },
  no: { address: "Adresse", top: "Topp", impact: "Treff", finish: "Finish" },
};

type MeasurementCopy = { label: string; unit: "°" | "cm"; hint: string };

const measurementsEn: Record<keyof SwingMeasurements, MeasurementCopy> = {
  spineAtAddress: {
    label: "Spine angle at address",
    unit: "°",
    hint: "How far you bend forward from the hips, hips to shoulders against upright.",
  },
  spineAtImpact: {
    label: "Spine angle at impact",
    unit: "°",
    hint: "The same at impact. Losing 5° or more means standing up through the ball.",
  },
  earlyExtension: {
    label: "Hips toward the ball",
    unit: "cm",
    hint: "How far the hips move toward the ball from address to impact. More than 5 cm is early extension.",
  },
  headToTop: {
    label: "Head movement to the top",
    unit: "cm",
    hint: "How far the head moves in the backswing. A little is fine; a lot is a sway.",
  },
  headToImpact: {
    label: "Head movement to impact",
    unit: "cm",
    hint: "How far the head has moved at impact. More than 10 cm makes contact hard to repeat.",
  },
  handsOutside: {
    label: "Hands outside on the way down",
    unit: "cm",
    hint: "Between shoulder and hip height, how much further from you the hands come down than they went up. More than 8 cm is over the top, the slice's most common cause.",
  },
};

const measurementsNo: typeof measurementsEn = {
  spineAtAddress: {
    label: "Ryggvinkel ved adresse",
    unit: "°",
    hint: "Hvor mye du bøyer deg frem fra hoftene, hofter til skuldre mot loddrett.",
  },
  spineAtImpact: {
    label: "Ryggvinkel ved treff",
    unit: "°",
    hint: "Det samme i treffet. Mister du 5° eller mer, reiser du deg gjennom ballen.",
  },
  earlyExtension: {
    label: "Hofter mot ballen",
    unit: "cm",
    hint: "Hvor langt hoftene beveger seg mot ballen fra adresse til treff. Mer enn 5 cm er early extension.",
  },
  headToTop: {
    label: "Hodebevegelse til toppen",
    unit: "cm",
    hint: "Hvor langt hodet flytter seg i baksvingen. Litt er greit; mye er en sway.",
  },
  headToImpact: {
    label: "Hodebevegelse til treff",
    unit: "cm",
    hint: "Hvor langt hodet har flyttet seg i treffet. Mer enn 10 cm gjør treffet vanskelig å gjenta.",
  },
  handsOutside: {
    label: "Hender utenfor på vei ned",
    unit: "cm",
    hint: "Mellom skulder- og hoftehøyde: hvor mye lenger fra deg hendene kommer ned enn de gikk opp. Mer enn 8 cm er over the top, slicens vanligste årsak.",
  },
};

export const measurementCopy = { en: measurementsEn, no: measurementsNo };

const signsEn: Record<SwingSign["id"], string> = {
  over_the_top: "Over the top: the hands come down outside the way they went up.",
  early_extension: "Early extension: the hips move toward the ball before impact.",
  posture_lost: "Standing up: the spine angle is lost through impact.",
  head_moves: "The head moves a lot before impact.",
};

const signsNo: typeof signsEn = {
  over_the_top: "Over the top: hendene kommer ned utenfor der de gikk opp.",
  early_extension: "Early extension: hoftene går mot ballen før treffet.",
  posture_lost: "Reiser deg: ryggvinkelen forsvinner gjennom treffet.",
  head_moves: "Hodet flytter seg mye før treffet.",
};

export const signCopy = { en: signsEn, no: signsNo };

/** The signs' names, for a list of saved swings. */
export const signNames = {
  en: {
    over_the_top: "Over the top",
    early_extension: "Early extension",
    posture_lost: "Standing up",
    head_moves: "Head moves",
  } satisfies Record<SwingSign["id"], string>,
  no: {
    over_the_top: "Over the top",
    early_extension: "Early extension",
    posture_lost: "Reiser seg",
    head_moves: "Hodet flytter seg",
  } satisfies Record<SwingSign["id"], string>,
};

export const limitsCopy = {
  en: "These are signs from the body's outline, not launch-monitor numbers. Video cannot see the club face or the club's true path, the body's turn needs a depth one camera cannot give, and each landmark wobbles by a centimetre or two. Film the same way each time to compare swings.",
  no: "Dette er tegn fra kroppens omriss, ikke tall fra en launch monitor. Video ser verken køllebladet eller køllens faktiske bane, kroppens rotasjon krever dybde ett kamera ikke gir, og hvert punkt varierer med en centimeter eller to. Film på samme måte hver gang for å sammenligne svinger.",
};

import type { Localized } from "../../../lib/i18n/locale.js";

/** One part of a practice session. */
export type PracticeBlock = {
  minutes: number;
  name: Localized;
  /** How to do it, variably: what changes from ball to ball. */
  how: Localized;
  /** Drill ids from the library; empty when the block is a game of its own. */
  drills: string[];
  /** Only when there is time for the longer session. */
  extra?: boolean;
};

/** A practice session Mats can go to with a plan: putting, range, short game, simulator. */
export type PracticeTemplate = {
  id: string;
  name: Localized;
  /** Without the extra blocks, and with them. */
  minutes: { min: number; max: number };
  intro: Localized;
  blocks: PracticeBlock[];
  /** What to read off the screen or the ball, for the simulator. */
  watch?: Localized<string[]>;
};

/**
 * Mats's four sessions. He prefers variable practice to blocked: a new club, target or
 * distance for nearly every ball, and the course's routine where it fits. When time is
 * short, putting and the short game come first.
 */
export const PRACTICE_TEMPLATES: PracticeTemplate[] = [
  {
    id: "putting",
    name: { en: "Putting", no: "Putting" },
    minutes: { min: 20, max: 20 },
    intro: {
      en: "Mostly distance, since that is where the three-putts come from. A new hole or length for every ball.",
      no: "Mest lengde, siden det er der treputtene kommer fra. Nytt hull eller ny lengde for hver ball.",
    },
    blocks: [
      {
        minutes: 5,
        name: { en: "Start line", no: "Startlinje" },
        how: {
          en: "Putts from 1.5 m through the gate, a different hole each time.",
          no: "Putter fra 1,5 m gjennom porten, et nytt hull hver gang.",
        },
        drills: ["gate-putting"],
      },
      {
        minutes: 10,
        name: { en: "Distance", no: "Lengde" },
        how: {
          en: "One ball to each length, then a long one to the one-metre zone; never the same length twice in a row.",
          no: "Én ball til hver lengde, så en lang til énmeterssonen; aldri samme lengde to ganger på rad.",
        },
        drills: ["ladder-putting", "lag-zone"],
      },
      {
        minutes: 5,
        name: { en: "Finish holing out", no: "Avslutt med å sette dem" },
        how: {
          en: "Around the clock from 1 m, so the session ends with balls dropping.",
          no: "Rundt klokken fra 1 m, så økten slutter med baller i hullet.",
        },
        drills: ["around-the-clock"],
      },
    ],
  },
  {
    id: "range",
    name: { en: "Range", no: "Range" },
    minutes: { min: 45, max: 60 },
    intro: {
      en: "The focus points first, with few balls and full attention; then play the course in your head.",
      no: "Fokuspunktene først, med få baller og full oppmerksomhet; spill så banen i hodet.",
    },
    blocks: [
      {
        minutes: 5,
        name: { en: "Grip and warm-up", no: "Grep og oppvarming" },
        how: {
          en: "The grip ten times without a ball, then half swings with a wedge, checking the grip before each.",
          no: "Grepet ti ganger uten ball, så halve svinger med wedge, med grepsjekk før hver.",
        },
        drills: ["grip-before-round"],
      },
      {
        minutes: 10,
        name: { en: "Turn and posture", no: "Rotasjon og holdning" },
        how: {
          en: "Two rehearsals, then one ball with a 7-iron, half to three-quarter swings. Alternate the two drills.",
          no: "To prøvesvinger, så én ball med 7-jern, halve til trekvarts svinger. Veksle mellom de to drillene.",
        },
        drills: ["chest-turn", "posture-hold"],
      },
      {
        minutes: 10,
        name: { en: "Strike", no: "Treff" },
        how: {
          en: "Foot spray on the face; guess the strike before you look. A new club every three balls.",
          no: "Fotspray på bladet; gjett treffet før du ser. Ny kølle hver tredje ball.",
        },
        drills: ["foot-spray"],
      },
      {
        minutes: 15,
        name: { en: "Play the course", no: "Spill banen" },
        how: {
          en: "Play holes you know: driver, then the iron you would have in, then a wedge. Full routine and a small target for every ball, never the same club twice in a row.",
          no: "Spill hull du kjenner: driver, så jernet du ville hatt inn, så en wedge. Full rutine og et lite mål for hver ball, aldri samme kølle to ganger på rad.",
        },
        drills: ["pre-shot-routine", "small-target"],
      },
      {
        minutes: 5,
        name: { en: "Wedge distances", no: "Wedgelengder" },
        how: {
          en: "50° and 56° to three different flags, a new one every ball.",
          no: "50° og 56° mot tre forskjellige flagg, nytt for hver ball.",
        },
        drills: ["clock-pitch"],
      },
      {
        minutes: 15,
        name: { en: "Driver", no: "Driver" },
        how: {
          en: "Driver against the slice: a headcover outside the ball, then alternate driver and 5-wood to a fairway you pick.",
          no: "Driver mot slicen: hodetrekk utenfor ballen, så veksle mellom driver og 5-tre mot en fairway du velger.",
        },
        drills: ["headcover-outside", "chest-turn"],
        extra: true,
      },
    ],
  },
  {
    id: "short-game",
    name: { en: "Short game", no: "Kortspill" },
    minutes: { min: 30, max: 30 },
    intro: {
      en: "Touch around the green. Change the lie, the club and the target all the time.",
      no: "Følelse rundt greenen. Bytt leie, kølle og mål hele tiden.",
    },
    blocks: [
      {
        minutes: 8,
        name: { en: "Landing spot", no: "Landingspunkt" },
        how: {
          en: "Pick the spot, then the club: 50°, 56° and a 9-iron to the same flag.",
          no: "Velg punktet, så køllen: 50°, 56° og 9-jern mot samme flagg.",
        },
        drills: ["landing-spot"],
      },
      {
        minutes: 8,
        name: { en: "Chipping ladder", no: "Chippestige" },
        how: {
          en: "Up and back the ladder; a miss sends you back a step.",
          no: "Opp og ned stigen; en bom sender deg et trinn tilbake.",
        },
        drills: ["chip-ladder"],
      },
      {
        minutes: 8,
        name: { en: "Pitching by the clock", no: "Pitching etter klokken" },
        how: {
          en: "Three backswing lengths with both wedges; one ball each, then switch.",
          no: "Tre lengder på baksvingen med begge wedgene; én ball hver, så bytt.",
        },
        drills: ["clock-pitch"],
      },
      {
        minutes: 6,
        name: { en: "Up and down", no: "Opp og ned" },
        how: {
          en: "Throw a ball somewhere new around the green, chip it and hole out. Count how many of ten take two shots or fewer.",
          no: "Kast en ball et nytt sted rundt greenen, chip den og putt ut. Tell hvor mange av ti som går på to slag eller færre.",
        },
        drills: [],
      },
    ],
  },
  {
    id: "simulator",
    name: { en: "Simulator", no: "Simulator" },
    minutes: { min: 45, max: 60 },
    intro: {
      en: "The winter's swing work, with numbers to check it. One thing at a time, and look at the numbers after every ball.",
      no: "Vinterens svingarbeid, med tall som sjekker det. Én ting om gangen, og se på tallene etter hver ball.",
    },
    blocks: [
      {
        minutes: 10,
        name: { en: "Warm-up", no: "Oppvarming" },
        how: {
          en: "Wedge to 7-iron, half swings, the grip checked before every ball.",
          no: "Wedge til 7-jern, halve svinger, grepet sjekket før hver ball.",
        },
        drills: ["grip-before-round", "chest-turn"],
      },
      {
        minutes: 15,
        name: { en: "One focus point, with numbers", no: "Ett fokuspunkt, med tall" },
        how: {
          en: "7-iron, one rehearsal per ball on the focus point of the day (posture or chest). Watch face to path and the strike, not the distance.",
          no: "7-jern, én prøvesving per ball på dagens fokuspunkt (holdning eller bryst). Se på face to path og treffet, ikke lengden.",
        },
        drills: ["posture-hold", "chest-turn"],
      },
      {
        minutes: 10,
        name: { en: "Distance spread", no: "Spredning i lengde" },
        how: {
          en: "Five balls each with the 7-iron, the 4-hybrid, the 5-wood and the driver. Compare the average carry with the bag, and note how far apart the five land.",
          no: "Fem baller hver med 7-jern, 4-hybrid, 5-tre og driver. Sammenlign snittet i carry med bagen, og noter hvor langt fra hverandre de fem lander.",
        },
        drills: [],
      },
      {
        minutes: 10,
        name: { en: "Play holes", no: "Spill hull" },
        how: {
          en: "Three or four holes on a course you know, with the full routine and no mulligans.",
          no: "Tre eller fire hull på en bane du kjenner, med full rutine og uten mulligans.",
        },
        drills: ["pre-shot-routine"],
      },
      {
        minutes: 15,
        name: { en: "Test a 7- or 9-wood", no: "Test et 7- eller 9-tre" },
        how: {
          en: "If the simulator has one: five balls each, against the 4-hybrid and the 5-wood. Does it fill the gap between 175 and 195 m, and is it easier to hit?",
          no: "Hvis simulatoren har et: fem baller hver, mot 4-hybriden og 5-treet. Fyller det hullet mellom 175 og 195 m, og er det lettere å treffe?",
        },
        drills: [],
        extra: true,
      },
    ],
    watch: {
      en: [
        "Face to path: positive is the face open to the path, which is the slice. Aim for close to zero.",
        "Club path: negative is out to in, over the top.",
        "Strike: where on the face, and smash factor (ball speed ÷ club speed).",
        "Carry spread: how far apart five balls with the same club land.",
      ],
      no: [
        "Face to path: positivt betyr bladet åpent mot banen, altså slicen. Sikt mot nær null.",
        "Club path: negativt er utenfra og inn, over toppen.",
        "Treff: hvor på bladet, og smash factor (ballfart ÷ køllefart).",
        "Spredning i carry: hvor langt fra hverandre fem baller med samme kølle lander.",
      ],
    },
  },
];

import type { Localized } from "@/lib/i18n/context";

/**
 * How the mother may feel, from a pregnancy week (completed weeks + 1) until the next
 * entry. What is common, not what every pregnancy is like, so the text says "many".
 *
 * From NHI's week-by-week overview for the mother (nhi.no/graviditetsorakelet), its page
 * on morning sickness, Helsedirektoratet's sick-leave guidance on nausea and tiredness in
 * pregnancy (nausea in about 90 % of pregnancies, mostly the first trimester), and NHS
 * trusts' first-trimester pages.
 */
export const MOTHER: { from: number; text: Localized }[] = [
  {
    from: 4,
    text: {
      en: "Her period is late. Many already feel tired, with tender breasts, before they know.",
      no: "Mensen uteblir. Mange er allerede slitne og har ømme bryster før de vet det.",
    },
  },
  {
    from: 6,
    text: {
      en: "Nausea usually starts in weeks 4–6, and nine in ten get it to some degree. Not only in the morning: for many it lasts all day, with tiredness and a need for more sleep.",
      no: "Kvalmen starter som regel i uke 4–6, og ni av ti får den i en eller annen grad. Ikke bare om morgenen: for mange varer den hele dagen, sammen med tretthet og behov for mer søvn.",
    },
  },
  {
    from: 9,
    text: {
      en: "For many the nausea is at its worst around now, weeks 9–10. Then it eases, and for most it is gone between weeks 12 and 15.",
      no: "For mange er kvalmen på sitt verste nå, rundt uke 9–10. Så avtar den, og hos de fleste er den borte mellom uke 12 og 15.",
    },
  },
  {
    from: 12,
    text: {
      en: "The nausea is easing for most, and the tiredness with it. How she feels can still change from day to day.",
      no: "Kvalmen gir seg for de fleste nå, og trettheten med den. Formen kan fortsatt variere fra dag til dag.",
    },
  },
  {
    from: 15,
    text: {
      en: "The second trimester is often the easiest: many have more energy, and the bump begins to show.",
      no: "Andre trimester er ofte den letteste: mange får mer energi, og magen begynner å synes.",
    },
  },
  {
    from: 18,
    text: {
      en: "Those who have given birth before may now feel the baby move; first-time mothers often around week 20, or a little later. At first it feels like bubbles or flutters.",
      no: "De som har født før kan nå kjenne liv; førstegangsfødende ofte rundt uke 20, eller litt senere. Først kjennes det som bobler eller flagring.",
    },
  },
  {
    from: 21,
    text: {
      en: "Common now: heartburn, leg cramps, back pain, constipation and some dizziness. The kicks are getting stronger.",
      no: "Vanlig nå: halsbrann, leggkramper, ryggsmerter, forstoppelse og litt svimmelhet. Sparkene blir kraftigere.",
    },
  },
  {
    from: 28,
    text: {
      en: "The third trimester: heavier and more tired again. The belly may tighten now and then, irregular and painless (Braxton Hicks); painful or regular ones are a reason to call the midwife.",
      no: "Tredje trimester: tyngre og mer sliten igjen. Magen kan stramme seg innimellom, uregelmessig og uten smerte (kynnere); blir de vonde eller regelmessige, ring jordmor.",
    },
  },
  {
    from: 34,
    text: {
      en: "The womb presses up under the ribs, so she may get out of breath sooner and sleep worse, and needs the toilet often.",
      no: "Livmoren presser opp under ribbeina, så hun kan bli fortere andpusten og sove dårligere, og må ofte på do.",
    },
  },
  {
    from: 38,
    text: {
      en: "Towards the end the baby's head often settles into the pelvis: breathing gets easier, the pressure downwards heavier, and the Braxton Hicks more frequent.",
      no: "Mot slutten går hodet ofte ned i bekkenet: pusten blir lettere, trykket nedover tyngre og kynnerne hyppigere.",
    },
  },
];

/** The text for a pregnancy week; none before week 4. */
export function motherForWeek(pregnancyWeek: number): Localized | null {
  let found: Localized | null = null;

  for (const entry of MOTHER) {
    if (pregnancyWeek >= entry.from) {
      found = entry.text;
    }
  }

  return found;
}

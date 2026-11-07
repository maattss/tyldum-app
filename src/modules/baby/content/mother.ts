import type { Localized } from "@/lib/i18n/context";

/**
 * How the mother may feel, from a pregnancy week (completed weeks + 1) until the next
 * entry. What is common, not what every pregnancy is like, so the text says "many".
 *
 * In our own words, checked against NHI's week-by-week overview for the mother
 * (nhi.no/graviditetsorakelet/ukeoversikt-mor, 2026-11-07) and its page on morning
 * sickness, Helsedirektoratet's sick-leave guidance on nausea and tiredness in pregnancy
 * (nausea in about 90 % of pregnancies, mostly the first trimester), and NHS trusts'
 * first-trimester pages. NHI's text is not to be copied, so none of it is quoted here.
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
      en: "For many the nausea is at its worst around now, weeks 9–10, then eases; for most it is gone between weeks 12 and 15. The growing womb presses on the bladder, so more trips to the toilet.",
      no: "For mange er kvalmen på sitt verste nå, rundt uke 9–10, før den avtar; hos de fleste er den borte mellom uke 12 og 15. Livmoren som vokser trykker på blæren, så det blir flere turer på do.",
    },
  },
  {
    from: 12,
    text: {
      en: "The nausea is easing for most, and the tiredness with it. The womb rises out of the pelvis, so the pressure on the bladder eases too.",
      no: "Kvalmen gir seg for de fleste nå, og trettheten med den. Livmoren stiger opp av bekkenet, så trykket på blæren letter også.",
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
      en: "Common now: heartburn, leg cramps, back pain, constipation and some dizziness. A faster metabolism can make her feel warm, and stitches along the sides of the womb are normal.",
      no: "Vanlig nå: halsbrann, leggkramper, ryggsmerter, forstoppelse og litt svimmelhet. Raskere stoffskifte kan gjøre henne varm, og stikk langs sidene av livmoren er normalt.",
    },
  },
  {
    from: 28,
    text: {
      en: "The third trimester: heavier, with aches in the back and legs, and less room for the lungs. The belly may tighten now and then, irregularly (Braxton Hicks), practice for labour; regular or painful ones are a reason to call the midwife.",
      no: "Tredje trimester: tyngre, med vondt i rygg og bein, og mindre plass til lungene. Magen kan stramme seg innimellom, uregelmessig (kynnere), som en opptrening til rier; blir de regelmessige eller vonde, ring jordmor.",
    },
  },
  {
    from: 34,
    text: {
      en: "The womb is at its highest, up under the ribs: she gets out of breath sooner and may sleep worse. It eases when the baby settles down into the pelvis.",
      no: "Livmoren er på sitt høyeste, opp under ribbeina: hun blir fortere andpusten og kan sove dårligere. Det letter når babyen siger ned i bekkenet.",
    },
  },
  {
    from: 38,
    text: {
      en: "With the baby lower in the pelvis, breathing is easier and the pressure downwards heavier. Giving birth anywhere between weeks 38 and 42 is normal.",
      no: "Med babyen lenger ned i bekkenet blir pusten lettere og trykket nedover tyngre. Det er normalt å føde når som helst mellom uke 38 og 42.",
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

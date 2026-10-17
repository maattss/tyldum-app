import type { Localized } from "@/lib/i18n/context";

export type Size = {
  /** As big as … */
  like: Localized;
  /** About, in centimetres: crown to rump until week 20, crown to heel from then on. */
  lengthCm: number;
  /** About, in grams; none while it is too little to weigh. */
  weightG: number | null;
};

/**
 * How big the baby is in each pregnancy week (completed weeks + 1), with something the
 * same size to picture. Rough averages from the usual week-by-week tables: every baby is
 * its own size, so the page says "about".
 */
export const SIZES: Record<number, Size> = {
  4: { like: { en: "a poppy seed", no: "et valmuefrø" }, lengthCm: 0.1, weightG: null },
  5: { like: { en: "a sesame seed", no: "et sesamfrø" }, lengthCm: 0.2, weightG: null },
  6: { like: { en: "a lentil", no: "en linse" }, lengthCm: 0.5, weightG: null },
  7: { like: { en: "a blueberry", no: "et blåbær" }, lengthCm: 1, weightG: null },
  8: { like: { en: "a raspberry", no: "et bringebær" }, lengthCm: 1.6, weightG: 1 },
  9: { like: { en: "a grape", no: "en drue" }, lengthCm: 2.3, weightG: 2 },
  10: { like: { en: "a strawberry", no: "et jordbær" }, lengthCm: 3.1, weightG: 4 },
  11: { like: { en: "a fig", no: "en fiken" }, lengthCm: 4.1, weightG: 7 },
  12: { like: { en: "a lime", no: "en lime" }, lengthCm: 5.4, weightG: 14 },
  13: { like: { en: "a plum", no: "en plomme" }, lengthCm: 7.4, weightG: 23 },
  14: { like: { en: "a lemon", no: "en sitron" }, lengthCm: 8.7, weightG: 43 },
  15: { like: { en: "an apple", no: "et eple" }, lengthCm: 10.1, weightG: 70 },
  16: { like: { en: "an avocado", no: "en avokado" }, lengthCm: 11.6, weightG: 100 },
  17: { like: { en: "a pomegranate", no: "et granateple" }, lengthCm: 13, weightG: 140 },
  18: { like: { en: "a bell pepper", no: "en paprika" }, lengthCm: 14.2, weightG: 190 },
  19: { like: { en: "a mango", no: "en mango" }, lengthCm: 15.3, weightG: 240 },
  20: { like: { en: "a banana", no: "en banan" }, lengthCm: 25.6, weightG: 300 },
  21: { like: { en: "a carrot", no: "en gulrot" }, lengthCm: 26.7, weightG: 360 },
  22: { like: { en: "a papaya", no: "en papaya" }, lengthCm: 27.8, weightG: 430 },
  23: { like: { en: "a grapefruit", no: "en grapefrukt" }, lengthCm: 28.9, weightG: 500 },
  24: { like: { en: "an ear of corn", no: "en maiskolbe" }, lengthCm: 30, weightG: 600 },
  25: { like: { en: "a cauliflower", no: "en blomkål" }, lengthCm: 34.6, weightG: 660 },
  26: { like: { en: "a head of lettuce", no: "et salathode" }, lengthCm: 35.6, weightG: 760 },
  27: { like: { en: "a head of broccoli", no: "en brokkoli" }, lengthCm: 36.6, weightG: 875 },
  28: { like: { en: "an aubergine", no: "en aubergine" }, lengthCm: 37.6, weightG: 1000 },
  29: {
    like: { en: "a butternut squash", no: "en butternutsquash" },
    lengthCm: 38.6,
    weightG: 1150,
  },
  30: { like: { en: "a cabbage", no: "et kålhode" }, lengthCm: 39.9, weightG: 1300 },
  31: { like: { en: "a coconut", no: "en kokosnøtt" }, lengthCm: 41.1, weightG: 1500 },
  32: { like: { en: "a swede", no: "en kålrot" }, lengthCm: 42.4, weightG: 1700 },
  33: { like: { en: "a pineapple", no: "en ananas" }, lengthCm: 43.7, weightG: 1900 },
  34: { like: { en: "a cantaloupe", no: "en cantaloupmelon" }, lengthCm: 45, weightG: 2100 },
  35: { like: { en: "a honeydew melon", no: "en honningmelon" }, lengthCm: 46.2, weightG: 2400 },
  36: { like: { en: "a romaine lettuce", no: "en hjertesalat" }, lengthCm: 47.4, weightG: 2600 },
  37: { like: { en: "a bunch of chard", no: "en bunt mangold" }, lengthCm: 48.6, weightG: 2900 },
  38: { like: { en: "a leek", no: "en purre" }, lengthCm: 49.8, weightG: 3100 },
  39: { like: { en: "a watermelon", no: "en vannmelon" }, lengthCm: 50.7, weightG: 3300 },
  40: { like: { en: "a pumpkin", no: "et gresskar" }, lengthCm: 51.2, weightG: 3500 },
};

/** The size for a pregnancy week; past 40 the baby is as big as at 40, before 4 none. */
export function sizeForWeek(pregnancyWeek: number): Size | null {
  return pregnancyWeek < 4 ? null : (SIZES[Math.min(pregnancyWeek, 40)] ?? null);
}

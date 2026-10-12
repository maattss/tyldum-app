import type { Locale, Localized } from "../../../lib/i18n/locale.js";
import type { Club } from "../domain/bag.js";

type DefaultClub = Omit<Club, "name"> & { name: Localized };

/**
 * Mats's clubs as of 2026-10-11, longest first: regular flex throughout, carry in metres;
 * the wedges also with a half and a three-quarter swing.
 * The bag until the first change is saved; after that it lives in the golf profile.
 */
const DEFAULT_CLUBS: DefaultClub[] = [
  { id: "driver", name: { en: "Driver", no: "Driver" }, model: "Cobra DS-Adapt Max-K", carry: 225 },
  { id: "5w", name: { en: "5-wood", no: "5-tre" }, model: "Callaway Rogue ST Max", carry: 195 },
  { id: "4h", name: { en: "4-hybrid", no: "4-hybrid" }, model: "Cobra DS-Adapt", carry: 175 },
  { id: "5i", name: { en: "5-iron", no: "5-jern" }, model: "Cobra Darkspeed", carry: 160 },
  { id: "6i", name: { en: "6-iron", no: "6-jern" }, model: "Cobra Darkspeed", carry: 155 },
  { id: "7i", name: { en: "7-iron", no: "7-jern" }, model: "Cobra Darkspeed", carry: 145 },
  { id: "8i", name: { en: "8-iron", no: "8-jern" }, model: "Cobra Darkspeed", carry: 135 },
  { id: "9i", name: { en: "9-iron", no: "9-jern" }, model: "Cobra Darkspeed", carry: 125 },
  {
    id: "pw",
    name: { en: "Pitching wedge", no: "Pitching wedge" },
    model: "Cobra Darkspeed",
    carry: 115,
  },
  {
    id: "50",
    name: { en: "50° wedge", no: "50° wedge" },
    model: "Cobra King X",
    carry: 100,
    half: 50,
    threeQuarter: 75,
  },
  {
    id: "56",
    name: { en: "56° wedge", no: "56° wedge" },
    model: "Cobra King X",
    carry: 80,
    half: 40,
    threeQuarter: 60,
  },
  { id: "putter", name: { en: "Putter", no: "Putter" }, model: "Spider Tour X", carry: null },
];

/** The default bag, named in the language showing. */
export function defaultClubs(locale: Locale): Club[] {
  return DEFAULT_CLUBS.map((club) => ({ ...club, name: club.name[locale] }));
}

/** The rest of what goes in the bag, as label and value. */
export const GEAR: { label: Localized; value: Localized }[] = [
  {
    label: { en: "Shafts", no: "Skaft" },
    value: { en: "Regular flex on every club", no: "Regular flex på alle køller" },
  },
  {
    label: { en: "Wedges", no: "Wedger" },
    value: {
      en: "Bounce unknown; an unusual variant with fairly large bounce",
      no: "Bounce ukjent; en uvanlig variant med ganske stor bounce",
    },
  },
  {
    label: { en: "Ball", no: "Ball" },
    value: {
      en: "TaylorMade Speedsoft or Callaway Supersoft",
      no: "TaylorMade Speedsoft eller Callaway Supersoft",
    },
  },
  {
    label: { en: "Glove", no: "Hanske" },
    value: { en: "Titleist Permasoft, size S", no: "Titleist Permasoft, størrelse S" },
  },
  {
    label: { en: "Watch", no: "Klokke" },
    value: {
      en: "Garmin Fenix 8 (Virtual Caddie, PlaysLike)",
      no: "Garmin Fenix 8 (Virtual Caddie, PlaysLike)",
    },
  },
];

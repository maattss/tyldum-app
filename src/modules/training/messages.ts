/** Copy that several training pages share. */
const en = {
  loadFailed: "Could not load your training. Try reloading.",
  saveFailed: "Could not save. Try again.",
  aiFailed: "The coach could not answer just now. Try again in a moment.",
  week: (number: number, total: number) => `Week ${number} of ${total}`,
  deload: "Deload",
  sets: (count: number) => (count === 1 ? "1 set" : `${count} sets`),
  noProgramTitle: "No program yet",
  noProgramBody: "Tell the coach what you want to train for, and it makes a program for you.",
  getStarted: "Get started",
  cancel: "Cancel",
  save: "Save",
  delete: "Delete",
};

const no: typeof en = {
  loadFailed: "Kunne ikke hente treningen din. Prøv å laste inn siden på nytt.",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
  aiFailed: "Coachen kunne ikke svare akkurat nå. Prøv igjen om litt.",
  week: (number: number, total: number) => `Uke ${number} av ${total}`,
  deload: "Lett uke",
  sets: (count: number) => (count === 1 ? "1 sett" : `${count} sett`),
  noProgramTitle: "Ingen program ennå",
  noProgramBody: "Fortell coachen hva du vil trene mot, så lager den et program til deg.",
  getStarted: "Kom i gang",
  cancel: "Avbryt",
  save: "Lagre",
  delete: "Slett",
};

export const trainingMessages = { en, no };

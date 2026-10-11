/** Copy that several training pages share. */
const en = {
  loadFailed: "Could not load your training. Try reloading.",
  saveFailed: "Could not save. Try again.",
  startFailed: "Could not start the session. Try again.",
  aiFailed: "The coach could not answer just now. Try again in a moment.",
  sets: (count: number) => (count === 1 ? "1 set" : `${count} sets`),
  noProgram: "No program yet. Load one with npm run training:load.",
  cancel: "Cancel",
  save: "Save",
  delete: "Delete",
};

const no: typeof en = {
  loadFailed: "Kunne ikke hente treningen din. Prøv å laste inn siden på nytt.",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
  startFailed: "Kunne ikke starte økten. Prøv igjen.",
  aiFailed: "Coachen kunne ikke svare akkurat nå. Prøv igjen om litt.",
  sets: (count: number) => (count === 1 ? "1 sett" : `${count} sett`),
  noProgram: "Ingen program ennå. Last inn et med npm run training:load.",
  cancel: "Avbryt",
  save: "Lagre",
  delete: "Slett",
};

export const trainingMessages = { en, no };

/** Copy for the shell: navigation, home page and account menu. */
const en = {
  appName: "Tyldum Personal",
  home: "Home",
  account: "Account",
  signOut: "Sign out",
  theme: "Theme",
  language: "Language",
  greeting: (name: string) => `Hi, ${name}`,
  homeSubtitle: "Everything in one place.",
  open: "Open",
  themes: { light: "Light", dark: "Dark", system: "System" },
};

const no: typeof en = {
  appName: "Tyldum Personal",
  home: "Hjem",
  account: "Konto",
  signOut: "Logg ut",
  theme: "Tema",
  language: "Språk",
  greeting: (name: string) => `Hei, ${name}`,
  homeSubtitle: "Alt på ett sted.",
  open: "Åpne",
  themes: { light: "Lyst", dark: "Mørkt", system: "System" },
};

export const shellMessages = { en, no };

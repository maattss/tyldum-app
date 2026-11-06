/** Copy for the shell: navigation, home page and account menu. */
const en = {
  appName: "tyldum.app",
  home: "Home",
  navigation: "Main menu",
  account: "Account",
  signOut: "Sign out",
  theme: "Theme",
  language: "Language",
  /** By the hour: morning until 10, evening from 18, night until 5. */
  greeting: (name: string, hour: number) =>
    `${hour < 5 ? "Good night" : hour < 10 ? "Good morning" : hour < 18 ? "Hi" : "Good evening"}, ${name}`,
  themes: { light: "Light", dark: "Dark", system: "System" },
};

const no: typeof en = {
  appName: "tyldum.app",
  home: "Hjem",
  navigation: "Hovedmeny",
  account: "Konto",
  signOut: "Logg ut",
  theme: "Tema",
  language: "Språk",
  greeting: (name: string, hour: number) =>
    `${hour < 5 ? "God natt" : hour < 10 ? "God morgen" : hour < 18 ? "Hei" : "God kveld"}, ${name}`,
  themes: { light: "Lyst", dark: "Mørkt", system: "System" },
};

export const shellMessages = { en, no };

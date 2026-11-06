// Apply the stored theme before first paint; src/lib/theme/provider.tsx takes over after.
// Loaded as a plain blocking script from index.html, so it runs before the page is drawn,
// and a file rather than inline, so the CSP in vercel.json can refuse every inline script.
try {
  const theme = localStorage.getItem("tyldum-theme");
  const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
} catch {}

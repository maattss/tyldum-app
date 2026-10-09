/**
 * Where to go after signing in, from the ?redirect= parameter, or the dashboard.
 *
 * Only paths on this site are accepted. "//evil.example" and "/\\evil.example" are read by
 * browsers as other hosts, so a value is used only if it is a single-slash path; anything
 * else would turn the sign-in page into an open redirect for phishing links.
 */
export function safeRedirect(value: string | null, fallback = "/dashboard"): string {
  if (value === null || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }

  return value;
}

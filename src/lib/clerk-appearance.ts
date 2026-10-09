import type { ClerkProviderProps } from "@clerk/react";

/**
 * Clerk's components styled with the app's own shadcn tokens.
 *
 * CSS variables rather than fixed colours, so the sign-in card and account screens follow
 * the light/dark toggle along with everything else.
 */
export const clerkAppearance = {
  variables: {
    colorBackground: "var(--card)",
    colorForeground: "var(--card-foreground)",
    colorPrimary: "var(--primary)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorMuted: "var(--muted)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--background)",
    colorInputForeground: "var(--foreground)",
    colorNeutral: "var(--foreground)",
    colorBorder: "var(--border)",
    colorRing: "var(--ring)",
    colorDanger: "var(--destructive)",
    borderRadius: "var(--radius)",
    fontFamily: "inherit",
  },
} satisfies ClerkProviderProps["appearance"];

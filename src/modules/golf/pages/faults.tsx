import { ChevronRight, Target } from "lucide-react";
import { Link } from "react-router";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { FAULTS } from "../content/faults";
import { formatHandicap } from "../domain/handicap";
import { useGolfProfile } from "../queries";

const en = {
  title: "Fault finder",
  subtitle: "What is the ball doing? Pick what you see, and find out why and what to practise.",
  yourFault: "Your main fault",
  handicap: (value: string) => `Handicap ${value}`,
  setProfile: "Set your handicap and main fault, and it shows here first.",
  profile: "Profile",
  causes: (count: number) => `${count} likely causes`,
};

const no: typeof en = {
  title: "Feilsøking",
  subtitle: "Hva gjør ballen? Velg det du ser, og finn ut hvorfor og hva du bør øve på.",
  yourFault: "Hovedfeilen din",
  handicap: (value: string) => `Handicap ${value}`,
  setProfile: "Legg inn handicap og hovedfeil, så vises den her først.",
  profile: "Profil",
  causes: (count: number) => `${count} sannsynlige årsaker`,
};

const messages = { en, no };

export function FaultsPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const profile = useGolfProfile();
  const main = profile.data?.mainFault ?? null;
  // The user's own fault first; the rest in the finder's order.
  const ordered = main
    ? [...FAULTS].sort((a, b) => Number(b.id === main) - Number(a.id === main))
    : FAULTS;

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.subtitle}</p>
      </div>

      {profile.data && main === null && (
        <p className="bg-card text-muted-foreground mb-4 rounded-xl border p-4 text-sm">
          {t.setProfile}{" "}
          <Link
            to="/golf/profile"
            className="text-primary font-medium underline-offset-4 hover:underline"
          >
            {t.profile}
          </Link>
        </p>
      )}

      <ul className="space-y-3">
        {ordered.map((fault) => {
          const isMain = fault.id === main;

          return (
            <li key={fault.id}>
              <Link
                to={`/golf/faults/${fault.id}`}
                className={cn(
                  "bg-card hover:bg-muted/50 flex items-center gap-3 rounded-xl border p-4 transition-colors",
                  isMain && "border-primary ring-primary/20 ring-2",
                )}
              >
                <span className="min-w-0 flex-1">
                  {isMain && (
                    <span className="text-primary mb-0.5 flex items-center gap-1 text-xs font-semibold tracking-wide uppercase">
                      <Target className="size-3" />
                      {t.yourFault}
                      {profile.data?.handicap != null &&
                        ` · ${t.handicap(formatHandicap(profile.data.handicap, locale))}`}
                    </span>
                  )}
                  <span className="block font-semibold">{fault.name[locale]}</span>
                  <span className="text-muted-foreground block text-sm">
                    {fault.symptom[locale]}
                  </span>
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {t.causes(fault.causes.length)}
                  </span>
                </span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { useLocale, useMessages } from "@/lib/i18n/context";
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
  others: "Something else?",
};

const no: typeof en = {
  title: "Feilsøking",
  subtitle: "Hva gjør ballen? Velg det du ser, og finn ut hvorfor og hva du bør øve på.",
  yourFault: "Hovedfeilen din",
  handicap: (value: string) => `Handicap ${value}`,
  setProfile: "Legg inn handicap og hovedfeil, så vises den her først.",
  profile: "Profil",
  causes: (count: number) => `${count} sannsynlige årsaker`,
  others: "Noe annet?",
};

const messages = { en, no };

export function FaultsPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const profile = useGolfProfile();
  const main = profile.data?.mainFault ?? null;
  // The user's own fault on top as a card; the rest as a list in the finder's order.
  const mainFault = FAULTS.find((fault) => fault.id === main);
  const others = FAULTS.filter((fault) => fault.id !== main);

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <h1 className="page-title">{t.title}</h1>
        <p className="text-muted-foreground text-sm">{t.subtitle}</p>
      </div>

      {profile.data && main === null && (
        <p className="text-muted-foreground mb-6 text-sm">
          {t.setProfile}{" "}
          <Link to="/golf/profile" className="text-highlight underline-offset-4 hover:underline">
            {t.profile}
          </Link>
        </p>
      )}

      {mainFault && (
        <Link
          to={`/golf/faults/${mainFault.id}`}
          className="bg-card hover:bg-muted/60 mb-7 flex flex-col gap-1 rounded-[20px] p-5 transition-colors"
        >
          <span className="text-muted-foreground text-[13px]">
            {t.yourFault}
            {profile.data?.handicap != null &&
              ` · ${t.handicap(formatHandicap(profile.data.handicap, locale))}`}
          </span>
          <span className="font-heading text-[2.5rem] leading-tight font-bold">
            {mainFault.name[locale]}
          </span>
          <span className="text-muted-foreground text-sm">{mainFault.symptom[locale]}</span>
          <span className="text-highlight mt-3 text-sm">{t.causes(mainFault.causes.length)} →</span>
        </Link>
      )}

      {mainFault && <h2 className="text-muted-foreground mb-1 text-[13px]">{t.others}</h2>}
      <ul className="divide-y">
        {others.map((fault) => (
          <li key={fault.id}>
            <Link
              to={`/golf/faults/${fault.id}`}
              className="hover:text-highlight flex items-center gap-3 py-3.5"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-base">{fault.name[locale]}</span>
                <span className="text-muted-foreground line-clamp-1 block text-[13px]">
                  {fault.symptom[locale]}
                </span>
              </span>
              <ChevronRight className="text-muted-foreground size-4 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

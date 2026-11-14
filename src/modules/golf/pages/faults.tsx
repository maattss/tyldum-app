import { Pencil } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { DrillLinks } from "../components/drill-links";
import { ProfileDialog } from "../components/profile-dialog";
import { FAULTS } from "../content/faults";
import { FOCUS_POINTS } from "../content/focus";
import { formatHandicap } from "../domain/handicap";
import { useGolfProfile } from "../queries";
import { PageHeader } from "@/components/page-header";
import { ListRow } from "@/components/list-row";

const en = {
  title: "Fault finder",
  subtitle: "What is the ball doing? Pick what you see, and find out why and what to practise.",
  yourFault: "Your main fault",
  handicap: (value: string) => `Handicap ${value}`,
  setProfile: "Set your handicap and main fault, and it shows here first.",
  profile: "Set them",
  editProfile: "Handicap and main fault",
  causes: (count: number) => `${count} likely causes`,
  focus: "Your focus points",
  others: "Something else?",
  all: "All faults",
};

const no: typeof en = {
  title: "Feilsøking",
  subtitle: "Hva gjør ballen? Velg det du ser, og finn ut hvorfor og hva du bør øve på.",
  yourFault: "Hovedfeilen din",
  handicap: (value: string) => `Handicap ${value}`,
  setProfile: "Legg inn handicap og hovedfeil, så vises den her først.",
  profile: "Legg inn",
  editProfile: "Handicap og hovedfeil",
  causes: (count: number) => `${count} sannsynlige årsaker`,
  focus: "Fokuspunktene dine",
  others: "Noe annet?",
  all: "Alle feil",
};

const messages = { en, no };

export function FaultsPage() {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const profile = useGolfProfile();
  const [editing, setEditing] = useState(false);
  const main = profile.data?.mainFault ?? null;
  // The user's own fault on top as a card; the rest as a list in the finder's order.
  const mainFault = FAULTS.find((fault) => fault.id === main);
  const others = FAULTS.filter((fault) => fault.id !== main);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title} subtitle={t.subtitle}>
        {profile.data && (
          <Button
            variant="outline"
            size="icon"
            aria-label={t.editProfile}
            onClick={() => setEditing(true)}
          >
            <Pencil />
          </Button>
        )}
      </PageHeader>

      {profile.data && (
        <ProfileDialog
          open={editing}
          onOpenChange={setEditing}
          handicap={profile.data.handicap}
          mainFault={profile.data.mainFault}
        />
      )}

      {profile.data && main === null && (
        <p className="text-muted-foreground mb-6 text-sm">
          {t.setProfile}{" "}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-highlight inline-flex min-h-11 items-center underline-offset-4 hover:underline"
          >
            {t.profile}
          </button>
        </p>
      )}

      {mainFault && (
        <Link
          to={`/golf/faults/${mainFault.id}`}
          className="press bg-card hover:bg-muted/60 active:bg-muted/60 mb-7 flex flex-col gap-1 rounded-card p-5"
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

      <h2 className="text-muted-foreground mb-1 text-[13px]">{t.focus}</h2>
      <ul className="mb-7 divide-y">
        {FOCUS_POINTS.map((point) => (
          <li key={point.id} className="flex flex-col gap-0.5 py-3.5">
            <span className="text-base">{point.name[locale]}</span>
            <span className="text-muted-foreground text-[13px]">{point.cue[locale]}</span>
            <span className="mt-1">
              <DrillLinks ids={point.drills} />
            </span>
          </li>
        ))}
      </ul>

      <h2 className="text-muted-foreground mb-1 text-[13px]">{mainFault ? t.others : t.all}</h2>
      <ul className="divide-y">
        {others.map((fault) => (
          <li key={fault.id}>
            <ListRow
              to={`/golf/faults/${fault.id}`}
              title={fault.name[locale]}
              meta={<span className="line-clamp-1">{fault.symptom[locale]}</span>}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

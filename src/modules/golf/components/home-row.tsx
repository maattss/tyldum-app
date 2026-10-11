import { HomeFigure, HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { formatHandicap } from "../domain/handicap";
import { useGolfProfile } from "../queries";

const en = { handicap: "Handicap" };
const no: typeof en = { handicap: "Handicap" };
const messages = { en, no };

/** The handicap on the home page; a dash until the profile has one. */
export default function GolfHomeRow() {
  const profile = useGolfProfile();
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <HomeRow to="/golf" label={t.handicap}>
      {profile.isPending ? (
        <Skeleton className="h-6 w-12" />
      ) : profile.isError ? null : (
        <HomeFigure>
          {profile.data.handicap === null ? "–" : formatHandicap(profile.data.handicap, locale)}
        </HomeFigure>
      )}
    </HomeRow>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Video } from "lucide-react";
import { type ChangeEvent, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { swingSigns } from "../domain/swing";
import { DiagnosticsButton } from "../components/diagnostics-button";
import { note } from "../lib/diagnostics";
import { addVideo, deleteVideo } from "../lib/video-store";
import { type SwingSummary, useLocalVideos, useSwing, useSwings, videosKey } from "../queries";
import { signNames } from "../swing-messages";

const en = {
  title: "Swings",
  subtitle: "Film a swing, read it frame by frame, and see what the body does.",
  add: "Add a video",
  onPhone: "On this phone, not saved",
  saved: "Saved",
  none: "No swings yet. Film one at the range, then add it here.",
  downTheLine: "Down the line",
  faceOn: "Face on",
  noSigns: "Nothing past the lines",
  remove: (name: string) => `Remove ${name} from this phone`,
  removed: "Removed from this phone.",
  addFailed: "Could not keep the video on this phone. Is the storage full?",
  adding: "Adding…",
  removeFailed: "Could not remove it. Try again.",
  loadFailed: "Could not load your swings. Try reloading.",
  tipsTitle: "Filming",
  tips: [
    "Down the line: behind you, the phone at hand height, pointing along the target line.",
    "The whole body and the club in the frame, from a few seconds before the swing.",
    "The phone still, on a stand or the bag. 60 fps or slow motion if the phone can.",
    "Light on you, not behind you: against a bright sky the body is a silhouette.",
  ],
};

const no: typeof en = {
  title: "Svinger",
  subtitle: "Film en sving, gå gjennom den bilde for bilde, og se hva kroppen gjør.",
  add: "Legg til video",
  onPhone: "På denne telefonen, ikke lagret",
  saved: "Lagret",
  none: "Ingen svinger ennå. Film en på rangen, og legg den til her.",
  downTheLine: "Bakfra",
  faceOn: "Forfra",
  noSigns: "Ingenting over grensene",
  remove: (name: string) => `Fjern ${name} fra denne telefonen`,
  removed: "Fjernet fra denne telefonen.",
  addFailed: "Kunne ikke lagre videoen på telefonen. Er lagringen full?",
  adding: "Legger til …",
  removeFailed: "Kunne ikke fjerne den. Prøv igjen.",
  loadFailed: "Kunne ikke hente svingene dine. Prøv å laste inn siden på nytt.",
  tipsTitle: "Filming",
  tips: [
    "Bakfra: bak deg, telefonen i hoftehøyde, rettet langs mållinjen.",
    "Hele kroppen og køllen i bildet, fra noen sekunder før svingen.",
    "Telefonen stille, på et stativ eller bagen. 60 fps eller sakte film om telefonen kan.",
    "Lyset på deg, ikke bak deg: mot en lys himmel blir kroppen en silhuett.",
  ],
};

const messages = { en, no };

export function SwingsPage() {
  const t = useMessages(messages);
  const navigate = useNavigate();
  const client = useQueryClient();
  const input = useRef<HTMLInputElement | null>(null);
  const [adding, setAdding] = useState(false);
  const saved = useSwings();
  const videos = useLocalVideos();
  const savedKeys = new Set((saved.data ?? []).map((swing) => swing.videoKey));
  const unsaved = (videos.data ?? []).filter((video) => !savedKeys.has(video.key));

  async function add(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file === undefined) {
      return;
    }

    // Keeping a 4K clip on the phone takes a few seconds, which looked like the picker
    // hanging; the button says so meanwhile.
    setAdding(true);
    note("video picked", { size: file.size, type: file.type, name: file.name });

    try {
      const video = await addVideo(file);

      // The video page gets the file in hand rather than reading it back from IndexedDB
      // just written.
      client.setQueryData([...videosKey, video.key], video);
      await client.invalidateQueries({ queryKey: videosKey, exact: true });
      void navigate(`/golf/swings/video/${video.key}`);
    } catch (error) {
      note("keeping the video failed", { reason: String(error) });
      toast.error(t.addFailed);
    } finally {
      setAdding(false);
    }
  }

  async function remove(key: string) {
    try {
      await deleteVideo(key);
      await client.invalidateQueries({ queryKey: videosKey, exact: true });
      toast(t.removed);
    } catch {
      toast.error(t.removeFailed);
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title} subtitle={t.subtitle}>
        <Button pending={adding} onClick={() => input.current?.click()}>
          <Plus />
          {adding ? t.adding : t.add}
        </Button>
      </PageHeader>
      {/* No `capture`: the phone then offers both the camera and the videos already taken. */}
      <input
        ref={input}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => void add(event)}
      />

      {unsaved.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 section-title">{t.onPhone}</h2>
          <ul className="divide-y border-y">
            {unsaved.map((video) => (
              <li key={video.key} className="flex items-center gap-3">
                <Link
                  to={`/golf/swings/video/${video.key}`}
                  className="tap hover:text-highlight flex min-h-14 flex-1 items-center gap-3 py-3"
                >
                  <Video className="text-muted-foreground size-5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{video.name}</span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t.remove(video.name)}
                  onClick={() => void remove(video.key)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-2 section-title">{t.saved}</h2>
        {saved.isPending ? (
          <Skeleton className="h-40" />
        ) : saved.isError ? (
          <p className="text-destructive text-sm">{t.loadFailed}</p>
        ) : saved.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.none}</p>
        ) : (
          <ul className="divide-y border-y">
            {saved.data.map((swing) => (
              <SavedRow key={swing.id} swing={swing} />
            ))}
          </ul>
        )}
      </section>

      <section className="bg-card rounded-card p-4">
        <h2 className="mb-2 section-title">{t.tipsTitle}</h2>
        <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
          {t.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>

      <div className="mt-4">
        <DiagnosticsButton />
      </div>
    </div>
  );
}

function SavedRow({ swing }: { swing: SwingSummary }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const signs = useMessages(signNames);
  // The keyframes come with each swing on its own (the list leaves them out), and are
  // then there when the swing is opened.
  const keyframes = useSwing(swing.id).data?.keyframes ?? [];
  const impact = keyframes.find((frame) => frame.phase === "impact") ?? keyframes[0];
  const found = swingSigns(swing.measurements);
  const date = new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${swing.recordedOn}T12:00:00`));

  return (
    <li>
      <Link
        to={`/golf/swings/${swing.id}`}
        className="tap hover:text-highlight flex min-h-16 items-center gap-3 py-3"
      >
        {impact ? (
          <img src={impact.image} alt="" className="h-16 w-12 shrink-0 rounded object-cover" />
        ) : (
          <span className="bg-muted h-16 w-12 shrink-0 rounded" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-medium">
            {date}
            {swing.club ? ` · ${swing.club}` : ""}
          </span>
          <span className="text-muted-foreground block text-sm">
            {swing.cameraAngle === "down_the_line" ? t.downTheLine : t.faceOn} ·{" "}
            {found.length === 0 ? t.noSigns : found.map((sign) => signs[sign.id]).join(", ")}
          </span>
        </span>
      </Link>
    </li>
  );
}

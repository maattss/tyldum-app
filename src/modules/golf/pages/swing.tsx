import { Trash2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { BackLink } from "@/components/back-link";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { SwingCoach } from "../components/swing-coach";
import { SwingMeasurementList } from "../components/swing-measurements";
import { SwingPlayer } from "../components/swing-player";
import type { StoredVideo } from "../lib/video-store";
import {
  type SavedSwing,
  useDeleteSwing,
  useLocalVideo,
  useRemoveLocalVideo,
  useSwings,
} from "../queries";
import { phaseLabels } from "../swing-messages";

const en = {
  back: "Swings",
  notFound: "No such swing.",
  loadFailed: "Could not load the swing. Try reloading.",
  downTheLine: "Down the line",
  faceOn: "Face on",
  video: "The video",
  results: "What the video showed",
  notes: "Notes",
  delete: "Delete swing",
  deleteConfirm: "Delete this swing? Its video is removed from this phone too.",
  removeVideo: "Remove the video from this phone",
  removeVideoConfirm:
    "Remove the video from this phone? The swing keeps its keyframes, numbers and coaching.",
  remove: "Remove",
  videoRemoved: "The video is removed from this phone.",
  removeFailed: "Could not remove the video. Try again.",
  cancel: "Cancel",
  deleted: "Swing deleted.",
  deleteFailed: "Could not delete. Try again.",
};

const no: typeof en = {
  back: "Svinger",
  notFound: "Fant ikke svingen.",
  loadFailed: "Kunne ikke hente svingen. Prøv å laste inn siden på nytt.",
  downTheLine: "Bakfra",
  faceOn: "Forfra",
  video: "Videoen",
  results: "Hva videoen viste",
  notes: "Notater",
  delete: "Slett sving",
  deleteConfirm: "Slette denne svingen? Videoen fjernes også fra denne telefonen.",
  removeVideo: "Fjern videoen fra telefonen",
  removeVideoConfirm:
    "Fjerne videoen fra telefonen? Svingen beholder nøkkelbildene, målingene og coachingen.",
  remove: "Fjern",
  videoRemoved: "Videoen er fjernet fra telefonen.",
  removeFailed: "Kunne ikke fjerne videoen. Prøv igjen.",
  cancel: "Avbryt",
  deleted: "Svingen er slettet.",
  deleteFailed: "Kunne ikke slette. Prøv igjen.",
};

const messages = { en, no };

export function SwingPage() {
  const id = Number(useParams().id);
  const t = useMessages(messages);
  const swings = useSwings();
  const swing = swings.data?.find((candidate) => candidate.id === id);

  return (
    <div className="max-w-3xl">
      <BackLink to="/golf/swings" label={t.back} history />
      {swings.isPending ? (
        <Skeleton className="h-96" />
      ) : swings.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : swing === undefined ? (
        <p className="text-muted-foreground text-sm">{t.notFound}</p>
      ) : (
        <Swing swing={swing} />
      )}
    </div>
  );
}

function Swing({ swing }: { swing: SavedSwing }) {
  const t = useMessages(messages);
  const phase = useMessages(phaseLabels);
  const { locale } = useLocale();
  const navigate = useNavigate();
  const remove = useDeleteSwing();
  const removeVideo = useRemoveLocalVideo();
  // Just saved from the video page, which asks for the coach's reading straight away.
  const justSaved = (useLocation().state as { coach?: boolean } | null)?.coach === true;
  // The video, if this is the phone it was recorded on.
  const video = useLocalVideo(swing.videoKey);
  const date = new Intl.DateTimeFormat(locale === "no" ? "nb-NO" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${swing.recordedOn}T12:00:00`));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">{date}</h1>
          <p className="text-muted-foreground text-sm">
            {[swing.club, swing.cameraAngle === "down_the_line" ? t.downTheLine : t.faceOn]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t.delete} pending={remove.isPending}>
              <Trash2 />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.deleteConfirm}</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() =>
                  remove.mutate(swing.id, {
                    onSuccess: () => {
                      // The video goes with it, if this phone has it.
                      if (video.data) {
                        removeVideo.mutate(video.data.key);
                      }

                      toast(t.deleted);
                      void navigate("/golf/swings", { replace: true });
                    },
                    onError: () => toast.error(t.deleteFailed),
                  })
                }
              >
                {t.delete}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {video.data ? (
        <div className="space-y-2">
          <LocalVideo video={video.data} />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" pending={removeVideo.isPending}>
                <Trash2 />
                {t.removeVideo}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.removeVideoConfirm}</AlertDialogTitle>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() =>
                    removeVideo.mutate(video.data!.key, {
                      onSuccess: () => toast(t.videoRemoved),
                      onError: () => toast.error(t.removeFailed),
                    })
                  }
                >
                  {t.remove}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {swing.keyframes.map((frame) => (
            <figure key={frame.phase} className="space-y-1">
              <img src={frame.image} alt={phase[frame.phase]} className="w-full rounded-lg" />
              <figcaption className="text-muted-foreground text-center text-xs">
                {phase[frame.phase]}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <SwingCoach swing={swing} autoAsk={justSaved} />

      <section>
        <h2 className="mb-3 font-medium">{t.results}</h2>
        <SwingMeasurementList measurements={swing.measurements} />
      </section>

      {swing.notes && (
        <section>
          <h2 className="mb-1 font-medium">{t.notes}</h2>
          <p className="text-sm whitespace-pre-line">{swing.notes}</p>
        </section>
      )}
    </div>
  );
}

function LocalVideo({ video }: { video: StoredVideo }) {
  const src = useMemo(() => URL.createObjectURL(video.blob), [video.blob]);

  useEffect(() => () => URL.revokeObjectURL(src), [src]);

  return (
    <SwingPlayer
      src={src}
      aspect={video.reading?.aspect ?? null}
      frames={video.reading?.frames ?? null}
      phases={video.reading?.phases ?? null}
      startAt={video.reading?.phases?.address}
    />
  );
}

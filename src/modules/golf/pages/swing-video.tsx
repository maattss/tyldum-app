import { useQueryClient } from "@tanstack/react-query";
import { ScanLine } from "lucide-react";
import { type FormEvent, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { BackLink } from "@/components/back-link";
import { Chips } from "@/components/chips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { SwingMeasurementList } from "../components/swing-measurements";
import { SwingPlayer } from "../components/swing-player";
import { defaultClubs } from "../content/bag";
import {
  CAMERA_ANGLES,
  type CameraAngle,
  findPhases,
  guessCameraAngle,
  measureSwing,
} from "../domain/swing";
import { captureKeyframes } from "../lib/keyframes";
import { type Reading, saveReading, type StoredVideo } from "../lib/video-store";
import { useGolfBag, useLocalVideo, useSaveSwing, videosKey } from "../queries";

const en = {
  back: "Swings",
  title: "Read the swing",
  notFound: "This video is not on this phone.",
  read: "Read the swing",
  readHint: "The phone finds the body in every frame. It takes a minute or so; keep the app open.",
  reading: (percent: number) => `Reading… ${percent} %`,
  loadingModel: "Loading the pose model…",
  finishing: "Making the keyframes…",
  readFailed: "Could not read the video. Try again, or try a shorter clip.",
  noSwing:
    "No whole swing found: the body must be in the frame from address to finish. See the filming tips on Swings.",
  camera: "Filmed from",
  downTheLine: "Down the line",
  faceOn: "Face on",
  results: "What the video shows",
  save: "Save the swing",
  date: "Date",
  club: "Club",
  noClub: "Not chosen",
  notes: "Notes",
  saving: "Saving…",
  saved: "Swing saved.",
  saveFailed: "Could not save. Try again.",
};

const no: typeof en = {
  back: "Svinger",
  title: "Les svingen",
  notFound: "Denne videoen er ikke på denne telefonen.",
  read: "Les svingen",
  readHint: "Telefonen finner kroppen i hvert bilde. Det tar et minutt eller så; hold appen åpen.",
  reading: (percent: number) => `Leser … ${percent} %`,
  loadingModel: "Laster modellen …",
  finishing: "Lager nøkkelbildene …",
  readFailed: "Kunne ikke lese videoen. Prøv igjen, eller prøv et kortere klipp.",
  noSwing:
    "Fant ingen hel sving: kroppen må være i bildet fra adresse til finish. Se tipsene om filming under Svinger.",
  camera: "Filmet",
  downTheLine: "Bakfra",
  faceOn: "Forfra",
  results: "Hva videoen viser",
  save: "Lagre svingen",
  date: "Dato",
  club: "Kølle",
  noClub: "Ikke valgt",
  notes: "Notater",
  saving: "Lagrer …",
  saved: "Svingen er lagret.",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
};

const messages = { en, no };

/** Radix's select has no empty value; this stands for "not chosen". */
const NO_CLUB = "-";

/** Today, or the day a file says it was made, as YYYY-MM-DD in local time. */
function isoDay(ms: number): string {
  const date = new Date(ms);

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function SwingVideoPage() {
  const key = useParams().key ?? "";
  const t = useMessages(messages);
  const video = useLocalVideo(key);

  return (
    <div className="max-w-3xl">
      <BackLink to="/golf/swings" label={t.back} history />
      <h1 className="page-title mb-5">{t.title}</h1>
      {video.isPending ? (
        <Skeleton className="h-96" />
      ) : video.data == null ? (
        <p className="text-muted-foreground text-sm">{t.notFound}</p>
      ) : (
        <Reader videoKey={key} blob={video.data.blob} stored={video.data.reading} />
      )}
    </div>
  );
}

function Reader({
  videoKey,
  blob,
  stored,
}: {
  videoKey: string;
  blob: Blob;
  stored: Reading | null;
}) {
  const t = useMessages(messages);
  const client = useQueryClient();
  const src = useMemo(() => URL.createObjectURL(blob), [blob]);
  const element = useRef<HTMLVideoElement | null>(null);
  const [reading, setReading] = useState<Reading | null>(stored);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => () => URL.revokeObjectURL(src), [src]);

  async function read() {
    const video = element.current;

    if (video === null) {
      return;
    }

    setProgress(0);

    try {
      // MediaPipe (and its 12 MB runtime) loads only when a swing is read.
      const [{ createPoseReader, readPoses }, { poseAssets }] = await Promise.all([
        import("../lib/pose"),
        import("../lib/pose-assets"),
      ]);
      const reader = await createPoseReader(poseAssets);
      const frames = await readPoses(reader, video, {
        onProgress: (share) => setProgress(Math.min(99, Math.round(share * 100))),
      });

      reader.close();

      const aspect = video.videoWidth / Math.max(1, video.videoHeight);
      const phases = findPhases(frames, aspect);

      setProgress(100);

      const next: Reading = {
        frames,
        aspect,
        phases,
        cameraAngle: guessCameraAngle(frames, aspect),
        keyframes: phases ? await captureKeyframes(video, frames, phases) : [],
      };

      await saveReading(videoKey, next);
      // Only the list: refetching this video would hand back a new Blob, and a new object
      // URL would make the phone decode the whole 4K video again.
      await client.invalidateQueries({ queryKey: videosKey, exact: true });
      client.setQueryData<StoredVideo | null>([...videosKey, videoKey], (old) =>
        old ? { ...old, reading: next } : old,
      );
      setReading(next);
      video.currentTime = next.phases?.address ?? 0;
    } catch {
      toast.error(t.readFailed);
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <SwingPlayer
        src={src}
        aspect={reading?.aspect ?? null}
        frames={reading?.frames ?? null}
        phases={reading?.phases ?? null}
        onVideo={(video) => {
          element.current = video;
        }}
      />

      {reading === null ? (
        <div className="space-y-2">
          <Button size="cta" onClick={() => void read()} pending={progress !== null}>
            <ScanLine />
            {progress === null
              ? t.read
              : progress === 0
                ? t.loadingModel
                : progress === 100
                  ? t.finishing
                  : t.reading(progress)}
          </Button>
          <p className="text-muted-foreground text-sm">{t.readHint}</p>
        </div>
      ) : reading.phases === null ? (
        <p className="text-sm">{t.noSwing}</p>
      ) : (
        <Results
          videoKey={videoKey}
          reading={{ ...reading, phases: reading.phases }}
          element={element}
          blob={blob}
        />
      )}
    </div>
  );
}

function Results({
  videoKey,
  reading,
  element,
  blob,
}: {
  videoKey: string;
  reading: Reading & { phases: NonNullable<Reading["phases"]> };
  element: RefObject<HTMLVideoElement | null>;
  blob: Blob;
}) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const navigate = useNavigate();
  const bag = useGolfBag();
  const save = useSaveSwing();
  const [camera, setCamera] = useState<CameraAngle>(reading.cameraAngle);
  const [date, setDate] = useState(() =>
    isoDay(blob instanceof File ? blob.lastModified : Date.now()),
  );
  const [club, setClub] = useState(NO_CLUB);
  const [notes, setNotes] = useState("");
  const measurements = useMemo(
    () => measureSwing(reading.frames, reading.phases, camera, reading.aspect),
    [reading, camera],
  );
  const clubs = (bag.data ?? defaultClubs(locale)).filter((option) => option.carry !== null);

  async function submit(event: FormEvent) {
    event.preventDefault();

    // Made after reading; a reading stored before keyframes were kept makes them now.
    const video = element.current;
    const keyframes =
      reading.keyframes ??
      (video ? await captureKeyframes(video, reading.frames, reading.phases) : []);

    save.mutate(
      {
        recordedOn: date,
        club: club === NO_CLUB ? null : club,
        cameraAngle: camera,
        phases: reading.phases,
        measurements,
        keyframes,
        notes,
        videoKey,
      },
      {
        onSuccess: (swing) => {
          toast.success(t.saved);
          void navigate(`/golf/swings/${swing.id}`, { replace: true });
        },
        onError: () => toast.error(t.saveFailed),
      },
    );
  }

  return (
    <>
      <section className="space-y-2">
        <h2 className="text-sm font-medium">{t.camera}</h2>
        <Chips
          label={t.camera}
          options={CAMERA_ANGLES.map((value) => ({
            value,
            label: value === "down_the_line" ? t.downTheLine : t.faceOn,
          }))}
          value={camera}
          onChange={setCamera}
        />
      </section>

      <section>
        <h2 className="mb-3 font-medium">{t.results}</h2>
        <SwingMeasurementList measurements={measurements} />
      </section>

      <form onSubmit={(event) => void submit(event)} className="bg-card space-y-4 rounded-card p-4">
        <h2 className="font-medium">{t.save}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="swing-date">{t.date}</Label>
            <Input
              id="swing-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="swing-club">{t.club}</Label>
            <Select value={club} onValueChange={setClub}>
              <SelectTrigger id="swing-club" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CLUB}>{t.noClub}</SelectItem>
                {clubs.map((option) => (
                  <SelectItem key={option.id} value={option.name}>
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="swing-notes">{t.notes}</Label>
          <textarea
            id="swing-notes"
            value={notes}
            rows={3}
            maxLength={1000}
            onChange={(event) => setNotes(event.target.value)}
            className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-2xl border bg-transparent px-3.5 py-3 text-base outline-none focus-visible:ring-3"
          />
        </div>
        <Button type="submit" size="cta" pending={save.isPending}>
          {save.isPending ? t.saving : t.save}
        </Button>
      </form>
    </>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Video } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  type SwingPhase,
} from "../domain/swing";
import { captureKeyframes } from "../lib/keyframes";
import { readingVideo } from "../lib/reading-video";
import { useObjectUrl } from "../lib/use-object-url";
import {
  addVideo,
  deleteVideo,
  type Reading,
  saveReading,
  type StoredVideo,
} from "../lib/video-store";
import { useGolfBag, useLocalVideo, useSaveSwing, videosKey } from "../queries";

const en = {
  back: "Swings",
  title: "Swing",
  notFound: "This video is not on this phone.",
  retry: "Try again",
  readAgain: "Read again",
  replace: "Choose another video",
  readHint: "Finding the swing, then the body in each of its frames. Keep the app open.",
  reading: (percent: number) => `Reading the swing… ${percent} %`,
  loadingModel: "Loading the pose model…",
  finishing: "Making the keyframes…",
  readFailed: "Could not read the video. Try again, or try a shorter clip.",
  stalled: "The phone stopped answering while reading the video. Reload the page and try again.",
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
  title: "Sving",
  notFound: "Denne videoen er ikke på denne telefonen.",
  retry: "Prøv igjen",
  readAgain: "Les på nytt",
  replace: "Velg en annen video",
  readHint: "Finner svingen, og så kroppen i hvert bilde av den. Hold appen åpen.",
  reading: (percent: number) => `Leser svingen … ${percent} %`,
  loadingModel: "Laster modellen …",
  finishing: "Lager nøkkelbildene …",
  readFailed: "Kunne ikke lese videoen. Prøv igjen, eller prøv et kortere klipp.",
  stalled: "Telefonen sluttet å svare mens videoen ble lest. Last inn siden på nytt og prøv igjen.",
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
        <Reader key={key} videoKey={key} blob={video.data.blob} stored={video.data.reading} />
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
  const navigate = useNavigate();
  const src = useObjectUrl(blob);
  const element = useRef<HTMLVideoElement | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const running = useRef<AbortController | null>(null);
  const [reading, setReading] = useState<Reading | null>(stored);
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  // Bumped when a reading is done, to give the player a new video element (see below).
  const [generation, setGeneration] = useState(0);

  /**
   * Read the video for the swing. A reading that stalls (the phone stops answering
   * seeks, most often right after a video was added) is tried once more on its own,
   * with a fresh copy of the video, as a second try had always worked.
   */
  async function read(retried = false) {
    if (running.current && !running.current.signal.aborted) {
      return;
    }

    const controller = new AbortController();
    running.current = controller;
    let retry = false;
    setFailed(false);
    setProgress(0);

    try {
      // MediaPipe (and its 12 MB runtime) loads only when a swing is read.
      const [{ createPoseReader, readPoses }, { poseAssets }, hidden] = await Promise.all([
        import("../lib/pose"),
        import("../lib/pose-assets"),
        // A copy to read from, so the player on screen is left alone (see readingVideo).
        readingVideo(src),
      ]);
      const video = hidden.video;
      const reader = await createPoseReader(poseAssets).catch((error: unknown) => {
        hidden.release();
        throw error;
      });

      try {
        const frames = await readPoses(reader, video, {
          signal: controller.signal,
          onProgress: (share) => setProgress(Math.max(1, Math.min(99, Math.round(share * 100)))),
        });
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
        setGeneration((value) => value + 1);
      } finally {
        reader.close();
        hidden.release();
      }
    } catch (error) {
      // By name: pose.ts loads only with a reading, so its class is not imported here.
      const stalled = error instanceof Error && error.name === "StalledError";

      if (stalled && !retried && !controller.signal.aborted) {
        retry = true;
      } else if (!controller.signal.aborted) {
        setFailed(true);
        toast.error(stalled ? t.stalled : t.readFailed);
      }
    } finally {
      // A reading stopped and started again (React's strict mode does that in development)
      // leaves the new one alone.
      if (running.current === controller) {
        running.current = null;

        if (!retry) {
          setProgress(null);
        }
      }
    }

    if (retry) {
      await read(true);
    }
  }

  // A new video is read as soon as it is here: choosing it was the decision.
  const autoRead = useRef(stored === null);

  useEffect(() => {
    if (autoRead.current) {
      autoRead.current = false;
      void read();
    }
  });

  // Leaving the page stops a reading in progress; coming back to it (strict mode's second
  // mount) starts it again.
  useEffect(
    () => () => {
      if (running.current) {
        running.current.abort();
        autoRead.current = true;
      }
    },
    [],
  );

  // A phase that landed on the wrong frame, moved by hand. The keyframes were of the old
  // frames, so they are made again when the swing is saved.
  async function movePhase(phase: SwingPhase, time: number) {
    if (!reading?.phases) {
      return;
    }

    const next: Reading = {
      ...reading,
      phases: { ...reading.phases, [phase]: time },
      keyframes: undefined,
    };

    setReading(next);
    await saveReading(videoKey, next);
    client.setQueryData<StoredVideo | null>([...videosKey, videoKey], (old) =>
      old ? { ...old, reading: next } : old,
    );
  }

  // Another video instead: the reading stops, this one is dropped from the phone.
  async function replace(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file === undefined) {
      return;
    }

    running.current?.abort();

    const next = await addVideo(file);

    await deleteVideo(videoKey);
    await client.invalidateQueries({ queryKey: videosKey, exact: true });
    void navigate(`/golf/swings/video/${next.key}`, { replace: true });
  }

  const status = (
    <>
      {progress !== null && (
        <div className="space-y-2" role="status">
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="bg-highlight h-full rounded-full transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm font-medium">
            {progress === 0 ? t.loadingModel : progress === 100 ? t.finishing : t.reading(progress)}
          </p>
          <p className="text-muted-foreground text-sm">{t.readHint}</p>
        </div>
      )}

      {failed && progress === null && (
        <Button size="cta" onClick={() => void read()}>
          <RotateCcw />
          {t.retry}
        </Button>
      )}

      {reading?.phases === null && progress === null && <p className="text-sm">{t.noSwing}</p>}

      {reading !== null && progress === null && !failed && (
        <Button variant="ghost" size="sm" onClick={() => void read()}>
          <RotateCcw />
          {t.readAgain}
        </Button>
      )}

      {(reading === null || reading.phases === null) && (
        <Button variant="outline" className="w-full" onClick={() => picker.current?.click()}>
          <Video />
          {t.replace}
        </Button>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      <input
        ref={picker}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => void replace(event)}
      />

      {/* Above the video while there is nothing else to see, so it shows on a phone. */}
      {!reading?.phases && status}

      {/* A fresh element once read: on an iPhone the one on screen could be left black or
          frozen (the lines still moving) while the phone's decoder and GPU were busy with
          the reading, however it was read, and only a new element recovers it. */}
      <SwingPlayer
        key={`player-${generation}`}
        src={src}
        startAt={reading?.phases?.address}
        aspect={reading?.aspect ?? null}
        frames={reading?.frames ?? null}
        phases={reading?.phases ?? null}
        onVideo={(video) => {
          element.current = video;
        }}
        onMovePhase={(phase, time) => void movePhase(phase, time)}
      />

      {/* Under the video once there is a reading to look at, as when it is read again. */}
      {reading?.phases && status}

      {reading?.phases && (
        <Results
          // A new reading starts the form over; a moved phase keeps what was typed.
          key={`results-${generation}`}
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
      (video ? await captureKeyframes(video, reading.frames, reading.phases).catch(() => []) : []);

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
          // The coach is asked as the saved swing opens: saving was asking for a verdict.
          void navigate(`/golf/swings/${swing.id}`, { replace: true, state: { coach: true } });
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
              // Safari gives a date field its own width and centres the value in it.
              className="block appearance-none [&::-webkit-date-and-time-value]:text-left"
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

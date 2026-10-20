import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Video } from "lucide-react";
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from "react";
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
import { DiagnosticsButton } from "../components/diagnostics-button";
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
import { note } from "../lib/diagnostics";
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
  keepFailed: "Could not keep the moved phase on this phone. Try again.",
  addFailed: "Could not keep the video on this phone. Is the storage full?",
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
  keepFailed: "Kunne ikke lagre den flyttede fasen på telefonen. Prøv igjen.",
  addFailed: "Kunne ikke lagre videoen på telefonen. Er lagringen full?",
};

const messages = { en, no };

/** How long to let the phone free the first try's video before reading again. */
const RETRY_DELAY_MS = 1000;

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
      note("reading started", { retried, size: blob.size, type: blob.type });

      // MediaPipe (and its 12 MB runtime) loads only when a swing is read; the model once,
      // and kept for every reading after (see getPoseReader).
      const [{ getPoseReader, readPoses }, { poseAssets }] = await Promise.all([
        import("../lib/pose"),
        import("../lib/pose-assets"),
      ]);
      const reader = await getPoseReader(poseAssets);

      controller.signal.throwIfAborted();

      // A copy to read from, so the player on screen is left alone (see readingVideo).
      const hidden = await readingVideo(src, controller.signal);
      const video = hidden.video;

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
        hidden.release();
      }
    } catch (error) {
      // By name: pose.ts loads only with a reading, so its class is not imported here.
      const stalled = error instanceof Error && error.name === "StalledError";

      note(controller.signal.aborted ? "reading stopped" : "reading failed", {
        reason: String(error),
        retried,
      });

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

    // A moment for the phone to let go of the video the first try held, then the retry,
    // unless the page has gone meanwhile.
    if (retry) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));

      if (!gone.current) {
        await read(true);
      }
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
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;

    return () => {
      gone.current = true;

      if (running.current) {
        running.current.abort();
        autoRead.current = true;
      }
    };
  }, []);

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
    client.setQueryData<StoredVideo | null>([...videosKey, videoKey], (old) =>
      old ? { ...old, reading: next } : old,
    );

    try {
      await saveReading(videoKey, next);
    } catch (error) {
      note("saving a moved phase failed", { reason: String(error) });
      toast.error(t.keepFailed);
    }
  }

  // Another video instead: the reading stops, this one is dropped from the phone.
  async function replace(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file === undefined) {
      return;
    }

    running.current?.abort();

    try {
      const next = await addVideo(file);

      note("video added", { size: file.size, type: file.type, replacing: true });
      await deleteVideo(videoKey);
      // The new one from the file in hand, not read back from IndexedDB just written; the
      // old one gone from the cache too.
      client.setQueryData([...videosKey, next.key], next);
      client.removeQueries({ queryKey: [...videosKey, videoKey], exact: true });
      await client.invalidateQueries({ queryKey: videosKey, exact: true });
      void navigate(`/golf/swings/video/${next.key}`, { replace: true });
    } catch (error) {
      note("replacing the video failed", { reason: String(error) });
      toast.error(t.addFailed);
    }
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
      {/* While reading, a box the video's shape rather than the player: the player is a
          second decoder of the same 4K video next to the reading's own, and an iPhone ran
          out of them ("the phone stopped answering", most often right after adding). */}
      {progress !== null ? (
        <div
          aria-hidden
          className="bg-muted mx-auto animate-pulse rounded-card"
          style={{
            aspectRatio: reading?.aspect ?? 9 / 16,
            width: `min(100%, calc(70svh * ${reading?.aspect ?? 9 / 16}))`,
          }}
        />
      ) : (
        <SwingPlayer
          key={`player-${generation}`}
          src={src}
          startAt={reading?.phases?.address}
          aspect={reading?.aspect ?? null}
          frames={reading?.frames ?? null}
          phases={reading?.phases ?? null}
          onMovePhase={(phase, time) => void movePhase(phase, time)}
        />
      )}

      {/* Under the video once there is a reading to look at, as when it is read again. */}
      {reading?.phases && status}

      {reading?.phases && (
        <Results
          // A new reading starts the form over; a moved phase keeps what was typed.
          key={`results-${generation}`}
          videoKey={videoKey}
          reading={{ ...reading, phases: reading.phases }}
          src={src}
          blob={blob}
        />
      )}

      <DiagnosticsButton />
    </div>
  );
}

function Results({
  videoKey,
  reading,
  src,
  blob,
}: {
  videoKey: string;
  reading: Reading & { phases: NonNullable<Reading["phases"]> };
  src: string;
  blob: Blob;
}) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const navigate = useNavigate();
  const bag = useGolfBag();
  const save = useSaveSwing();
  // From the first tap: making keyframes takes a few seconds before the save is sent, and
  // a second tap meanwhile saved the swing twice.
  const [saving, setSaving] = useState(false);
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

    if (saving) {
      return;
    }

    setSaving(true);

    // Made after reading; after a phase was moved they are made again, from a hidden copy
    // of the video so the one on screen is not seeked (that left it black on an iPhone).
    const keyframes = reading.keyframes ?? (await freshKeyframes(src, reading));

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
        onError: () => {
          setSaving(false);
          toast.error(t.saveFailed);
        },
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
        {/* min-w-0 on the columns too: as grid items they keep their content's width, and
            Safari's date field has a minimum of its own that pushed past the box. */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="swing-date">{t.date}</Label>
            <Input
              id="swing-date"
              type="date"
              // Safari gives a date field its own width and centres the value in it.
              className="block min-h-11 w-full min-w-0 appearance-none [&::-webkit-date-and-time-value]:min-h-[1.5em] [&::-webkit-date-and-time-value]:text-left"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="swing-club">{t.club}</Label>
            <Select value={club} onValueChange={setClub}>
              <SelectTrigger id="swing-club" className="w-full">
                <SelectValue />
              </SelectTrigger>
              {/* Under the field, as a list: aligned over the chosen item it covered the
                  field and spread out oddly on a phone. */}
              <SelectContent position="popper" className="max-h-72">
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
        <Button type="submit" size="cta" pending={saving}>
          {saving ? t.saving : t.save}
        </Button>
      </form>
    </>
  );
}

/** Keyframes from a hidden copy of the video; none if it will not load. */
async function freshKeyframes(
  src: string,
  reading: Reading & { phases: NonNullable<Reading["phases"]> },
) {
  try {
    const hidden = await readingVideo(src);

    try {
      return await captureKeyframes(hidden.video, reading.frames, reading.phases);
    } finally {
      hidden.release();
    }
  } catch (error) {
    note("keyframes failed", { reason: String(error) });
    return [];
  }
}

import { Bookmark, Columns2, Trash2, Undo2, X } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { BackLink } from "@/components/back-link";
import { Chips } from "@/components/chips";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";
import { DrawingLayer } from "../components/drawing-layer";
import { PlayerControls, Scrubber, TimeBadge, VideoFrame } from "../components/video-player";
import { defaultClubs } from "../content/bag";
import { useGolfBag } from "../queries";
import {
  formatSeconds,
  PHASES,
  TOOLS,
  type Shape,
  type SwingPhase,
  type Tool,
} from "../video/geometry";
import {
  ANGLE_LABELS,
  PHASE_INITIALS,
  PHASE_LABELS,
  TOOL_HINTS,
  TOOL_LABELS,
  describe,
} from "../video/labels";
import { useDeleteSwing, useSwing, useSwings, useUpdateSwing, useVideoUrl } from "../video/queries";
import type { CameraAngle, SwingVideo } from "../video/store";
import { useVideoClock } from "../video/use-video-clock";

const en = {
  back: "Video",
  notFound: "There is no such video on this device.",
  cannotPlay: "This browser cannot play the video. Videos from an iPhone play in Safari.",
  untitled: "Swing",
  moments: "Moments",
  markFrame: "Mark this frame",
  unmark: "Remove the marks",
  notMarked: "Not marked yet",
  draw: "Draw",
  undo: "Undo",
  clear: "Clear the drawing",
  details: "Details",
  club: "Club",
  noClub: "No club",
  angle: "Camera",
  note: "Note",
  notePlaceholder: "What you worked on, how it felt",
  compareWith: "Compare with",
  cancel: "Cancel",
  delete: "Delete",
  deleteTitle: "Delete this video?",
  deleteBody: "It is deleted from this device, with its marks and drawing.",
  saveFailed: "The change could not be saved.",
};

const no: typeof en = {
  back: "Video",
  notFound: "Den videoen finnes ikke på denne enheten.",
  cannotPlay:
    "Denne nettleseren kan ikke spille av videoen. Videoer fra en iPhone spilles av i Safari.",
  untitled: "Sving",
  moments: "Øyeblikk",
  markFrame: "Merk dette bildet",
  unmark: "Fjern merkene",
  notMarked: "Ikke merket ennå",
  draw: "Tegn",
  undo: "Angre",
  clear: "Fjern tegningen",
  details: "Detaljer",
  club: "Kølle",
  noClub: "Ingen kølle",
  angle: "Kamera",
  note: "Notat",
  notePlaceholder: "Hva du jobbet med, hvordan det føltes",
  compareWith: "Sammenlign med",
  cancel: "Avbryt",
  delete: "Slett",
  deleteTitle: "Slette denne videoen?",
  deleteBody: "Den slettes fra denne enheten, med merkene og tegningen.",
  saveFailed: "Endringen kunne ikke lagres.",
};

const messages = { en, no };

export function SwingPage() {
  const id = useParams().id ?? "";
  const t = useMessages(messages);
  const swing = useSwing(id);

  return (
    <div className="max-w-3xl">
      <BackLink to="/golf/video" label={t.back} history />
      {swing.isPending ? (
        <Skeleton className="mx-auto aspect-[9/16] max-h-[calc(100svh-22rem)] w-full max-w-sm rounded-2xl md:max-h-[68svh]" />
      ) : !swing.data ? (
        <p className="text-muted-foreground text-sm">{t.notFound}</p>
      ) : (
        <SwingView swing={swing.data} />
      )}
    </div>
  );
}

function SwingView({ swing }: { swing: SwingVideo }) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const url = useVideoUrl(swing.id);
  const video = useRef<HTMLVideoElement>(null);
  const clock = useVideoClock(video, url);
  const update = useUpdateSwing();
  const [tool, setTool] = useState<Tool | null>(null);
  const [failed, setFailed] = useState(false);
  const width = swing.width ?? 1080;
  const height = swing.height ?? 1920;

  const save = (changes: Partial<Omit<SwingVideo, "id">>) =>
    update.mutate({ id: swing.id, changes }, { onError: () => toast.error(t.saveFailed) });

  const marks = PHASES.flatMap((phase) => {
    const time = swing.marks[phase];
    return time === undefined ? [] : [{ phase, time }];
  });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">{swing.club ?? t.untitled}</h1>
        <p className="text-muted-foreground text-sm">{describe(swing, locale)}</p>
      </header>

      <div className="space-y-2">
        <VideoFrame width={width} height={height}>
          {url && (
            <video
              ref={video}
              src={url}
              playsInline
              preload="auto"
              className="absolute inset-0 size-full"
              onError={() => setFailed(true)}
              onClick={tool === null ? clock.togglePlay : undefined}
            />
          )}
          <DrawingLayer
            width={width}
            height={height}
            shapes={swing.shapes}
            tool={tool}
            onAdd={(shape: Shape) => save({ shapes: [...swing.shapes, shape] })}
          />
          <TimeBadge time={clock.time} duration={clock.duration || swing.duration || 0} />
          {failed && (
            <p className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center text-sm text-white">
              {t.cannotPlay}
            </p>
          )}
        </VideoFrame>

        <Scrubber
          value={clock.time}
          max={clock.duration || swing.duration || 0}
          step={clock.frameDuration}
          onSeek={(time) => {
            video.current?.pause();
            clock.seek(time);
          }}
          marks={marks.map(({ phase, time }) => ({
            value: time,
            label: PHASE_INITIALS[phase][locale],
          }))}
        />
        <PlayerControls
          paused={clock.paused}
          rate={clock.rate}
          onTogglePlay={clock.togglePlay}
          onStep={clock.step}
          onRate={clock.setRate}
        />
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="font-semibold">{t.moments}</h2>
          <MarkMenu
            swing={swing}
            onMark={(phase) =>
              save({ marks: { ...swing.marks, [phase]: video.current?.currentTime ?? clock.time } })
            }
            onClear={() => save({ marks: {} })}
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {PHASES.map((phase) => {
            const time = swing.marks[phase];
            return (
              <button
                key={phase}
                type="button"
                disabled={time === undefined}
                onClick={() => {
                  if (time !== undefined) {
                    video.current?.pause();
                    clock.seek(time);
                  }
                }}
                className="press hover:bg-muted flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 text-sm disabled:opacity-50"
              >
                <span className="truncate">{PHASE_LABELS[phase][locale]}</span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {time === undefined ? "–" : formatSeconds(time, locale)}
                </span>
              </button>
            );
          })}
        </div>
        {marks.length === 0 && (
          <p className="text-muted-foreground mt-2 text-[13px]">{t.notMarked}</p>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="font-semibold">{t.draw}</h2>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.undo}
              disabled={swing.shapes.length === 0}
              onClick={() => save({ shapes: swing.shapes.slice(0, -1) })}
            >
              <Undo2 />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.clear}
              disabled={swing.shapes.length === 0}
              onClick={() => save({ shapes: [] })}
            >
              <X />
            </Button>
          </div>
        </div>
        <div role="group" aria-label={t.draw} className="flex flex-wrap gap-1.5">
          {TOOLS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={tool === option}
              // Choosing the tool in use again puts the pen down, so taps play the video.
              onClick={() => setTool(tool === option ? null : option)}
              className={cn(
                "press min-h-11 rounded-full border px-4 text-sm",
                tool === option
                  ? "bg-muted text-highlight border-transparent font-semibold"
                  : "hover:bg-muted",
              )}
            >
              {TOOL_LABELS[option][locale]}
            </button>
          ))}
        </div>
        {tool && (
          <p className="text-muted-foreground mt-2 text-[13px]">{TOOL_HINTS[tool][locale]}</p>
        )}
      </section>

      <Details swing={swing} onSave={save} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <CompareWith swing={swing} />
        <DeleteSwing id={swing.id} />
      </div>
    </div>
  );
}

function MarkMenu({
  swing,
  onMark,
  onClear,
}: {
  swing: SwingVideo;
  onMark: (phase: SwingPhase) => void;
  onClear: () => void;
}) {
  const t = useMessages(messages);
  const { locale } = useLocale();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Bookmark />
          {t.markFrame}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {PHASES.map((phase) => (
          <DropdownMenuItem key={phase} onSelect={() => onMark(phase)}>
            {PHASE_LABELS[phase][locale]}
          </DropdownMenuItem>
        ))}
        {Object.keys(swing.marks).length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onClear}>{t.unmark}</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Details({
  swing,
  onSave,
}: {
  swing: SwingVideo;
  onSave: (changes: Partial<Omit<SwingVideo, "id">>) => void;
}) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const bag = useGolfBag();
  const clubs = (bag.data ?? defaultClubs(locale)).map((club) => club.name);
  // A club renamed or removed from the bag since stays choosable on this video.
  if (swing.club && !clubs.includes(swing.club)) {
    clubs.unshift(swing.club);
  }
  const none = "none";

  return (
    <section className="space-y-4">
      <h2 className="font-semibold">{t.details}</h2>

      <div className="space-y-1.5">
        <Label htmlFor="swing-club">{t.club}</Label>
        <Select
          value={swing.club ?? none}
          onValueChange={(value) => onSave({ club: value === none ? null : value })}
        >
          <SelectTrigger id="swing-club" className="w-full sm:w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={none}>{t.noClub}</SelectItem>
            {clubs.map((club) => (
              <SelectItem key={club} value={club}>
                {club}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-medium">{t.angle}</p>
        <Chips<CameraAngle | null>
          label={t.angle}
          value={swing.angle}
          onChange={(angle) => onSave({ angle: angle === swing.angle ? null : angle })}
          options={(["face-on", "down-the-line"] as const).map((angle) => ({
            value: angle,
            label: ANGLE_LABELS[angle][locale],
          }))}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="swing-note">{t.note}</Label>
        <Input
          id="swing-note"
          defaultValue={swing.note}
          placeholder={t.notePlaceholder}
          onBlur={(event) => {
            if (event.target.value !== swing.note) {
              onSave({ note: event.target.value });
            }
          }}
        />
      </div>
    </section>
  );
}

function CompareWith({ swing }: { swing: SwingVideo }) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const navigate = useNavigate();
  const others = (useSwings().data ?? []).filter((other) => other.id !== swing.id);

  if (others.length === 0) {
    return <span />;
  }

  return (
    <Select
      onValueChange={(other) => void navigate(`/golf/video/compare?a=${swing.id}&b=${other}`)}
    >
      <SelectTrigger aria-label={t.compareWith} className="w-auto">
        <Columns2 className="size-4" />
        <SelectValue placeholder={t.compareWith} />
      </SelectTrigger>
      <SelectContent>
        {others.map((other) => (
          <SelectItem key={other.id} value={other.id}>
            {other.club ?? t.untitled} · {describe(other, locale)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DeleteSwing({ id }: { id: string }) {
  const t = useMessages(messages);
  const remove = useDeleteSwing();
  const navigate = useNavigate();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="text-destructive">
          <Trash2 />
          {t.delete}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.deleteTitle}</AlertDialogTitle>
          <AlertDialogDescription>{t.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(id, {
                onSuccess: () => void navigate("/golf/video", { replace: true }),
                onError: () => toast.error(t.saveFailed),
              })
            }
          >
            {t.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

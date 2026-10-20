import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useSearchParams } from "react-router";
import { BackLink } from "@/components/back-link";
import { Chips } from "@/components/chips";
import { PageHeader } from "@/components/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { DrawingLayer } from "../components/drawing-layer";
import { PlayerControls, Scrubber, TimeBadge, VideoFrame } from "../components/video-player";
import { clamp, PHASES, sharedRange, stepFrames, type SwingPhase } from "../video/geometry";
import { PHASE_LABELS, describe } from "../video/labels";
import { useSwings, useVideoUrl } from "../video/queries";
import type { SwingVideo } from "../video/store";
import { useVideoClock } from "../video/use-video-clock";

const en = {
  back: "Video",
  title: "Side by side",
  subtitle: "Two swings lined up on the same moment, played and stepped together.",
  left: "Left swing",
  right: "Right swing",
  choose: "Choose a swing",
  syncOn: "Line up on",
  start: "Start",
  syncHint: "Mark address or impact on both videos to line them up on that frame.",
  tooFew: "Record at least two swings to compare them.",
  untitled: "Swing",
};

const no: typeof en = {
  back: "Video",
  title: "Side om side",
  subtitle: "To svinger stilt opp på samme øyeblikk, spilt av og trinnvis sammen.",
  left: "Venstre sving",
  right: "Høyre sving",
  choose: "Velg en sving",
  syncOn: "Still opp på",
  start: "Start",
  syncHint: "Merk adresse eller treff på begge videoene for å stille dem opp på det bildet.",
  tooFew: "Ta opp minst to svinger for å sammenligne dem.",
  untitled: "Sving",
};

const messages = { en, no };

type Sync = SwingPhase | "start";

export function ComparePage() {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const swings = useSwings();
  const [params, setParams] = useSearchParams();
  const list = swings.data ?? [];
  const a = list.find((swing) => swing.id === params.get("a")) ?? list[0];
  const b = list.find((swing) => swing.id === params.get("b")) ?? list.find((swing) => swing !== a);

  const choose = (key: "a" | "b", id: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("a", a?.id ?? "");
        next.set("b", b?.id ?? "");
        next.set(key, id);
        return next;
      },
      { replace: true },
    );

  const picker = (key: "a" | "b", value: SwingVideo | undefined, label: string) => (
    <Select value={value?.id} onValueChange={(id) => choose(key, id)}>
      <SelectTrigger aria-label={label} className="w-full min-w-0">
        <SelectValue placeholder={t.choose} />
      </SelectTrigger>
      <SelectContent>
        {list.map((swing) => (
          <SelectItem key={swing.id} value={swing.id}>
            {swing.club ?? t.untitled} · {describe(swing, locale)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="max-w-4xl">
      <BackLink to="/golf/video" label={t.back} history />
      <PageHeader title={t.title} subtitle={t.subtitle} />

      {swings.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : !a || !b ? (
        <p className="text-muted-foreground text-sm">{t.tooFew}</p>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2">
            {picker("a", a, t.left)}
            {picker("b", b, t.right)}
          </div>
          <SideBySide key={`${a.id}:${b.id}`} a={a} b={b} />
        </>
      )}
    </div>
  );
}

function SideBySide({ a, b }: { a: SwingVideo; b: SwingVideo }) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const urlA = useVideoUrl(a.id);
  const urlB = useVideoUrl(b.id);
  const videoA = useRef<HTMLVideoElement>(null);
  const videoB = useRef<HTMLVideoElement>(null);
  const clockA = useVideoClock(videoA, urlA);
  const clockB = useVideoClock(videoB, urlB);

  const shared = PHASES.filter(
    (phase) => a.marks[phase] !== undefined && b.marks[phase] !== undefined,
  );
  const [sync, setSync] = useState<Sync>(
    shared.includes("impact") ? "impact" : (shared[0] ?? "start"),
  );
  const syncA = sync === "start" ? 0 : (a.marks[sync] ?? 0);
  const syncB = sync === "start" ? 0 : (b.marks[sync] ?? 0);
  const range = sharedRange(
    syncA,
    clockA.duration || a.duration || 0,
    syncB,
    clockB.duration || b.duration || 0,
  );
  // The shared clock: 0 is the chosen moment, negative before it.
  const time = clamp(clockA.time - syncA, range.start, range.end);

  const seek = (shared: number) => {
    videoA.current?.pause();
    videoB.current?.pause();
    const target = clamp(shared, range.start, range.end);
    clockA.seek(syncA + target);
    clockB.seek(syncB + target);
  };

  // Both videos show the chosen moment when it changes (and when they load).
  const ready = Boolean(urlA && urlB);
  useEffect(() => {
    if (ready) {
      seek(0);
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- only when the moment changes
  }, [sync, ready]);

  useLockstep(videoA, videoB, syncA, syncB, range.end, !clockA.paused);

  const togglePlay = () => {
    const first = videoA.current;
    const second = videoB.current;
    if (!first || !second) {
      return;
    }
    if (!first.paused) {
      first.pause();
      second.pause();
      return;
    }
    const from = time >= range.end - clockA.frameDuration ? range.start : time;
    first.currentTime = syncA + from;
    second.currentTime = syncB + from;
    void first.play().catch(() => undefined);
    void second.play().catch(() => undefined);
  };

  const pane = (
    swing: SwingVideo,
    url: string | null | undefined,
    ref: RefObject<HTMLVideoElement | null>,
    badge?: ReactNode,
  ) => (
    <figure className="min-w-0">
      <VideoFrame width={swing.width ?? 1080} height={swing.height ?? 1920}>
        {url && (
          <video
            ref={ref}
            src={url}
            playsInline
            muted
            preload="auto"
            className="absolute inset-0 size-full"
            onClick={togglePlay}
          />
        )}
        <DrawingLayer
          width={swing.width ?? 1080}
          height={swing.height ?? 1920}
          shapes={swing.shapes}
        />
        {badge}
      </VideoFrame>
      <figcaption className="text-muted-foreground mt-1 truncate text-center text-xs">
        {swing.club ?? t.untitled} · {describe(swing, locale)}
      </figcaption>
    </figure>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {pane(a, urlA, videoA, <TimeBadge time={time} />)}
        {pane(b, urlB, videoB)}
      </div>

      <Scrubber
        value={time}
        min={range.start}
        max={range.end}
        step={clockA.frameDuration}
        onSeek={seek}
        marks={sync === "start" ? [] : [{ value: 0, label: PHASE_LABELS[sync][locale] }]}
      />
      <PlayerControls
        paused={clockA.paused}
        rate={clockA.rate}
        onTogglePlay={togglePlay}
        // `seek` keeps it within the time both videos have.
        onStep={(frames) =>
          seek(stepFrames(syncA + time, frames, clockA.frameDuration, Infinity) - syncA)
        }
        onRate={(rate) => {
          clockA.setRate(rate);
          clockB.setRate(rate);
        }}
      />
      <div className="space-y-1.5 pt-2">
        <p className="text-sm font-medium">{t.syncOn}</p>
        <Chips<Sync>
          label={t.syncOn}
          value={sync}
          onChange={setSync}
          options={[
            { value: "start", label: t.start },
            ...shared.map((phase) => ({ value: phase, label: PHASE_LABELS[phase][locale] })),
          ]}
        />
        {shared.length === 0 && <p className="text-muted-foreground text-[13px]">{t.syncHint}</p>}
      </div>
    </div>
  );
}

/**
 * Keeps the second video on the first while they play: two videos started together drift
 * apart by a frame or two, which is all a swing comparison is about. Stops both at the end
 * of the time they share.
 */
function useLockstep(
  first: RefObject<HTMLVideoElement | null>,
  second: RefObject<HTMLVideoElement | null>,
  syncFirst: number,
  syncSecond: number,
  end: number,
  playing: boolean,
) {
  useEffect(() => {
    if (!playing) {
      return;
    }
    let frame = 0;
    const check = () => {
      const a = first.current;
      const b = second.current;
      if (a && b) {
        const shared = a.currentTime - syncFirst;
        if (shared >= end || a.ended) {
          a.pause();
          b.pause();
          return;
        }
        if (b.paused !== a.paused) {
          void (a.paused ? Promise.resolve(b.pause()) : b.play().catch(() => undefined));
        }
        if (Math.abs(b.currentTime - (syncSecond + shared)) > 0.06 && !b.seeking) {
          b.currentTime = syncSecond + shared;
        }
      }
      frame = requestAnimationFrame(check);
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [first, second, syncFirst, syncSecond, end, playing]);
}

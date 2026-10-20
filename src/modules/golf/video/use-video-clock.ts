import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { DEFAULT_FRAME_DURATION, estimateFrameDuration, stepFrames } from "./geometry";

export type VideoClock = {
  time: number;
  duration: number;
  paused: boolean;
  rate: number;
  /** Seconds per frame: measured while the video plays, 1/30 until then. */
  frameDuration: number;
  togglePlay: () => void;
  setRate: (rate: number) => void;
  /** Pauses and moves `frames` frames on, or back when negative. */
  step: (frames: number) => void;
  seek: (time: number) => void;
};

/**
 * A video element's clock as React state, smooth while playing (one update per frame shown,
 * not four a second), with the controls a swing needs. Seeks come in faster than a phone
 * decodes frames, so only the latest waits while one is under way.
 */
export function useVideoClock(ref: RefObject<HTMLVideoElement | null>, src: unknown): VideoClock {
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [paused, setPaused] = useState(true);
  const [rate, setRateState] = useState(1);
  const [frameDuration, setFrameDuration] = useState(DEFAULT_FRAME_DURATION);
  const pending = useRef<number | null>(null);
  const gaps = useRef<number[]>([]);
  const measured = useRef(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) {
      return;
    }
    gaps.current = [];
    measured.current = false;
    setFrameDuration(DEFAULT_FRAME_DURATION);

    let frameRequest: number | null = null;
    let lastMediaTime: number | null = null;
    const onFrame = (_now: number, metadata: VideoFrameCallbackMetadata) => {
      setTime(metadata.mediaTime);
      if (!measured.current && lastMediaTime !== null) {
        gaps.current.push(Math.abs(metadata.mediaTime - lastMediaTime));
        const estimate = gaps.current.length >= 30 ? estimateFrameDuration(gaps.current) : null;
        if (estimate !== null) {
          measured.current = true;
          setFrameDuration(estimate);
        }
      }
      lastMediaTime = metadata.mediaTime;
      frameRequest = video.requestVideoFrameCallback(onFrame);
    };

    const sync = () => {
      setTime(video.currentTime);
      setPaused(video.paused);
      setRateState(video.playbackRate);
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration);
      }
    };
    const onSeeked = () => {
      sync();
      const next = pending.current;
      if (next !== null) {
        pending.current = null;
        video.currentTime = next;
      }
    };
    const onPlay = () => {
      sync();
      lastMediaTime = null;
      if ("requestVideoFrameCallback" in video && frameRequest === null) {
        frameRequest = video.requestVideoFrameCallback(onFrame);
      }
    };
    const onPause = () => {
      sync();
      if (frameRequest !== null) {
        video.cancelVideoFrameCallback(frameRequest);
        frameRequest = null;
      }
    };

    const listeners: [string, () => void][] = [
      ["loadedmetadata", sync],
      ["durationchange", sync],
      ["ratechange", sync],
      ["timeupdate", () => !("requestVideoFrameCallback" in video) && sync()],
      ["seeked", onSeeked],
      ["play", onPlay],
      ["pause", onPause],
      ["ended", onPause],
    ];
    for (const [event, listener] of listeners) {
      video.addEventListener(event, listener);
    }
    sync();
    return () => {
      for (const [event, listener] of listeners) {
        video.removeEventListener(event, listener);
      }
      if (frameRequest !== null) {
        video.cancelVideoFrameCallback(frameRequest);
      }
    };
  }, [ref, src]);

  const seek = useCallback(
    (target: number) => {
      const video = ref.current;
      if (!video) {
        return;
      }
      setTime(target);
      if (video.seeking) {
        pending.current = target;
        return;
      }
      pending.current = null;
      video.currentTime = target;
    },
    [ref],
  );

  const step = useCallback(
    (frames: number) => {
      const video = ref.current;
      if (!video) {
        return;
      }
      video.pause();
      const from = pending.current ?? video.currentTime;
      seek(stepFrames(from, frames, frameDuration, video.duration || 0));
    },
    [ref, seek, frameDuration],
  );

  const togglePlay = useCallback(() => {
    const video = ref.current;
    if (!video) {
      return;
    }
    if (video.paused) {
      if (video.ended || video.currentTime >= video.duration - 0.01) {
        video.currentTime = 0;
      }
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [ref]);

  const setRate = useCallback(
    (next: number) => {
      if (ref.current) {
        ref.current.playbackRate = next;
      }
    },
    [ref],
  );

  return { time, duration, paused, rate, frameDuration, togglePlay, setRate, step, seek };
}

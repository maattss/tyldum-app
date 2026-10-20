import type { CameraAngle, Phases, PoseFrame, SwingPhase } from "../domain/swing";

/**
 * Swing videos kept on this phone, in IndexedDB: a phone's 4K clip is tens of megabytes,
 * too much to send anywhere, and it is only needed where it was recorded. What was read
 * from a video is kept with it, so opening it again does not read it again.
 */
export type StoredVideo = {
  key: string;
  blob: Blob;
  name: string;
  /** When it was added here, as an ISO timestamp. */
  addedAt: string;
  reading: Reading | null;
};

/** The body in each frame, and what was made of it. */
export type Reading = {
  frames: PoseFrame[];
  /** Width over height, as the video shows (after any rotation). */
  aspect: number;
  phases: Phases | null;
  cameraAngle: CameraAngle;
  /**
   * A small JPEG of each phase, made right after reading while the video is decoded, so
   * saving needs no more seeking (each seek in a phone's 4K video takes a moment).
   */
  keyframes?: { phase: SwingPhase; image: string }[];
};

const DATABASE = "tyldum-golf";
const STORE = "videos";
/**
 * Readings apart from their videos (version 2): a reading is saved after each read and
 * each phase moved by hand, and with the video it rewrote the whole 4K clip every time.
 * A video stored before keeps its reading inline, read as a fallback.
 */
const READINGS = "readings";

type ReadingRow = { key: string; reading: Reading };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 2);

    request.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        request.result.createObjectStore(STORE, { keyPath: "key" });
      }

      if (event.oldVersion < 2) {
        request.result.createObjectStore(READINGS, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB would not open"));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
  name: string = STORE,
): Promise<T> {
  const db = await open();

  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(name, mode).objectStore(name));

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
    });
  } finally {
    db.close();
  }
}

export async function addVideo(file: File): Promise<StoredVideo> {
  const video: StoredVideo = {
    key: crypto.randomUUID(),
    blob: file,
    name: file.name,
    addedAt: new Date().toISOString(),
    reading: null,
  };

  await run("readwrite", (store) => store.put(video));

  return video;
}

export async function getVideo(key: string): Promise<StoredVideo | null> {
  const [video, row] = await Promise.all([
    run<StoredVideo | undefined>("readonly", (store) => store.get(key)),
    run<ReadingRow | undefined>("readonly", (store) => store.get(key), READINGS),
  ]);

  return video ? { ...video, reading: row?.reading ?? video.reading } : null;
}

/** Every video on this phone, newest first. */
export async function listVideos(): Promise<StoredVideo[]> {
  const [all, rows] = await Promise.all([
    run<StoredVideo[]>("readonly", (store) => store.getAll()),
    run<ReadingRow[]>("readonly", (store) => store.getAll(), READINGS),
  ]);
  const readings = new Map(rows.map((row) => [row.key, row.reading]));

  return all
    .map((video) => ({ ...video, reading: readings.get(video.key) ?? video.reading }))
    .toSorted((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
}

/** Saves one after another, so a quick second phase move cannot be overwritten by the first. */
let saving: Promise<unknown> = Promise.resolve();

export function saveReading(key: string, reading: Reading): Promise<void> {
  const next = saving.then(() =>
    run("readwrite", (store) => store.put({ key, reading } satisfies ReadingRow), READINGS),
  );

  saving = next.catch(() => undefined);

  return next.then(() => undefined);
}

export async function deleteVideo(key: string): Promise<void> {
  await Promise.all([
    run("readwrite", (store) => store.delete(key)),
    run("readwrite", (store) => store.delete(key), READINGS),
  ]);
}

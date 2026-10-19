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

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB would not open"));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();

  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));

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
  return (await run<StoredVideo | undefined>("readonly", (store) => store.get(key))) ?? null;
}

/** Every video on this phone, newest first. */
export async function listVideos(): Promise<StoredVideo[]> {
  const all = await run<StoredVideo[]>("readonly", (store) => store.getAll());

  return all.toSorted((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
}

export async function saveReading(key: string, reading: Reading): Promise<void> {
  const video = await getVideo(key);

  if (video !== null) {
    await run("readwrite", (store) => store.put({ ...video, reading }));
  }
}

export async function deleteVideo(key: string): Promise<void> {
  await run("readwrite", (store) => store.delete(key));
}

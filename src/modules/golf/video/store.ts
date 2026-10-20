import type { Shape, SwingPhase } from "./geometry";

/** Which way the camera looked: at the chest, or along the target line from behind. */
export type CameraAngle = "face-on" | "down-the-line";

/**
 * A swing video's details. The video itself lives in its own store, so listing swings
 * never reads the videos.
 */
export type SwingVideo = {
  id: string;
  /** When it was recorded or added, as an ISO timestamp. */
  createdAt: string;
  /** The club's name as the bag names it. */
  club: string | null;
  angle: CameraAngle | null;
  note: string;
  mimeType: string;
  /** In bytes. */
  size: number;
  /** In seconds, and the frame in pixels; null when the browser could not read them. */
  duration: number | null;
  width: number | null;
  height: number | null;
  /** A small JPEG of the first frames as a data URL, for the list. */
  thumbnail: string | null;
  /** Times in seconds marked as moments of the swing. */
  marks: Partial<Record<SwingPhase, number>>;
  shapes: Shape[];
};

/**
 * Swing videos stay on the device, in IndexedDB: they are far too big for the database,
 * and nobody else needs them. Clearing the browser's data for the site deletes them.
 */
const DATABASE = "tyldum-golf-video";
const SWINGS = "swings";
const VIDEOS = "videos";

let opening: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(SWINGS, { keyPath: "id" });
      request.result.createObjectStore(VIDEOS);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = null;
      reject(request.error ?? new Error("IndexedDB did not open"));
    };
  });
  return opening;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB write failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB write aborted"));
  });
}

/** Every swing, newest first. */
export async function listSwings(): Promise<SwingVideo[]> {
  const db = await database();
  const swings = await done(
    db.transaction(SWINGS).objectStore(SWINGS).getAll() as IDBRequest<SwingVideo[]>,
  );
  return swings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getSwing(id: string): Promise<SwingVideo | null> {
  const db = await database();
  const swing = await done(
    db.transaction(SWINGS).objectStore(SWINGS).get(id) as IDBRequest<SwingVideo | undefined>,
  );
  return swing ?? null;
}

export async function getVideo(id: string): Promise<Blob | null> {
  const db = await database();
  const blob = await done(
    db.transaction(VIDEOS).objectStore(VIDEOS).get(id) as IDBRequest<Blob | undefined>,
  );
  return blob ?? null;
}

/** Keeps a new swing and its video together, or neither. */
export async function addSwing(swing: SwingVideo, video: Blob): Promise<void> {
  const db = await database();
  const transaction = db.transaction([SWINGS, VIDEOS], "readwrite");
  transaction.objectStore(SWINGS).put(swing);
  transaction.objectStore(VIDEOS).put(video, swing.id);
  await committed(transaction);
}

export async function updateSwing(
  id: string,
  changes: Partial<Omit<SwingVideo, "id">>,
): Promise<SwingVideo> {
  const db = await database();
  const transaction = db.transaction(SWINGS, "readwrite");
  const store = transaction.objectStore(SWINGS);
  const current = await done(store.get(id) as IDBRequest<SwingVideo | undefined>);
  if (current === undefined) {
    throw new Error(`No swing ${id}`);
  }
  const next = { ...current, ...changes };
  store.put(next);
  await committed(transaction);
  return next;
}

export async function deleteSwing(id: string): Promise<void> {
  const db = await database();
  const transaction = db.transaction([SWINGS, VIDEOS], "readwrite");
  transaction.objectStore(SWINGS).delete(id);
  transaction.objectStore(VIDEOS).delete(id);
  await committed(transaction);
}

/**
 * Asks the browser not to clear the videos when space runs low. Safari decides by itself
 * (it grants it to sites in use), so the answer only says how safe they are.
 */
export async function persistStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** How much the site stores on the device, in bytes, if the browser says. */
export async function storageUsed(): Promise<number | null> {
  try {
    return (await navigator.storage?.estimate?.())?.usage ?? null;
  } catch {
    return null;
  }
}

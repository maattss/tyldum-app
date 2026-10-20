import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  addSwing,
  deleteSwing,
  getSwing,
  getVideo,
  listSwings,
  persistStorage,
  storageUsed,
  updateSwing,
  type SwingVideo,
} from "./store";
import { readVideo } from "./thumbnail";

/** Swing videos come from the device, not the server, but are cached the same way. */
const keys = {
  all: ["golf", "videos"],
  list: ["golf", "videos", "list"],
  one: (id: string) => ["golf", "videos", "one", id],
  usage: ["golf", "videos", "usage"],
} as const;

const local = { staleTime: Infinity, retry: false, networkMode: "always" } as const;

export function useSwings() {
  return useQuery({ ...local, queryKey: keys.list, queryFn: listSwings });
}

export function useSwing(id: string) {
  return useQuery({ ...local, queryKey: keys.one(id), queryFn: () => getSwing(id) });
}

export function useStorageUsed() {
  return useQuery({ ...local, queryKey: keys.usage, queryFn: storageUsed });
}

/** An address the video element can play the stored video from, while the page shows. */
export function useVideoUrl(id: string | undefined): string | null | undefined {
  // Tagged with the id it is for, so a new id shows nothing until its video is read.
  const [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null);

  useEffect(() => {
    if (id === undefined) {
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    void getVideo(id).then(
      (blob) => {
        if (cancelled) {
          return;
        }
        objectUrl = blob ? URL.createObjectURL(blob) : null;
        setLoaded({ id, url: objectUrl });
      },
      () => !cancelled && setLoaded({ id, url: null }),
    );
    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [id]);

  return loaded !== null && loaded.id === id ? loaded.url : undefined;
}

/** Keeps a recorded or chosen video on the device; answers with the new swing. */
export function useAddSwing() {
  const client = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async ({ file, club }: { file: File; club: string | null }) => {
      const details = await readVideo(file);
      const swing: SwingVideo = {
        id: crypto.randomUUID(),
        createdAt: new Date(file.lastModified || Date.now()).toISOString(),
        club,
        angle: null,
        note: "",
        mimeType: file.type || "video/mp4",
        size: file.size,
        ...details,
        marks: {},
        shapes: [],
      };
      await addSwing(swing, file);
      void persistStorage();
      return swing;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useUpdateSwing() {
  const client = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: ({ id, changes }: { id: string; changes: Partial<Omit<SwingVideo, "id">> }) =>
      updateSwing(id, changes),
    // Drawing and marking save on every change, so the answer goes straight into the cache.
    onSuccess: (swing) => {
      client.setQueryData(keys.one(swing.id), swing);
      client.setQueryData<SwingVideo[]>(keys.list, (list) =>
        list?.map((item) => (item.id === swing.id ? swing : item)),
      );
    },
  });
}

export function useDeleteSwing() {
  const client = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: deleteSwing,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  });
}

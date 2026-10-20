import { Camera, Columns2, Upload, Video } from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { ListRow } from "@/components/list-row";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, type Locale } from "@/lib/i18n/locale";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { describe } from "../video/labels";
import { useAddSwing, useStorageUsed, useSwings } from "../video/queries";
import type { SwingVideo } from "../video/store";

const en = {
  title: "Video",
  subtitle: "Film a swing, go through it frame by frame, draw on it, and put two side by side.",
  record: "Record",
  upload: "Choose video",
  compare: "Compare",
  adding: "Saving the video…",
  addFailed: "The video could not be saved on this device.",
  loadFailed: "The videos on this device could not be read.",
  empty: "No swings yet. Film one from the side or from behind, the whole body in the picture.",
  untitled: "Swing",
  onDevice: (size: string) =>
    `The videos stay on this device (${size} used); nothing is uploaded. Clearing the browser's data for the site deletes them.`,
  onDeviceNoSize:
    "The videos stay on this device; nothing is uploaded. Clearing the browser's data for the site deletes them.",
};

const no: typeof en = {
  title: "Video",
  subtitle:
    "Film en sving, gå gjennom den bilde for bilde, tegn på den, og sett to ved siden av hverandre.",
  record: "Ta opp",
  upload: "Velg video",
  compare: "Sammenlign",
  adding: "Lagrer videoen …",
  addFailed: "Videoen kunne ikke lagres på denne enheten.",
  loadFailed: "Videoene på denne enheten kunne ikke leses.",
  empty: "Ingen svinger ennå. Film en forfra eller bakfra, med hele kroppen i bildet.",
  untitled: "Sving",
  onDevice: (size: string) =>
    `Videoene blir på denne enheten (${size} brukt); ingenting lastes opp. Sletter du nettleserens data for siden, forsvinner de.`,
  onDeviceNoSize:
    "Videoene blir på denne enheten; ingenting lastes opp. Sletter du nettleserens data for siden, forsvinner de.",
};

const messages = { en, no };

export function VideoPage() {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const swings = useSwings();
  const used = useStorageUsed();
  const add = useAddSwing();
  const navigate = useNavigate();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    const saving = toast.loading(t.adding);
    add.mutate(
      { file, club: null },
      {
        onSuccess: (swing) => {
          toast.dismiss(saving);
          void navigate(`/golf/video/${swing.id}`);
        },
        onError: () => toast.error(t.addFailed, { id: saving }),
      },
    );
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <div className="mb-6 flex flex-wrap gap-2">
        {/* `capture` opens the camera straight away; without it a phone offers its library. */}
        <input
          ref={camera}
          type="file"
          accept="video/*"
          capture="environment"
          hidden
          onChange={onFile}
        />
        <input ref={library} type="file" accept="video/*" hidden onChange={onFile} />
        <Button pending={add.isPending} onClick={() => camera.current?.click()}>
          <Camera />
          {t.record}
        </Button>
        <Button variant="outline" disabled={add.isPending} onClick={() => library.current?.click()}>
          <Upload />
          {t.upload}
        </Button>
        {(swings.data?.length ?? 0) >= 2 && (
          <Button asChild variant="outline">
            <Link to="/golf/video/compare">
              <Columns2 />
              {t.compare}
            </Link>
          </Button>
        )}
      </div>

      {swings.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : swings.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : swings.data.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.empty}</p>
      ) : (
        <ul className="divide-y">
          {swings.data.map((swing) => (
            <li key={swing.id}>
              <ListRow
                to={`/golf/video/${swing.id}`}
                leading={<Thumbnail swing={swing} />}
                title={swing.club ?? t.untitled}
                meta={describe(swing, locale)}
              />
            </li>
          ))}
        </ul>
      )}

      <p className="text-muted-foreground mt-6 text-[13px]">
        {used.data ? t.onDevice(formatBytes(used.data, locale)) : t.onDeviceNoSize}
      </p>
    </div>
  );
}

export function Thumbnail({ swing, className }: { swing: SwingVideo; className?: string }) {
  return swing.thumbnail ? (
    <img
      src={swing.thumbnail}
      alt=""
      className={className ?? "h-16 w-12 shrink-0 rounded-lg bg-black object-cover"}
    />
  ) : (
    <span
      className={
        className ??
        "bg-muted text-muted-foreground flex h-16 w-12 shrink-0 items-center justify-center rounded-lg"
      }
    >
      <Video className="size-5" />
    </span>
  );
}

function formatBytes(bytes: number, locale: Locale): string {
  const megabytes = bytes / 1_000_000;
  return megabytes >= 1000
    ? `${new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 }).format(megabytes / 1000)} GB`
    : `${Math.max(1, Math.round(megabytes))} MB`;
}

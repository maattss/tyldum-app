import { Plus, X } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useLocation } from "react-router";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { overKeyboard, useKeyboard } from "@/lib/typing";
import { useVisibleModules } from "@/modules";

const en = {
  open: "Quick actions",
  title: "Quick",
  description: "Note something down or start the next session.",
  close: "Close",
};

const no: typeof en = {
  open: "Hurtigvalg",
  title: "Hurtigvalg",
  description: "Skriv ned noe, eller start neste økt.",
  close: "Lukk",
};

const messages = { en, no };

// Loaded on the first tap, so the start of the app does not carry the to-do and training
// code for a sheet that is opened now and then.
const Actions = lazy(() => import("./quick-actions-sheet"));

/**
 * The round glass button beside the tab bar, for what is done most from anywhere: a
 * to-do noted down, the next session started. Only what the shown modules offer; none,
 * no button.
 */
export function QuickActions() {
  const visible = useVisibleModules();
  const { pathname } = useLocation();
  // Open on the page it was opened on, so a page opened from the sheet (a workout
  // started) closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const keyboard = useKeyboard();
  const t = useMessages(messages);
  const todo = visible.some((module) => module.id === "todo");
  const training = visible.some((module) => module.id === "training");

  if (!todo && !training) {
    return null;
  }

  return (
    <Sheet open={open} onOpenChange={(next) => setOpenOn(next ? pathname : null)}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={t.open}
          className="glass press text-highlight flex size-15 shrink-0 items-center justify-center rounded-full"
        >
          <Plus className="size-6" strokeWidth={2.4} />
        </button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-w-2xl gap-0 rounded-t-2xl p-0 pb-[max(env(safe-area-inset-bottom),1rem)]"
        style={overKeyboard(keyboard, 8)}
      >
        <SheetHeader className="flex-row items-start justify-between gap-3">
          <div className="min-w-0">
            <SheetTitle>{t.title}</SheetTitle>
            <SheetDescription>{t.description}</SheetDescription>
          </div>
          <SheetClose asChild>
            <Button variant="secondary" size="sm" className="shrink-0">
              <X />
              {t.close}
            </Button>
          </SheetClose>
        </SheetHeader>
        <Suspense fallback={<Skeleton className="mx-4 h-32" />}>
          <Actions todo={todo} training={training} />
        </Suspense>
      </SheetContent>
    </Sheet>
  );
}

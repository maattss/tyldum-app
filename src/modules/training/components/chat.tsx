import { LoaderCircle, SendHorizontal } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ChatTurn = { role: "user" | "assistant"; content: string };

/** The conversation, newest at the bottom, scrolled there whenever it grows. */
export function ChatLog({
  turns,
  thinking,
  thinkingLabel,
  docked = false,
  children,
}: {
  turns: ChatTurn[];
  thinking: boolean;
  thinkingLabel: string;
  /** In a sheet, which scrolls on its own with the message box below it. */
  docked?: boolean;
  /** Shown after the last message, e.g. a proposal to accept. */
  children?: ReactNode;
}) {
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Not smooth: on an iPhone a smooth scroll fights the keyboard as it opens and closes,
    // and the conversation jumps.
    end.current?.scrollIntoView({ block: "end" });
  }, [turns.length, thinking, children]);

  return (
    <div className="space-y-3" aria-live="polite">
      {turns.map((turn, index) => (
        <div
          key={index}
          className={cn("flex", turn.role === "user" ? "justify-end" : "justify-start")}
        >
          <p
            className={cn(
              "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap",
              turn.role === "user"
                ? "bg-accent text-accent-foreground rounded-br-md"
                : "bg-card rounded-bl-md",
            )}
          >
            {turn.content}
          </p>
        </div>
      ))}
      {thinking && (
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <LoaderCircle className="size-4 animate-spin" />
          {thinkingLabel}
        </div>
      )}
      {children}
      {/* Scrolled to with room below, clear of the pinned message box and the tab bar. */}
      <div ref={end} className={docked ? "scroll-mb-4" : "scroll-mb-44 md:scroll-mb-24"} />
    </div>
  );
}

/**
 * Where the user writes. Enter sends and Shift+Enter makes a new line, except on a phone,
 * whose keyboard has no Shift worth reaching for: there the send button sends.
 */
export function ChatComposer({
  placeholder,
  sendLabel,
  disabled,
  docked = false,
  onSend,
}: {
  placeholder: string;
  sendLabel: string;
  disabled: boolean;
  /** At the bottom of a sheet rather than pinned over the page's tab bar. */
  docked?: boolean;
  /** False when the message did not get through: it goes back in the box to try again. */
  onSend: (message: string) => Promise<boolean>;
}) {
  const [text, setText] = useState("");

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const message = text.trim();

    if (message === "" || disabled) {
      return;
    }

    setText("");

    if (!(await onSend(message))) {
      // Unless something new has been typed in the meantime.
      setText((current) => current || message);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      // On a page, pinned above the phone's tab bar (bottom offset + its 4rem + a gap), so
      // it can be reached without scrolling to the end of a long conversation. While typing
      // the tab bar steps aside for the keyboard (see typing.ts), and the box drops to it.
      className={cn(
        "bg-background flex items-end gap-2 rounded-2xl border p-2",
        !docked &&
          "sticky bottom-[calc(max(env(safe-area-inset-bottom),1.25rem)+4.5rem)] z-30 shadow-lg shadow-black/10 in-data-typing:bottom-2 md:bottom-4",
      )}
    >
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            !event.shiftKey &&
            window.matchMedia("(pointer: fine)").matches
          ) {
            event.preventDefault();
            void submit();
          }
        }}
        placeholder={placeholder}
        rows={1}
        maxLength={2000}
        className="placeholder:text-muted-foreground max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-base outline-none md:text-sm"
        style={{ fieldSizing: "content" } as React.CSSProperties}
      />
      <Button
        type="submit"
        size="icon"
        aria-label={sendLabel}
        disabled={disabled || text.trim() === ""}
      >
        <SendHorizontal />
      </Button>
    </form>
  );
}

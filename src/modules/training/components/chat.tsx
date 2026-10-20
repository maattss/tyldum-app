import { LoaderCircle, SendHorizontal } from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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

/** The message box's tallest, in pixels: about seven lines, then it scrolls. */
const MAX_HEIGHT = 168;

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
  const box = useRef<HTMLTextAreaElement>(null);

  // One line to start, growing with what is written up to about seven: by hand, as
  // Safari does not size a textarea to its content (`field-sizing`).
  useLayoutEffect(() => {
    const element = box.current;

    if (element) {
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
    }
  }, [text]);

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
        "bg-background flex items-end gap-1.5 rounded-3xl border p-1",
        !docked &&
          "sticky bottom-[calc(max(env(safe-area-inset-bottom),1.25rem)+4.5rem)] z-30 shadow-lg shadow-black/10 in-data-typing:bottom-2 md:bottom-4",
      )}
    >
      <textarea
        ref={box}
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
        className="placeholder:text-muted-foreground block flex-1 resize-none bg-transparent py-1.5 pl-3 text-base leading-6 outline-none md:text-sm"
      />
      <Button
        type="submit"
        size="icon"
        className="size-9 shrink-0 rounded-full md:size-9"
        aria-label={sendLabel}
        disabled={disabled || text.trim() === ""}
      >
        <SendHorizontal />
      </Button>
    </form>
  );
}

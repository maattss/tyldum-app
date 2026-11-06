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
import { stripMarkdown } from "../domain/plain-text";

export type ChatTurn = { role: "user" | "assistant"; content: string };

/**
 * The conversation, newest at the bottom, scrolled there whenever a message is added. A
 * reply being written follows the end as it grows, unless the user has scrolled up to
 * read something else.
 */
export function ChatLog({
  turns,
  writing = null,
  thinking,
  thinkingLabel,
  children,
}: {
  turns: ChatTurn[];
  /** The coach's reply so far, while it is written. */
  writing?: string | null;
  thinking: boolean;
  thinkingLabel: string;
  /** Shown after the last message, e.g. a proposal to accept. */
  children?: ReactNode;
}) {
  const end = useRef<HTMLDivElement>(null);
  // Whether the end is on screen, so a growing reply only scrolls a reader who is there.
  const atEnd = useRef(true);

  useEffect(() => {
    const marker = end.current;

    if (!marker) {
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      atEnd.current = entry?.isIntersecting ?? true;
    });

    observer.observe(marker);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // Not smooth: on an iPhone a smooth scroll fights the keyboard as it opens and closes,
    // and the conversation jumps.
    end.current?.scrollIntoView({ block: "end" });
  }, [turns.length, thinking, children]);

  useEffect(() => {
    if (writing && atEnd.current) {
      end.current?.scrollIntoView({ block: "end" });
    }
  }, [writing]);

  return (
    <div className="space-y-3" aria-live="polite">
      {turns.map((turn, index) => (
        <Bubble key={index} role={turn.role}>
          {turn.content}
        </Bubble>
      ))}
      {writing ? (
        <Bubble role="assistant">{stripMarkdown(writing)}</Bubble>
      ) : (
        thinking && (
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <LoaderCircle className="size-4 animate-spin" />
            {thinkingLabel}
          </div>
        )
      )}
      {children}
      {/* Scrolled to with a little room below. */}
      <div ref={end} className="scroll-mb-4" />
    </div>
  );
}

function Bubble({ role, children }: { role: ChatTurn["role"]; children: ReactNode }) {
  return (
    <div className={cn("flex", role === "user" ? "justify-end" : "justify-start")}>
      {/* The app's card for the coach, a brass tint for what was asked, as the close-the-month
          link: corners as sharp as everything else, the speaker's corner sharper still. */}
      <p
        className={cn(
          "max-w-[85%] rounded-xl border px-3.5 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap",
          role === "user"
            ? "border-highlight/30 bg-highlight/10 rounded-br-sm"
            : "bg-card rounded-bl-sm border-(--card-border)",
        )}
      >
        {children}
      </p>
    </div>
  );
}

/** The message box's tallest, in pixels: about seven lines, then it scrolls. */
const MAX_HEIGHT = 168;

/**
 * Where the user writes. Enter sends, on a phone too (its key reads "Send"); Shift+Enter
 * makes a new line on a keyboard that has one. The keyboard stays up after a message is
 * sent, as in a messaging app.
 */
export function ChatComposer({
  placeholder,
  sendLabel,
  disabled,
  onSend,
}: {
  placeholder: string;
  sendLabel: string;
  disabled: boolean;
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
      className="bg-card focus-within:border-highlight/50 flex items-end gap-1.5 rounded-xl border border-(--card-border) p-1 transition-colors"
    >
      <textarea
        ref={box}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // Not while a word is being composed (Japanese, Chinese, dictation's candidates).
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void submit();
          }
        }}
        enterKeyHint="send"
        placeholder={placeholder}
        rows={1}
        maxLength={2000}
        className="placeholder:text-muted-foreground block flex-1 resize-none bg-transparent py-1.5 pl-3 text-base leading-6 outline-none md:text-sm"
      />
      <Button
        type="submit"
        size="icon"
        className="size-9 shrink-0 md:size-9"
        aria-label={sendLabel}
        // Keep the focus in the box. Otherwise the press takes it, the keyboard drops, the
        // sheet and the box move with it before the finger lifts, and the tap misses the
        // button: it took a second tap to send.
        onPointerDown={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
        disabled={disabled || text.trim() === ""}
      >
        <SendHorizontal />
      </Button>
    </form>
  );
}

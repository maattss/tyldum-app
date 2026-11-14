import {
  type CSSProperties,
  type FocusEvent,
  type TouchEvent,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";

/**
 * Marks the page with `data-typing` on <html> while a text field has focus on a touch
 * screen, where the keyboard is up. The phone's tab bar then steps aside and a pinned
 * message box drops to the keyboard (`in-data-typing:`), instead of both stacking over it
 * and leaving a sliver of the page.
 */
export function watchTyping(root: HTMLElement = document.documentElement): () => void {
  const touch = window.matchMedia("(pointer: coarse)");
  const update = () => {
    const field = document.activeElement;
    const typing =
      touch.matches &&
      isTextField(field) &&
      // Gone from the page (its page was left): Safari sends no focusout for that.
      field.isConnected;

    root.toggleAttribute("data-typing", typing);
  };

  document.addEventListener("focusin", update);
  // After focus has moved on: focusout fires before the next field has it.
  document.addEventListener("focusout", () => setTimeout(update));

  return update;
}

/**
 * On going to another page: put the keyboard away and look again. A field focused when
 * its page is left is removed without Safari sending focusout, which left `data-typing`
 * on and the tab bar hidden on the next page until another field was tapped.
 */
export function leaveTyping(update: () => void): void {
  const field = document.activeElement;

  if (isTextField(field)) {
    field.blur();
  }

  update();
}

function isTextField(field: EventTarget | null): field is HTMLElement {
  return (
    field instanceof HTMLElement &&
    (field.isContentEditable ||
      field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && TEXT_TYPES.has(field.type)))
  );
}

/** Inputs that bring up the keyboard; a checkbox or a date picker does not. */
const TEXT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number"]);

/**
 * What the on-screen keyboard leaves visible, in the layout viewport's pixels (where a
 * fixed panel is placed): its top and its height. Null without a keyboard.
 *
 * Measured from the visual viewport only, wherever Safari has panned it: seen 2026-11-08
 * (iOS 26), the keyboard pans the visual viewport down until the layout viewport's
 * bottom meets the keyboard, so a fixed panel's `bottom: 0` is just above the keyboard
 * and nothing of the layout viewport is behind it. The earlier measure, how much of the
 * layout viewport the keyboard covers, then read as no keyboard at all, and the coach's
 * sheet kept its full height, its header above the screen.
 */
export function useKeyboard(): { top: number; height: number } | null {
  const covered = useSyncExternalStore(subscribe, keyboardHeight, () => 0);
  const top = useSyncExternalStore(subscribe, visibleTop, () => 0);
  const height = useSyncExternalStore(subscribe, visibleHeight, () => 0);

  return covered > KEYBOARD_MIN ? { top, height } : null;
}

/**
 * A sheet with a message box at its bottom (the coach's), kept still as the keyboard
 * comes and goes: its top stays where it is, and its bottom is on the keyboard.
 *
 * Safari pans the page to bring a focused field clear of the keyboard, sliding it there,
 * and tells where it panned to before or after the slide, never during. A sheet placed by
 * that was a slide out of step: it dropped to the middle of the screen and back each time
 * the keyboard came or went (seen 2026-11-08; following it frame by frame did not help).
 * So Safari is given no reason to pan: the sheet is made as short as the keyboard will
 * leave it before the field takes the focus, by the keyboard's height from last time (half
 * the screen the first time, corrected once it is up), and the field is focused from here
 * once that is drawn. Leaving the field, the sheet is full height again at once, under the
 * keyboard as it goes.
 *
 * Spread `handlers` on the sheet; `reset` when it closes, as nothing blurs then.
 */
export function useSheetOverKeyboard(gap: number) {
  const [typing, setTyping] = useState(false);
  const measured = useSyncExternalStore(subscribe, keyboardHeight, () => 0);
  const top = useSyncExternalStore(subscribe, visibleTop, () => 0);
  const up = measured > KEYBOARD_MIN;

  useEffect(() => {
    if (typing && up) {
      rememberKeyboard(measured);
    }
  }, [typing, up, measured]);

  const style: CSSProperties = typing
    ? {
        // Should Safari pan after all, the sheet goes with it.
        top: top + gap,
        bottom: "auto",
        height: window.innerHeight - (up ? measured : rememberedKeyboard()) - gap,
      }
    : { top: gap };

  return {
    typing,
    style,
    reset: () => setTyping(false),
    handlers: {
      onTouchEnd(event: TouchEvent) {
        const field = event.target;

        // A tap on the field, not the end of a scroll (which cannot be cancelled), and not
        // while it has the focus already: then taps place the cursor as usual.
        if (isTextField(field) && document.activeElement !== field && event.cancelable) {
          event.preventDefault();
          flushSync(() => setTyping(true));
          field.focus({ preventScroll: true });
        }
      },
      onFocus(event: FocusEvent) {
        if (isTextField(event.target) && window.matchMedia("(pointer: coarse)").matches) {
          setTyping(true);
        }
      },
      onBlur(event: FocusEvent) {
        if (!isTextField(event.relatedTarget)) {
          setTyping(false);
        }
      },
    },
  };
}

const KEYBOARD_KEY = "tyldum-keyboard-height";
let keyboardLastTime: number | null = null;

function rememberedKeyboard(): number {
  if (keyboardLastTime === null) {
    try {
      keyboardLastTime = Number(localStorage.getItem(KEYBOARD_KEY)) || 0;
    } catch {
      keyboardLastTime = 0;
    }
  }

  return keyboardLastTime || Math.round(window.innerHeight / 2);
}

function rememberKeyboard(height: number): void {
  if (height === keyboardLastTime) {
    return;
  }

  keyboardLastTime = height;

  try {
    localStorage.setItem(KEYBOARD_KEY, String(height));
  } catch {
    // Private mode or a full store: the estimate serves.
  }
}

/** Less than any keyboard, more than Safari's toolbars coming and going. */
const KEYBOARD_MIN = 100;

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;

  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);

  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

function keyboardHeight(): number {
  const viewport = window.visualViewport;

  return viewport ? Math.round(window.innerHeight - viewport.height) : 0;
}

function visibleTop(): number {
  return Math.round(window.visualViewport?.offsetTop ?? 0);
}

function visibleHeight(): number {
  return Math.round(window.visualViewport?.height ?? window.innerHeight);
}

/**
 * A panel at the bottom of the screen (the coach's page and sheet) while the keyboard is
 * up: exactly what is visible, less `gap` at the top, so its header stays on screen and
 * its message box sits on the keyboard. Undefined without a keyboard, for the panel's own
 * layout.
 */
export function overKeyboard(
  keyboard: { top: number; height: number } | null,
  gap = 0,
): CSSProperties | undefined {
  return keyboard
    ? { top: keyboard.top + gap, bottom: "auto", height: keyboard.height - gap }
    : undefined;
}

import { type CSSProperties, useSyncExternalStore } from "react";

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

function isTextField(field: Element | null): field is HTMLElement {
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
 * What is visible of the page, keyboard or not, in the layout viewport's pixels: its top
 * and its height. A panel placed by this (`overKeyboard`) keeps its top where it is while
 * the keyboard comes and goes, and only its bottom moves.
 */
export function useVisibleArea(): { top: number; height: number } {
  const top = useSyncExternalStore(subscribe, visibleTop, () => 0);
  const height = useSyncExternalStore(subscribe, visibleHeight, () => 0);

  return { top, height };
}

/** Less than any keyboard, more than Safari's toolbars coming and going. */
const KEYBOARD_MIN = 100;

/**
 * Changes to what is visible. Safari tells the end of the keyboard's slide, not the
 * frames between, and a panel placed by it lagged a slide behind (seen 2026-11-08: the
 * coach's sheet dropped to the middle and back). So for a moment after a field gains or
 * loses focus, and after each change, it is also read on every frame.
 */
function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  let frame = 0;
  let until = 0;
  const follow = () => {
    onChange();
    frame = performance.now() < until ? requestAnimationFrame(follow) : 0;
  };
  const watch = () => {
    until = performance.now() + FOLLOW_MS;

    if (!frame) {
      frame = requestAnimationFrame(follow);
    }
  };
  const changed = () => {
    onChange();
    watch();
  };

  viewport?.addEventListener("resize", changed);
  viewport?.addEventListener("scroll", changed);
  document.addEventListener("focusin", watch);
  document.addEventListener("focusout", watch);

  return () => {
    cancelAnimationFrame(frame);
    viewport?.removeEventListener("resize", changed);
    viewport?.removeEventListener("scroll", changed);
    document.removeEventListener("focusin", watch);
    document.removeEventListener("focusout", watch);
  };
}

/** Longer than the keyboard's slide. */
const FOLLOW_MS = 800;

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

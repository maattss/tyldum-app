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
 * Where the on-screen keyboard leaves room, in pixels: how much of the bottom of the
 * layout viewport it covers (a fixed panel at `bottom: 0`, a sheet, sits behind an
 * iPhone's keyboard unless lifted by this much) and how tall the visible part is (the
 * page may also be scrolled up, so a panel taller than this loses its top, and its close
 * button, off screen). Null without a keyboard.
 */
export function useKeyboard(): { inset: number; height: number } | null {
  const inset = useSyncExternalStore(subscribe, keyboardInset, () => 0);
  const height = useSyncExternalStore(subscribe, visibleHeight, () => 0);

  return inset > 0 ? { inset, height } : null;
}

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;

  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);

  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

function keyboardInset(): number {
  const viewport = window.visualViewport;

  return viewport
    ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
    : 0;
}

function visibleHeight(): number {
  return Math.round(window.visualViewport?.height ?? window.innerHeight);
}

/**
 * A panel at the bottom of the screen (the coach's page and sheet) while the keyboard is
 * up: it reaches down behind the keyboard, padded up clear of it, and no higher than what
 * is visible, less `gap`. Lifting the panel above the keyboard instead left the page
 * showing between them, since an iPhone's keyboard and its bar above are see-through
 * around the keys. Undefined without a keyboard, for the panel's own layout.
 */
export function overKeyboard(
  keyboard: { inset: number; height: number } | null,
  gap = 0,
): CSSProperties | undefined {
  return keyboard
    ? { bottom: 0, height: keyboard.height + keyboard.inset - gap, paddingBottom: keyboard.inset }
    : undefined;
}

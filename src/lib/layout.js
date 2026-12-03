import { FOCUSED_VIEWS } from "../app/views.js";
import { state } from "./state.js";

export function gameGesturesLocked() {
  return FOCUSED_VIEWS.includes(state.view);
}

// Keep one-finger scrolling, but avoid accidental game zoom on touch screens,
// trackpads, and Safari's gesture events. Menus retain normal browser zoom.
export function preventGameZoom(event) {
  if (!gameGesturesLocked()) return;
  const zoomKey =
    event.type === "keydown" &&
    (event.ctrlKey || event.metaKey) &&
    ["+", "=", "-", "0"].includes(event.key);
  if (
    event.type.startsWith("gesture") ||
    (event.type === "wheel" && event.ctrlKey) ||
    zoomKey
  )
    event.preventDefault();
}

["gesturestart", "gesturechange", "wheel", "keydown"].forEach((event) => {
  document.addEventListener(event, preventGameZoom, { passive: false });
});

// The empty band nearest the middle of the screen, clear of text and controls.
export function freeFeedbackTop(height) {
  const viewHeight = window.innerHeight || 0;
  const blocked = [...document.querySelectorAll(".adventure-header, .bottom-nav, #screenStage *")]
    .filter(
      (el) =>
        el.matches(".adventure-header, .bottom-nav, button, a, input") ||
        [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()),
    )
    .map((el) => el.getBoundingClientRect())
    .filter((rect) => rect.width && rect.height)
    .sort((a, b) => a.top - b.top);
  const middle = viewHeight / 2 - height / 2;
  let best = null;
  let free = 0;
  const consider = (top, bottom) => {
    if (bottom - top < height + 16) return;
    const y = Math.min(Math.max(middle, top + 8), bottom - height - 8);
    if (best === null || Math.abs(y - middle) < Math.abs(best - middle)) best = y;
  };
  blocked.forEach((rect) => {
    consider(free, rect.top);
    free = Math.max(free, rect.bottom);
  });
  consider(free, viewHeight);
  return best;
}
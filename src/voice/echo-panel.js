// Which Tirukan panel is open, if any. EchoPanel.jsx draws it over any screen.
import { stopSpeech } from "../lib/audio.js";

let target = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export function subscribeEchoPanel(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const echoPanelTarget = () => target;

// next: { text, reference?, key, latin?, onNext?, nextLabel? }
export function openEchoPanel(next) {
  stopSpeech();
  target = { ...next, id: (target?.id || 0) + 1 };
  notify();
}
export function closeEchoPanel() {
  if (!target) return;
  target = null;
  notify();
  document.getElementById("btnEcho")?.focus({ preventScroll: true });
}

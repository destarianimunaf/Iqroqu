import { worldIcon } from "../data/world-icons.js";
import { activeSpeech, ensureCtx } from "./audio.js";

// Bunyi tombol memakai AudioContext musik yang sama: tanpa unduhan atau timer.
export const EFFECTS_KEY = "iqroqu-effects-v1";
export let effectsOn = true;
try {
  effectsOn = localStorage.getItem(EFFECTS_KEY) !== "off";
} catch (_) {}
export let lastButtonSound = -Infinity;

export function playButtonSound() {
  if (!effectsOn) return;
  try {
    const ctx = ensureCtx();
    if (!ctx || ctx.state === "closed") return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    // Avoid layered pops from double taps, without delaying navigation or speech.
    if (now - lastButtonSound < 0.045) return;
    lastButtonSound = now;
    const tone = ctx.createOscillator();
    const volume = ctx.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(780, now);
    tone.frequency.exponentialRampToValueAtTime(520, now + 0.055);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.linearRampToValueAtTime(activeSpeech ? 0.012 : 0.035, now + 0.006);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    tone.connect(volume);
    volume.connect(ctx.destination);
    tone.onended = () => {
      tone.disconnect();
      volume.disconnect();
    };
    tone.start(now);
    tone.stop(now + 0.075);
  } catch (_) {
    /* Suara opsional tidak boleh menghalangi tombol. */
  }
}

export function toggleEffects() {
  effectsOn = !effectsOn;
  try {
    localStorage.setItem(EFFECTS_KEY, effectsOn ? "on" : "off");
  } catch (_) {}
  if (effectsOn) playButtonSound();
}

// Capture before a screen replaces its tapped button. Native click also covers
// keyboard activation; pointerdown + click would play twice on touch devices.
document.addEventListener(
  "click",
  (event) => {
    if (!event.isTrusted) return;
    const button = event.target.closest?.("button");
    if (!button || button.matches(":disabled, [aria-disabled='true']")) return;
    playButtonSound();
    if (button.querySelector?.(".icon-arrow")) spreadStars(button);
  },
  true,
);

// "Next" buttons scatter a few small stars. The burst lives on <body>, so it keeps
// playing when the screen re-renders and removes the tapped button.
export function spreadStars(button) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const icon = button.querySelector(".icon-arrow").getBoundingClientRect();
  const burst = document.createElement("div");
  burst.className = "star-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${icon.left + icon.width / 2}px`;
  burst.style.top = `${icon.top + icon.height / 2}px`;
  burst.innerHTML = [-70, -40, -15, 10, 35, 60, 85]
    .map(
      (angle, i) =>
        `<span style="--angle:${angle}deg;--size:${8 + (i % 3) * 3}px">${worldIcon("star")}</span>`,
    )
    .join("");
  document.body.append(burst);
  setTimeout(() => burst.remove(), 650);
}

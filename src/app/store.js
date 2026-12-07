// The app keeps one mutable `state` object (src/lib/state.js). Game logic changes
// it and then calls render(); React screens subscribe through useAppVersion().
import { stopEcho } from "../voice/echo-session.js";
import { closeEchoPanel } from "../voice/echo-panel.js";
import { stopRaceLoop } from "../games/race.js";
import { clearAudioNote, stopSpeech } from "../lib/audio.js";
import { gameStepTimers, resetLessonAdvance, state } from "../lib/state.js";
import { NO_CHILD_VIEWS } from "../family/cloud.js";
import { familyStartView } from "../family/navigation.js";

let version = 0;
let renderCount = 0;
const listeners = new Set();

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function getVersion() {
  return version;
}
// Each render() draws the screen fresh, like a page turn; refresh() only updates it.
export function getRenderCount() {
  return renderCount;
}

// Redraws the current screen without stopping anything (used by timers such as the race clock).
export function refresh() {
  version += 1;
  listeners.forEach((listener) => listener());
}

// Navigation and game steps: stop what belongs to the old screen, then redraw.
export function render({ preserveSpeech = false } = {}) {
  stopRaceLoop();
  stopEcho();
  closeEchoPanel();
  resetLessonAdvance();
  // In-place game redraws may keep reading; navigation uses the default stop.
  if (!preserveSpeech) stopSpeech();
  // Notes and retry buttons belong to the screen that showed them, as in the old full redraw.
  clearAudioNote();
  // A pending game response must not redraw a screen the player has left.
  gameStepTimers.forEach((timer) => clearTimeout(timer));
  gameStepTimers.clear();
  // With several children, nothing is played until this launch's player is picked.
  if (!NO_CHILD_VIEWS.includes(state.view) && familyStartView() === "profiles") state.view = "profiles";
  renderCount += 1;
  refresh();
}

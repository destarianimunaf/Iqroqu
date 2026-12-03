// Where "Kembali" goes from each screen, and which screens are live (audio or a
// timer is running, so a window resize must not redraw them). No entry: dashboard.
import { activeChild } from "../family/profiles.js";
import { state } from "../lib/state.js";

const lessonParent = () => (state.category === "quran" ? "quran" : "category-home");

export const VIEW_RULES = {
  "category-home": { back: () => "topics" },
  lesson: { back: lessonParent, live: true },
  gamehub: { back: lessonParent },
  quiz: { back: () => "gamehub", live: true },
  match: { back: () => "gamehub", live: true },
  order: { back: () => "gamehub", live: true },
  tf: { back: () => "gamehub", live: true },
  sheet: { back: () => "gamehub", live: true },
  reader: { back: () => "quran", live: true },
  challenge: { back: () => state.challenge.returnTo, live: true },
  race: { back: () => state.race.returnTo, live: true },
  playlab: { back: () => state.lab.returnTo, live: true },
  echo: { back: () => state.echo.returnTo, live: true },
  pengaturan: { back: () => "parent" },
  gate: { back: () => (state.gate.returnTo === "parent" ? "dashboard" : state.gate.returnTo) },
  "child-form": { back: () => state.childForm.returnTo },
  parent: { back: () => (activeChild() ? "dashboard" : "profiles") },
};

// Focused play: the bottom dock steps aside and accidental zoom is blocked.
export const FOCUSED_VIEWS = [
  "lesson",
  "gamehub",
  "quiz",
  "match",
  "order",
  "tf",
  "sheet",
  "reader",
  "challenge",
  "race",
  "playlab",
  "echo",
];

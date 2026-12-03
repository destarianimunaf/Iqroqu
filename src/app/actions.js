// What the shared buttons do (routes, pages, topics, favorites, activities, Kembali).
import { startEchoGame } from "../voice/echo-game.js";
import { openRace } from "../games/race.js";
import { PLAYLAB_TYPES, startPlayLab } from "../games/playlab.js";
import {
  goTo,
  launchActivity,
  openModule,
  pages,
  pendingActivity,
  saveAge,
  setPendingActivity,
} from "../lib/learning.js";
import { state, toggleFavorite } from "../lib/state.js";
import { render } from "./store.js";
import { VIEW_RULES } from "./views.js";

export function route(view) {
  setPendingActivity(null);
  goTo(view);
}
export function turnPage(key, step) {
  pages[key] = Math.max(0, (pages[key] || 0) + step);
  render();
}
export function openTopic(key) {
  goTo(key === "quran" && !pendingActivity ? "quran" : "category-home", key);
}
export function openGame(category, id) {
  openModule(category, id, "gamehub");
}
export function flipFavorite(category, id) {
  toggleFavorite(category, id);
  render();
}
export function chooseAge(id) {
  saveAge(id);
  render();
}
// Free games start at once; topic games first ask which topic to play with.
export function startActivity(type) {
  if (PLAYLAB_TYPES.includes(type)) startPlayLab(type);
  else if (type === "race") openRace();
  else if (type === "echo") startEchoGame();
  else if (state.view === "gamehub") launchActivity(type, state.jilidId);
  else {
    setPendingActivity(type);
    goTo("topics");
  }
}
export function goBack() {
  const back = VIEW_RULES[state.view]?.back;
  if (back) state.view = back();
  else {
    state.view = "dashboard";
    setPendingActivity(null);
  }
  render();
}

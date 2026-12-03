import { TOPIC_META } from "../data/adventures.js";
import { APP_DATA } from "../data/lessons.js";

// State layar, progres, favorit, XP, dan streak. Tanpa akun atau server.
export const PROGRESS_KEY = "iqro-ceria-progress-v2";
export const MUSIC_KEY = "iqro-ceria-music";

export let state = {
  view: "dashboard",
  category: null,
  jilidId: null,
  cardIndex: 0,
  quiz: null,
  match: null,
  order: null,
  tf: null,
};
export const gameStepTimers = new Set();
export let lessonAdvancing = false;
export let lessonAdvanceId = 0;
export function resetLessonAdvance() {
  lessonAdvancing = false;
  lessonAdvanceId += 1;
}
// Starts the short "next card" animation; returns its id so a stale finish is ignored.
export function beginLessonAdvance() {
  lessonAdvancing = true;
  return ++lessonAdvanceId;
}
export function scheduleGameStep(callback, delay) {
  const timer = setTimeout(() => {
    gameStepTimers.delete(timer);
    callback();
  }, delay);
  gameStepTimers.add(timer);
}

// ---------------- Progress (localStorage, tanpa akun) ----------------
export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
  } catch (e) {
    return {};
  }
}
export function saveProgress(p) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch (e) {
    /* localStorage tidak tersedia */
  }
}
export function progKey(cat, modId) {
  return cat + ":" + modId;
}
export function getProgress(cat, modId) {
  const p = loadProgress();
  return p[progKey(cat, modId)] || { seen: [], selesai: false };
}
export function getResumeCardIndex(cat, modId) {
  const mod = APP_DATA[cat].modules.find((m) => m.id === modId);
  if (!mod) return 0;
  const seen = getProgress(cat, modId).seen;
  return Math.max(
    0,
    mod.kartu.findIndex((_, i) => !seen.includes(i)),
  );
}
export function markCardSeen(cat, modId, cardIdx) {
  const p = loadProgress();
  const key = progKey(cat, modId);
  if (!p[key]) p[key] = { seen: [], selesai: false };
  const isNew = !p[key].seen.includes(cardIdx);
  if (isNew) p[key].seen.push(cardIdx);
  const mod = APP_DATA[cat].modules.find((m) => m.id === modId);
  const wasSelesai = p[key].selesai;
  if (mod && p[key].seen.length >= mod.kartu.length) p[key].selesai = true;
  saveProgress(p);
  if (isNew) addXP(2);
  if (mod && p[key].selesai && !wasSelesai) addXP(15);
}
// Cek apakah sebuah modul terkunci (belum boleh diakses) — modul pertama
// dalam kategori selalu terbuka, modul berikutnya terbuka setelah modul
// sebelumnya "selesai" (semua kartunya sudah dipelajari).
export function isModuleLocked(cat, modules, index) {
  // Topics and Quran are freely explorable. Only authored learning paths gate stages.
  if (typeof TOPIC_META !== "undefined" && TOPIC_META[cat]?.mode !== "path") return false;
  if (index === 0) return false;
  const prevMod = modules[index - 1];
  return !getProgress(cat, prevMod.id).selesai;
}

// ---------------- Favorit (tanpa akun, tersimpan di perangkat) ----------------
export const FAVORIT_KEY = "iqro-ceria-favorit";
export function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAVORIT_KEY)) || [];
  } catch (e) {
    return [];
  }
}
export function saveFavorites(arr) {
  try {
    localStorage.setItem(FAVORIT_KEY, JSON.stringify(arr));
  } catch (e) {}
}
export function isFavorite(cat, modId) {
  return loadFavorites().includes(cat + ":" + modId);
}
export function toggleFavorite(cat, modId) {
  const key = cat + ":" + modId;
  let favs = loadFavorites();
  favs = favs.includes(key) ? favs.filter((f) => f !== key) : [...favs, key];
  saveFavorites(favs);
}

// ---------------- XP & Streak (gaya Duolingo, tanpa akun) ----------------
export const XP_KEY = "iqro-ceria-xp";
export const STREAK_KEY = "iqro-ceria-streak";
export const DAILY_XP_KEY = "iqroqu-daily-xp";
export function getDailyXP() {
  try {
    const daily = JSON.parse(localStorage.getItem(DAILY_XP_KEY));
    return daily && daily.date === todayStr() ? Math.max(0, Number(daily.xp) || 0) : 0;
  } catch (e) {
    return 0;
  }
}
export function getXP() {
  const v = parseInt(localStorage.getItem(XP_KEY) || "0", 10);
  return isNaN(v) ? 0 : v;
}
export function addXP(amount) {
  try {
    const total = getXP() + amount;
    localStorage.setItem(XP_KEY, String(total));
    localStorage.setItem(DAILY_XP_KEY, JSON.stringify({ date: todayStr(), xp: getDailyXP() + amount }));
    bumpStreak();
  } catch (e) {}
}
export function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
export function bumpStreak() {
  try {
    const data = JSON.parse(localStorage.getItem(STREAK_KEY) || "null") || { count: 0, last: null };
    const today = todayStr();
    if (data.last === today) return; // sudah dihitung hari ini
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yestStr = yest.getFullYear() + "-" + (yest.getMonth() + 1) + "-" + yest.getDate();
    data.count = data.last === yestStr ? data.count + 1 : 1;
    data.last = today;
    localStorage.setItem(STREAK_KEY, JSON.stringify(data));
  } catch (e) {}
}
export function getStreak() {
  try {
    const data = JSON.parse(localStorage.getItem(STREAK_KEY) || "null") || { count: 0, last: null };
    return data.count;
  } catch (e) {
    return 0;
  }
}

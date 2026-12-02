// Profil anak dalam satu keluarga. Anak tidak punya akun: profil hanya berisi
// nama panggilan, kelompok usia, dan avatar; akun Google milik orang tua.
//
// Progres anak yang sedang main tetap di kunci localStorage biasa yang dipakai
// state.js, learning.js, dan recorder.js. Saat ganti anak, kunci-kunci itu disalin
// ke profil anak sebelumnya, lalu diganti dengan milik anak berikutnya.
const FAMILY_KEY = "iqroqu-family-v1";
const CHILD_PICKED_KEY = "iqroqu-child-picked"; // sessionStorage: ask who plays once per launch
const CHILD_KEYS = [PROGRESS_KEY, FAVORIT_KEY, XP_KEY, STREAK_KEY, DAILY_XP_KEY, PROFILE_KEY, CHALLENGE_KEY, VOICE_BEST_KEY];
const CHILD_NAME_MAX = 20;
const PARENT_GATE_MINUTES = 10;

function loadFamily() {
  try {
    const family = JSON.parse(localStorage.getItem(FAMILY_KEY));
    if (family && Array.isArray(family.profiles)) return { removed: [], parent: null, ownerUid: null, ...family };
  } catch (_) { /* Rusak atau tidak tersedia: mulai keluarga baru. */ }
  return { profiles: [], activeId: null, removed: [], parent: null, ownerUid: null };
}
function saveFamily(family) {
  try { localStorage.setItem(FAMILY_KEY, JSON.stringify(family)); } catch (_) {}
}
function activeChild(family = loadFamily()) {
  return family.profiles.find((child) => child.id === family.activeId) || null;
}

function readChildData() {
  const data = {};
  for (const key of CHILD_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return data;
}
function writeChildData(data = {}) {
  for (const key of CHILD_KEYS) {
    if (data[key] === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, data[key]);
  }
}
// Copies the playing child's live progress into their profile.
function snapshotActiveChild(family) {
  const child = activeChild(family);
  if (!child) return family;
  const data = readChildData();
  if (JSON.stringify(data) !== JSON.stringify(child.data || {})) {
    child.data = data;
    child.updatedAt = Date.now();
  }
  return family;
}

function cleanChildName(name) {
  return String(name || "").replace(/\s+/g, " ").trim().slice(0, CHILD_NAME_MAX);
}
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function newChildId() {
  return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// The first child keeps the progress already on this device.
function addChild({ name, age, avatar }) {
  const family = snapshotActiveChild(loadFamily());
  const first = !family.profiles.length;
  const data = first ? readChildData() : {};
  data[PROFILE_KEY] = age;
  const child = { id: newChildId(), name: cleanChildName(name), age, avatar: Number(avatar) || 0, data, updatedAt: Date.now() };
  family.profiles.push(child);
  if (first) {
    family.activeId = child.id;
    writeChildData(data);
  }
  saveFamily(family);
  familyChanged();
  return child;
}
function updateChild(id, { name, age, avatar }) {
  const family = snapshotActiveChild(loadFamily());
  const child = family.profiles.find((c) => c.id === id);
  if (!child) return;
  Object.assign(child, { name: cleanChildName(name), age, avatar: Number(avatar) || 0, updatedAt: Date.now() });
  child.data = { ...child.data, [PROFILE_KEY]: age };
  if (family.activeId === id) localStorage.setItem(PROFILE_KEY, age);
  saveFamily(family);
  familyChanged();
}
function removeChild(id) {
  const family = loadFamily();
  family.profiles = family.profiles.filter((c) => c.id !== id);
  family.removed = [...new Set([...family.removed, id])];
  if (family.activeId === id) {
    const next = family.profiles[0] || null;
    family.activeId = next?.id || null;
    writeChildData(next?.data);
  }
  saveFamily(family);
  familyChanged();
}
function switchChild(id) {
  const family = snapshotActiveChild(loadFamily());
  const child = family.profiles.find((c) => c.id === id);
  if (!child) return;
  if (family.activeId !== id) {
    family.activeId = id;
    writeChildData(child.data);
  }
  saveFamily(family);
  try { sessionStorage.setItem(CHILD_PICKED_KEY, id); } catch (_) {}
  familyChanged();
}
function childPickedThisLaunch() {
  try { return !!sessionStorage.getItem(CHILD_PICKED_KEY); } catch (_) { return false; }
}

// Profiles from two devices: the newer copy of each child wins, and a child
// removed on either device stays removed.
function mergeFamilies(local, remote) {
  if (!remote) return local;
  const removed = [...new Set([...(local.removed || []), ...(remote.removed || [])])];
  const byId = new Map();
  for (const child of [...(remote.profiles || []), ...local.profiles]) {
    const known = byId.get(child.id);
    if (!known || (child.updatedAt || 0) > (known.updatedAt || 0)) byId.set(child.id, child);
  }
  const profiles = [...byId.values()].filter((child) => !removed.includes(child.id));
  const activeId = profiles.some((c) => c.id === local.activeId) ? local.activeId : null;
  return { ...local, profiles, removed, activeId };
}

function childStats(child) {
  const data = child.data || {};
  const parse = (key, fallback) => {
    try { return JSON.parse(data[key]) ?? fallback; } catch (_) { return fallback; }
  };
  const progress = parse(PROGRESS_KEY, {});
  const voices = Object.values(parse(VOICE_BEST_KEY, {}));
  return {
    xp: Number(data[XP_KEY]) || 0,
    streak: parse(STREAK_KEY, {}).count || 0,
    modulesDone: Object.values(progress).filter((m) => m.selesai).length,
    cardsSeen: Object.values(progress).reduce((sum, m) => sum + (m.seen?.length || 0), 0),
    readingsRight: voices.filter((level) => level === "benar").length,
    exams: Object.keys(parse(CHALLENGE_KEY, {})).length,
  };
}

// Parental gate: a sum a young child cannot answer, asked before sign-in,
// adding children, and the parent area.
let parentUnlockedAt = 0;
function parentUnlocked() {
  return Date.now() - parentUnlockedAt < PARENT_GATE_MINUTES * 60000;
}
function parentGateQuestion() {
  const a = 3 + Math.floor(Math.random() * 7);
  const b = 3 + Math.floor(Math.random() * 7);
  const answer = a * b;
  const choices = shuffle([answer, answer + a, Math.max(1, answer - b)]);
  return { text: `${a} × ${b}`, answer, choices };
}

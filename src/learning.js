// Navigasi dunia dan penyimpanan tambahan. Kunci progres versi lama tidak berubah.
const PROFILE_KEY = "iqroqu-age-v1";
const CHALLENGE_KEY = "iqroqu-challenges-v1";
const pages = {};
let pendingActivity = null;
let readerHidden = false;
let readerTranslation = false;
let readerMeaningIndex = 0;
// Scrapbook motion for the next reader render: "open", "next", "prev", or "".
let readerTurn = "";
function ageGroup() {
  return (
    AGE_GROUPS.find((a) => a.id === localStorage.getItem(PROFILE_KEY)) ||
    AGE_GROUPS[1]
  );
}
function saveAge(id) {
  if (AGE_GROUPS.some((a) => a.id === id))
    localStorage.setItem(PROFILE_KEY, id);
}
function pageSize() {
  if (window.innerHeight < 360) return 1;
  // Short phones show one generous choice, rather than shrinking every label.
  if (window.innerWidth < 700 && window.innerHeight < 760) return 1;
  return window.innerWidth < 700 || window.innerHeight < 600 ? 2 : 6;
}
function pageItems(key, items, size = pageSize()) {
  const count = Math.max(1, Math.ceil(items.length / size));
  pages[key] = Math.max(0, Math.min(pages[key] || 0, count - 1));
  return items.slice(pages[key] * size, (pages[key] + 1) * size);
}
function pager(key, count, size = pageSize()) {
  const total = Math.max(1, Math.ceil(count / size));
  const page = Math.max(0, Math.min(pages[key] || 0, total - 1));
  return `<div class="page-controls" aria-label="Halaman pilihan"><button class="round-control" data-page="${key}" data-step="-1" ${page === 0 ? "disabled" : ""} aria-label="Halaman sebelumnya">${worldIcon("left")}</button><span>Halaman <b>${page + 1}</b> / ${total}</span><button class="round-control" data-page="${key}" data-step="1" ${page + 1 >= total ? "disabled" : ""} aria-label="Halaman berikutnya">${worldIcon("arrow")}</button></div>`;
}
function goTo(view, category) {
  if (category) state.category = category;
  state.view = view;
  render();
}
function openModule(category, id, target = "lesson") {
  const modules = APP_DATA[category]?.modules;
  const index = modules?.findIndex((mod) => mod.id === id) ?? -1;
  if (index < 0) return;
  // Free games do not unlock the learning trail, even from an old favorite.
  if (
    !pendingActivity &&
    target === "lesson" &&
    isModuleLocked(category, modules, index)
  ) {
    goTo("category-home", category);
    return;
  }
  state.category = category;
  state.jilidId = id;
  state.cardIndex = getResumeCardIndex(category, id);
  readerHidden = false;
  readerTranslation = false;
  readerMeaningIndex = 0;
  readerTurn = "open";
  if (pendingActivity) {
    const activity = pendingActivity;
    pendingActivity = null;
    launchActivity(activity, id);
    return;
  }
  goTo(category === "quran" && target === "lesson" ? "reader" : target);
}
function recommendedAdventure() {
  for (const category of ["iqro", "sholat", "arab", "doa", "tajwid", "nabi"]) {
    const cat = APP_DATA[category];
    const module = cat.modules.find(
      (m, i) =>
        !isModuleLocked(category, cat.modules, i) &&
        !getProgress(category, m.id).selesai,
    );
    if (module) return { category, module };
  }
  return { category: "quran", module: APP_DATA.quran.modules[0] };
}
function challengeScores() {
  try {
    return JSON.parse(localStorage.getItem(CHALLENGE_KEY)) || {};
  } catch (_) {
    return {};
  }
}
function rewardChallenge(key, score, total) {
  const scores = challengeScores();
  const previous = scores[key] || { score: 0, total };
  const improvement = Math.max(0, score - previous.score);
  if (improvement) addXP(improvement * 3);
  if (!scores[key] || score > previous.score) {
    scores[key] = { score, total };
    try {
      localStorage.setItem(CHALLENGE_KEY, JSON.stringify(scores));
    } catch (_) {
      /* Private mode. */
    }
  }
  return improvement * 3;
}
function launchActivity(type, moduleId) {
  if (PLAYLAB_TYPES.includes(type)) {
    startPlayLab(type);
    return;
  }
  if (type === "echo") {
    startEchoGame();
    return;
  }
  state.jilidId = moduleId;
  const starters = {
    quiz: startQuiz,
    match: startMatch,
    order: startOrder,
    tf: startTF,
    sheet: startSheet,
  };
  if (starters[type]) starters[type](moduleId);
  else startExtraActivity(type, state.category, moduleId);
}

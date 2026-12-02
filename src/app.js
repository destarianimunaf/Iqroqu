// Titik masuk aplikasi: pilih layar, pasang tombol kembali, lalu mulai.

// Every screen in one table: how it is drawn, where "Kembali" goes, and
// whether it is live (audio or a timer is running, so a resize must not redraw).
// A screen without `back` returns to the dashboard.
const lessonParent = () => (state.category === "quran" ? "quran" : "category-home");
const VIEWS = {
  dashboard: { render: renderDashboard },
  topics: { render: renderTopics },
  "category-home": { render: renderCategoryHome, back: () => "topics" },
  lesson: { render: renderLesson, back: lessonParent, live: true },
  gamehub: { render: renderGameHub, back: lessonParent },
  quiz: { render: renderQuiz, back: () => "gamehub", live: true },
  match: { render: renderMatch, back: () => "gamehub", live: true },
  order: { render: renderOrder, back: () => "gamehub", live: true },
  tf: { render: renderTF, back: () => "gamehub", live: true },
  sheet: { render: renderSheet, back: () => "gamehub", live: true },
  quran: { render: renderQuranHome },
  reader: { render: renderQuranReader, back: () => "quran", live: true },
  exams: { render: renderExams },
  challenge: { render: renderChallenge, back: () => state.challenge.returnTo, live: true },
  race: { render: renderRace, back: () => state.race.returnTo, live: true },
  playlab: { render: renderPlayLab, back: () => state.lab.returnTo, live: true },
  echo: { render: renderEchoGame, back: () => state.echo.returnTo, live: true },
  main: { render: renderMainPage },
  progres: { render: renderProgres },
  favorit: { render: renderFavorit },
  pengaturan: { render: renderPengaturan, back: () => "parent" },
  "family-start": { render: renderFamilyStart },
  profiles: { render: renderProfiles },
  gate: { render: renderParentGate, back: () => (state.gate.returnTo === "parent" ? "dashboard" : state.gate.returnTo) },
  "child-form": { render: renderChildForm, back: () => state.childForm.returnTo },
  parent: { render: renderParent, back: () => (activeChild() ? "dashboard" : "profiles") },
};

function render({ preserveSpeech = false } = {}) {
  stopRaceLoop();
  stopEcho();
  lessonAdvancing = false;
  lessonAdvanceId += 1;
  // In-place game redraws may keep reading; navigation uses the default stop.
  if (!preserveSpeech) stopSpeech();
  // A pending game response must not redraw a screen the player has left.
  gameStepTimers.forEach((timer) => clearTimeout(timer));
  gameStepTimers.clear();
  // With several children, nothing is played until this launch's player is picked.
  if (!NO_CHILD_VIEWS.includes(state.view) && familyStartView() === "profiles") state.view = "profiles";
  root.classList.toggle("dashboard-view", state.view === "dashboard");
  root.dataset.view = state.view;
  VIEWS[state.view]?.render();
  attachGlobalHandlers();
  updateMusicPlayback();
  updateBottomNav();
}

// ---------------- Global handlers ----------------
function attachGlobalHandlers() {
  root.querySelectorAll("[data-route]").forEach((button) =>
    button.addEventListener("click", () => {
      pendingActivity = null;
      goTo(button.dataset.route);
    }),
  );
  root.querySelectorAll("[data-page]").forEach((button) =>
    button.addEventListener("click", () => {
      pages[button.dataset.page] = Math.max(
        0,
        (pages[button.dataset.page] || 0) + Number(button.dataset.step),
      );
      render();
    }),
  );
  root.querySelectorAll("[data-open-topic]").forEach((button) =>
    button.addEventListener("click", () => {
      const key = button.dataset.openTopic;
      goTo(
        key === "quran" && !pendingActivity ? "quran" : "category-home",
        key,
      );
    }),
  );
  root.querySelectorAll("[data-open-module]").forEach((button) =>
    button.addEventListener("click", () => {
      openModule(button.dataset.category, button.dataset.openModule);
    }),
  );
  root
    .querySelectorAll("[data-game-module]")
    .forEach((button) =>
      button.addEventListener("click", () =>
        openModule(
          button.dataset.category,
          button.dataset.gameModule,
          "gamehub",
        ),
      ),
    );
  root.querySelectorAll("[data-favorite]").forEach((button) =>
    button.addEventListener("click", () => {
      toggleFavorite(button.dataset.category, button.dataset.favorite);
      render();
    }),
  );
  root.querySelectorAll("[data-remove-favorite]").forEach((button) =>
    button.addEventListener("click", () => {
      toggleFavorite(button.dataset.category, button.dataset.removeFavorite);
      render();
    }),
  );
  root.querySelectorAll("[data-activity]").forEach((button) =>
    button.addEventListener("click", () => {
      if (PLAYLAB_TYPES.includes(button.dataset.activity)) startPlayLab(button.dataset.activity);
      else if (button.dataset.activity === "race") openRace();
      else if (button.dataset.activity === "echo") startEchoGame();
      else if (state.view === "gamehub")
        launchActivity(button.dataset.activity, state.jilidId);
      else {
        pendingActivity = button.dataset.activity;
        goTo("topics");
      }
    }),
  );
  root.querySelectorAll("[data-age]").forEach((button) =>
    button.addEventListener("click", () => {
      saveAge(button.dataset.age);
      render();
    }),
  );
  const back = document.getElementById("btnBack");
  if (back) {
    back.addEventListener("click", () => {
      const back = VIEWS[state.view]?.back;
      if (back) state.view = back();
      else {
        state.view = "dashboard";
        pendingActivity = null;
      }
      render();
    });
  }
}

// Re-page menus after rotation without interrupting an active game's audio/timer.
let layoutTimer;
window.addEventListener?.("resize", () => {
  clearTimeout(layoutTimer);
  layoutTimer = setTimeout(() => {
    if (
      state.view === "reader" &&
      (readerTranslation || window.innerHeight < 600 !== readerCompact)
    )
      redrawReader();
    else if (!VIEWS[state.view]?.live)
      render();
  }, 150);
});

state.view = familyStartView();
resumeParentSession();
render();
try {
  if (!sessionStorage.getItem(WELCOME_SEEN_KEY)) showWelcome();
} catch (_) {
  showWelcome();
}

// Installed web app: cache files for offline play. Native builds load from the
// app bundle, and plain http (except localhost) cannot register a worker.
if (window.isSecureContext && navigator.serviceWorker && !window.Capacitor)
  navigator.serviceWorker.register("sw.js").catch(() => {});

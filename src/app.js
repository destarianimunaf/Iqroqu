// Titik masuk aplikasi: pilih layar, pasang tombol kembali, lalu mulai.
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
  root.classList.toggle("dashboard-view", state.view === "dashboard");
  root.dataset.view = state.view;
  if (state.view === "dashboard") renderDashboard();
  else if (state.view === "category-home") renderCategoryHome();
  else if (state.view === "lesson") renderLesson();
  else if (state.view === "gamehub") renderGameHub();
  else if (state.view === "quiz") renderQuiz();
  else if (state.view === "match") renderMatch();
  else if (state.view === "order") renderOrder();
  else if (state.view === "tf") renderTF();
  else if (state.view === "sheet") renderSheet();
  else if (state.view === "progres") renderProgres();
  else if (state.view === "main") renderMainPage();
  else if (state.view === "favorit") renderFavorit();
  else if (state.view === "pengaturan") renderPengaturan();
  else if (state.view === "topics") renderTopics();
  else if (state.view === "quran") renderQuranHome();
  else if (state.view === "reader") renderQuranReader();
  else if (state.view === "exams") renderExams();
  else if (state.view === "challenge") renderChallenge();
  else if (state.view === "race") renderRace();
  else if (state.view === "playlab") renderPlayLab();
  else if (state.view === "echo") renderEchoGame();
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
      if (["quiz", "match", "order", "tf", "sheet"].includes(state.view))
        state.view = "gamehub";
      else if (state.view === "challenge")
        state.view = state.challenge.returnTo;
      else if (state.view === "race") state.view = state.race.returnTo;
      else if (state.view === "playlab") state.view = state.lab.returnTo;
      else if (state.view === "echo") state.view = state.echo.returnTo;
      else if (state.view === "reader") state.view = "quran";
      else if (state.view === "gamehub" || state.view === "lesson")
        state.view = state.category === "quran" ? "quran" : "category-home";
      else if (state.view === "category-home") state.view = "topics";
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
    else if (
      ![
        "lesson",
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
      ].includes(state.view)
    )
      render();
  }, 150);
});

render();
try {
  if (!sessionStorage.getItem(WELCOME_SEEN_KEY)) showWelcome();
} catch (_) {
  showWelcome();
}

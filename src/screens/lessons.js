// Kartu belajar dan transisi setelah Aku bisa! Peta modul ada di world.js.
// ---------------- LESSON (flashcard) ----------------
function renderLesson() {
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === state.jilidId);
  const kartu = mod.kartu[state.cardIndex];
  const prog = getProgress(state.category, mod.id);
  const isLast = state.cardIndex === mod.kartu.length - 1;
  const sudahDilihat = prog.seen.includes(state.cardIndex);
  const arabClass = arabSizeClass(kartu.arab);
  const hasExample = !!audioExamples(kartu.arab);
  const canEcho = !!voiceTargetClip(kartu.arab);

  const dots = mod.kartu.map((_, i) => {
    const cls = i === state.cardIndex ? "active" : prog.seen.includes(i) ? "done" : "";
    return `<span class="dot ${cls}"></span>`;
  }).join("");

  setScreen(`
    ${topbar(mod.judul, true)}
    ${mascot(`${mod.tujuan}`, "read")}
    <div class="progress-dots" role="status" aria-live="polite" aria-label="Kartu ${state.cardIndex + 1} dari ${mod.kartu.length}">${dots}</div>
    <div class="flashcard">
      <div class="arabic ${arabClass}">${kartu.arab}</div>
      <div class="latin">${kartu.latin}</div>
      <div class="ket">${kartu.ket}</div>
      <button class="speaker-btn" id="btnSpeak" aria-label="Dengarkan pelafalan">${gameIcon("sound")}</button>
      <div class="audio-tools-row">
        <button class="audio-tool-btn" id="btnSlow">${gameIcon("slow")} Pelan-pelan</button>
        <button class="audio-tool-btn" id="btnVoice">${gameIcon("sound")} ${hasExample ? "Tentang suara" : "Ganti suara"}</button>
        ${canEcho ? `<button class="audio-tool-btn voice-tool" id="btnEcho">${worldIcon("mic")} Tirukan</button>` : ""}
      </div>
      <div class="audio-source" id="lessonAudioSource"></div>
    </div>
    <div class="lesson-success" id="lessonSuccess" role="status" aria-live="polite" hidden>
      ${successScene()}
      <strong>Hebat! Kamu bisa!</strong>
      <small>${isLast ? "Ayo ke arena main!" : "Lanjut petualangan, yuk!"}</small>
    </div>
    <div class="audio-note hidden" id="audioNote"></div>
    <div class="aku-bisa-row">
      <button class="btn btn-ok" id="btnBisa">${gameIcon("check")} ${sudahDilihat ? "Sudah aku pelajari" : "Aku bisa!"}</button>
    </div>
    <div class="nav-row">
      <button class="btn btn-secondary" id="btnPrev" ${state.cardIndex === 0 ? "disabled" : ""}>${gameIcon("arrowLeft")} Sebelumnya</button>
      ${isLast ? `<button class="btn btn-primary" id="btnGame">Main yuk! ${gameIcon("game")}</button>` : `<button class="btn btn-primary" id="btnNext">Selanjutnya ${gameIcon("arrow")}</button>`}
    </div>
  `);

  // Provider metadata is text, never part of the screen's HTML template.
  document.getElementById("lessonAudioSource").textContent = audioSourceLabel(kartu.arab);
  document.getElementById("btnSpeak").addEventListener("click", () => playLessonAudio(kartu.arab));
  document.getElementById("btnSlow").addEventListener("click", () => playLessonAudio(kartu.arab, 0.42));
  document.getElementById("btnVoice").addEventListener("click", () => {
    if (hasExample) showAudioNote(audioSourceDescription(kartu.arab));
    else cycleArabicVoice();
  });
  document.getElementById("btnEcho")?.addEventListener("click", () =>
    openEchoPanel({
      text: kartu.arab,
      latin: kartu.latin,
      key: `${state.category}:${mod.id}:${state.cardIndex}`,
    }),
  );
  document.getElementById("btnBisa").addEventListener("click", () => {
    if (lessonAdvancing) return;
    lessonAdvancing = true;
    const advanceId = ++lessonAdvanceId;
    stopSpeech();
    if (!isLast) primeSpeech();
    markCardSeen(state.category, mod.id, state.cardIndex);
    const button = document.getElementById("btnBisa");
    button.textContent = isLast ? "Hebat! Ayo main!" : "Hebat! Lanjut yuk…";
    ["btnBisa", "btnPrev", "btnNext", "btnGame", "btnSpeak", "btnSlow", "btnVoice", "btnEcho"].forEach((id) => {
      const control = document.getElementById(id);
      if (control) control.disabled = true;
    });
    root.querySelector(".flashcard").classList.add("card-flow-out");
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) document.getElementById("lessonSuccess").hidden = false;
    scheduleGameStep(() => {
      if (advanceId !== lessonAdvanceId) return;
      if (isLast) state.view = "gamehub";
      else state.cardIndex += 1;
      render();
      if (!isLast) {
        root.querySelector(".flashcard").classList.add("card-flow-in");
      }
      const nextFocus = document.getElementById(isLast ? "tileQuiz" : "btnBisa");
      if (nextFocus) nextFocus.focus({ preventScroll: true });
    }, reducedMotion ? 0 : 1100);
  });
  document.getElementById("btnPrev").addEventListener("click", () => {
    if (!lessonAdvancing && state.cardIndex > 0) { state.cardIndex -= 1; render(); }
  });
  const btnNext = document.getElementById("btnNext");
  if (btnNext) btnNext.addEventListener("click", () => { if (!lessonAdvancing) { state.cardIndex += 1; render(); } });
  const btnGame = document.getElementById("btnGame");
  if (btnGame) btnGame.addEventListener("click", () => { if (!lessonAdvancing) { state.view = "gamehub"; render(); } });
  // Entry from map, continue, favorites, Previous, Next and Aku bisa share this
  // path. During a real navigation tap, play() runs before its gesture expires.
  playLessonAudio(kartu.arab);
}

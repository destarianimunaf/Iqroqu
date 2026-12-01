// Pembaca surah utuh. Teks, arti, dan audio dibundel, bukan diambil saat main.
function renderQuranHome() {
  const modules = APP_DATA.quran.modules;
  setScreen(`${topbar("Taman Qur’an", true)}<div class="section-intro quran-intro"><span class="eyebrow">BISMILLAH, SATU AYAT HARI INI</span><h1>Dekat dengan Al-Qur’an</h1><p>${modules.length} surah lengkap. Dengarkan Al-Husary, baca, lalu ulangi bersama.</p></div>
    <div class="surah-grid">${pageItems("surahs", modules)
      .map(
        (mod) =>
          `<button class="surah-book" data-open-module="${mod.id}" data-category="quran"><span class="surah-number">${mod.number}</span><span class="surah-arab" lang="ar" dir="rtl">${mod.arabicName}</span><span class="book-flower" aria-hidden="true">${worldIcon("leaf")}</span><strong>${mod.judul}</strong><small>${mod.kartu.length} ayat · ${getProgress("quran", mod.id).seen.length} sudah ditandai</small><span class="book-open">Buka surah ${worldIcon("arrow")}</span></button>`,
      )
      .join("")}</div>
    ${pager("surahs", modules.length)}<p class="quiet-note">Teks: Al Quran Cloud · Arti: Kemenag RI · Qari: Mahmoud Khalil Al-Husary</p>`);
}
function meaningPages(text, limit = 120) {
  const parts = [""];
  for (const word of text.split(" ")) {
    const index = parts.length - 1;
    if (parts[index] && (parts[index] + " " + word).length > limit)
      parts.push(word);
    else parts[index] += (parts[index] ? " " : "") + word;
  }
  return parts;
}
// Paging, toggles, and rotation redraw the same ayah; its recitation keeps playing.
let readerRedraw = false;
let readerTurnNow = "";
let readerCompact = false;
let readerMeaningLimit = 120;
let readerMeaningKey = "";
// Scrapbook layers drawn over the page: a cover that opens with stickers for
// a new surah, or a single sheet that turns away between ayahs.
function scrapbookMotion(turn, mod) {
  if (turn === "open")
    return `<div class="scrap-fx scrap-cover" aria-hidden="true"><span class="scrap-tape tape-a"></span><span class="scrap-tape tape-b"></span><span class="scrap-cover-arab" lang="ar" dir="rtl">${mod.arabicName}</span><strong>${mod.judul}</strong><span class="scrap-sticker sticker-star">${worldIcon("star")}</span><span class="scrap-sticker sticker-leaf">${worldIcon("leaf")}</span><span class="scrap-sticker sticker-heart">${worldIcon("heart")}</span></div>`;
  if (turn === "next" || turn === "prev")
    return '<div class="scrap-fx scrap-sheet" aria-hidden="true"></div>';
  return "";
}
function redrawReader() {
  readerRedraw = true;
  render({ preserveSpeech: true });
}
function renderQuranReader() {
  const autoplay = !readerRedraw;
  readerRedraw = false;
  // Keep the fitted page size while paging; refit only for a new ayah or screen.
  const key = `${state.jilidId}:${state.cardIndex}:${window.innerWidth}x${window.innerHeight}`;
  if (key !== readerMeaningKey) {
    readerMeaningKey = key;
    readerMeaningLimit = 120;
  }
  // Page motion plays once per navigation, never for resize or paging redraws.
  readerTurnNow = autoplay ? readerTurn : "";
  readerTurn = "";
  const card = drawQuranReader();
  readerTurnNow = "";
  if (autoplay) playLessonAudio(card.arab);
}
function panelOverflows(panel) {
  if (!panel?.clientHeight) return false;
  // Layout offsets ignore hover/press transforms, so paging cannot refit pages.
  return [...panel.children].some(
    (child) =>
      !child.classList.contains("scrap-fx") &&
      child.offsetHeight > 0 &&
      (child.offsetTop < -1 ||
        child.offsetTop + child.offsetHeight > panel.clientHeight + 1),
  );
}
function drawQuranReader(fitting = true) {
  const mod = APP_DATA.quran.modules.find((m) => m.id === state.jilidId);
  const card = mod.kartu[state.cardIndex];
  const seen = getProgress("quran", mod.id).seen.includes(state.cardIndex);
  const recording = audioRecording(card.arab);
  const reference = `${mod.number}:${state.cardIndex + 1}`;
  const canEcho = !!voiceTargetClip(card.arab, reference);
  const turn = readerTurnNow;
  // Long translations get their own readable pages on short screens, not
  // microscopic text or hidden vertical overflow. The Arabic ayah stays whole.
  const compact = window.innerHeight < 600;
  readerCompact = compact;
  const meanings = meaningPages(card.ket, readerMeaningLimit);
  const page = Math.min(readerMeaningIndex, meanings.length - 1);
  // Fit the page size to the longest page so every page of this split fits.
  const longest = meanings.reduce((a, b) => (b.length > a.length ? b : a));
  const meaning = compact && readerTranslation;
  setScreen(`${topbar(mod.judul, true)}
    <div class="reader-heading"><span class="eyebrow">SATU AYAT, SATU LANGKAH</span><span>Ayat <b>${state.cardIndex + 1}</b> / ${mod.kartu.length}</span>${compact ? `<button class="mini-action" id="toggleMeaning" aria-pressed="${readerTranslation}">${worldIcon("book")}${meaning ? "Ayat" : "Arti"}</button>` : ""}<button class="mini-action" id="toggleMemorize">${worldIcon(readerHidden ? "book" : "leaf")}${readerHidden ? "Lihat ayat" : "Coba hafalan"}</button></div>
    <section class="quran-page scrapbook-page ${turn ? "turn-" + turn : ""} ${compact ? "reader-compact" : ""} ${readerHidden ? "memorizing" : ""}" aria-label="Ayat ${card.ayah}">
      ${scrapbookMotion(turn, mod)}
      <span class="ayah-ornament">${card.ayah}</span>
      ${meaning ? `<p class="reader-meaning">${fitting ? longest : meanings[page]}</p><div class="meaning-pager"><button class="mini-action" id="meaningPrev" ${page === 0 ? "disabled" : ""} aria-label="Arti sebelumnya">${worldIcon("left")}</button><span>Arti ${page + 1}/${meanings.length}</span><button class="mini-action" id="meaningNext" ${page + 1 === meanings.length ? "disabled" : ""} aria-label="Arti berikutnya">${worldIcon("arrow")}</button></div>` : readerHidden ? `<div class="memory-prompt">${worldIcon("sound")}<h2>Dengarkan, lalu ulangi</h2><p>Sentuh “Lihat ayat” kapan pun kamu perlu.</p></div>` : `<div class="reader-arab ${arabSizeClass(card.arab)}" lang="ar" dir="rtl">${card.arab}</div>${compact ? "" : `<p class="reader-meaning">${card.ket}</p>`}`}
      <div class="reader-voice-row"><button class="reader-listen" id="btnSpeak">${worldIcon("sound")} Dengarkan ayat</button>${canEcho ? `<button class="reader-listen reader-echo" id="btnEcho">${worldIcon("mic")} Tirukan</button>` : ""}</div>
      <p class="reader-source">Al-Husary · Rekaman manusia${recording?.prefixedBasmala ? " · Diawali basmalah" : ""}</p>
    </section>
    <div class="reader-controls"><button class="btn btn-secondary" id="readerPrev" ${state.cardIndex === 0 ? "disabled" : ""}>${worldIcon("left")} <span>Sebelumnya</span></button><button class="btn btn-primary" id="readerKnown">${worldIcon(seen ? "check" : "star")} ${seen ? "Sudah ditandai" : "Aku hafal"}</button><button class="btn btn-secondary" id="readerNext" ${state.cardIndex + 1 === mod.kartu.length ? "disabled" : ""}><span>Berikutnya</span> ${worldIcon("arrow")}</button></div>
    <p class="quiet-note">Hafalan dan makhraj tetap didampingi orang tua atau guru. Mendengar saja tidak menambah progres.</p>`);
  document.getElementById("btnSpeak").addEventListener("click", () => {
    primeSpeech();
    playLessonAudio(card.arab);
  });
  document.getElementById("btnEcho")?.addEventListener("click", () =>
    openEchoPanel({
      text: card.arab,
      reference,
      key: `quran:${mod.id}:${state.cardIndex}`,
    }),
  );
  document.getElementById("toggleMemorize").addEventListener("click", () => {
    readerHidden = !readerHidden;
    readerTranslation = false;
    redrawReader();
  });
  document.getElementById("toggleMeaning")?.addEventListener("click", () => {
    readerTranslation = !readerTranslation;
    redrawReader();
  });
  for (const [id, step] of [
    ["meaningPrev", -1],
    ["meaningNext", 1],
  ]) {
    document.getElementById(id)?.addEventListener("click", () => {
      readerMeaningIndex = Math.max(
        0,
        Math.min(meanings.length - 1, readerMeaningIndex + step),
      );
      redrawReader();
    });
  }
  document.getElementById("readerPrev").addEventListener("click", () => {
    if (state.cardIndex > 0) {
      state.cardIndex--;
      readerMeaningIndex = 0;
      readerTurn = "prev";
      render();
    }
  });
  document.getElementById("readerNext").addEventListener("click", () => {
    if (state.cardIndex + 1 < mod.kartu.length) {
      state.cardIndex++;
      readerMeaningIndex = 0;
      readerTurn = "next";
      render();
    }
  });
  document.getElementById("readerKnown").addEventListener("click", () => {
    markCardSeen("quran", mod.id, state.cardIndex);
    if (state.cardIndex + 1 < mod.kartu.length) {
      state.cardIndex++;
      readerMeaningIndex = 0;
      readerTurn = "next";
      render();
    } else {
      goTo("quran");
      showAnswerFeedback(true, [], "Masyaallah! Satu surah sudah kamu tandai.");
    }
  });
  if (!meaning || !fitting) {
    readerMeaningIndex = page;
    return card;
  }
  // Measure with the focused-play layout (no dock) that render() applies next.
  updateBottomNav();
  // The tallest translation pages are split again until they fit this screen.
  if (
    readerMeaningLimit > 20 &&
    panelOverflows(root.querySelector(".quran-page"))
  ) {
    readerMeaningLimit -= 20;
    return drawQuranReader();
  }
  return drawQuranReader(false);
}

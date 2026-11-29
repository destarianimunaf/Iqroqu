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
function renderQuranReader() {
  const mod = APP_DATA.quran.modules.find((m) => m.id === state.jilidId);
  const card = mod.kartu[state.cardIndex];
  const seen = getProgress("quran", mod.id).seen.includes(state.cardIndex);
  const recording = audioRecording(card.arab);
  setScreen(`${topbar(mod.judul, true)}
    <div class="reader-heading"><span class="eyebrow">SATU AYAT, SATU LANGKAH</span><span>Ayat <b>${state.cardIndex + 1}</b> / ${mod.kartu.length}</span><button class="mini-action" id="toggleMemorize">${worldIcon(readerHidden ? "book" : "leaf")}${readerHidden ? "Lihat ayat" : "Coba hafalan"}</button></div>
    <section class="quran-page ${readerHidden ? "memorizing" : ""}" aria-label="Ayat ${card.ayah}">
      <span class="ayah-ornament">${card.ayah}</span>
      ${readerHidden ? `<div class="memory-prompt">${worldIcon("sound")}<h2>Dengarkan, lalu ulangi</h2><p>Sentuh “Lihat ayat” kapan pun kamu perlu.</p></div>` : `<div class="reader-arab ${arabSizeClass(card.arab)}" lang="ar" dir="rtl">${card.arab}</div><p class="reader-meaning">${card.ket}</p>`}
      <button class="reader-listen" id="btnSpeak">${worldIcon("sound")} Dengarkan ayat</button>
      <p class="reader-source">Al-Husary · Rekaman manusia${recording?.prefixedBasmala ? " · Diawali basmalah" : ""}</p>
    </section>
    <div class="reader-controls"><button class="btn btn-secondary" id="readerPrev" ${state.cardIndex === 0 ? "disabled" : ""}>${worldIcon("left")} <span>Sebelumnya</span></button><button class="btn btn-primary" id="readerKnown">${worldIcon(seen ? "check" : "star")} ${seen ? "Sudah ditandai" : "Aku hafal"}</button><button class="btn btn-secondary" id="readerNext" ${state.cardIndex + 1 === mod.kartu.length ? "disabled" : ""}><span>Berikutnya</span> ${worldIcon("arrow")}</button></div>
    <p class="quiet-note">Hafalan dan makhraj tetap didampingi orang tua atau guru. Mendengar saja tidak menambah progres.</p>`);
  document.getElementById("btnSpeak").addEventListener("click", () => {
    primeSpeech();
    playLessonAudio(card.arab);
  });
  document.getElementById("toggleMemorize").addEventListener("click", () => {
    readerHidden = !readerHidden;
    render();
  });
  document.getElementById("readerPrev").addEventListener("click", () => {
    if (state.cardIndex > 0) {
      state.cardIndex--;
      render();
    }
  });
  document.getElementById("readerNext").addEventListener("click", () => {
    if (state.cardIndex + 1 < mod.kartu.length) {
      state.cardIndex++;
      render();
    }
  });
  document.getElementById("readerKnown").addEventListener("click", () => {
    markCardSeen("quran", mod.id, state.cardIndex);
    if (state.cardIndex + 1 < mod.kartu.length) {
      state.cardIndex++;
      render();
    } else {
      goTo("quran");
      showAnswerFeedback(true, [], "Masyaallah! Satu surah sudah kamu tandai.");
    }
  });
  playLessonAudio(card.arab);
}

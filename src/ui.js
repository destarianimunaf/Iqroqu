// Komponen tampilan bersama, ikon, navigasi, dan helper permainan.
// ---------------- Navigasi bawah (Beranda / Progres) ----------------
document.querySelectorAll(".nav-bottom-star").forEach((star) => {
  star.innerHTML = gameIcon("star");
});
document.querySelectorAll(".bn-item").forEach((btn) => {
  const icons = {
    dashboard: "compass",
    "category-home": "trail",
    main: "game",
    quran: "book",
    progres: "star",
  };
  btn.querySelector(".bn-icon").innerHTML = worldIcon(icons[btn.dataset.nav]);
  btn.addEventListener("click", () => {
    pendingActivity = null;
    state.view = btn.dataset.nav;
    if (state.view === "category-home") state.category = "iqro";
    render();
    window.scrollTo({ top: 0 });
  });
});
function updateBottomNav() {
  // Small screens use the visible Kembali control during focused play.
  // The global dock must not intercept lesson or game buttons underneath it.
  const focusedViews = [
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
  if (document.documentElement)
    document.documentElement.classList.toggle(
      "game-session",
      focusedViews.includes(state.view),
    );
  document
    .getElementById("bottomNav")
    .classList.toggle("focus-mode", focusedViews.includes(state.view));
  const navViews = ["dashboard", "progres", "main", "quran", "category-home"];
  const activeTab =
    state.view === "reader"
      ? "quran"
      : navViews.includes(state.view)
        ? state.view
        : "dashboard";
  document.querySelectorAll(".bn-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === activeTab);
    if (btn.dataset.nav === activeTab) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
}

// ---------------- Render helpers ----------------
function gameIcon(name) {
  const source = GAME_ICON_ALIASES[name] || name;
  const index = Math.max(0, GAME_ICONS.indexOf(source));
  const x = (index % 5) * 25;
  const y = Math.floor(index / 5) * 25;
  return `<span class="game-icon icon-${name}" style="--icon-x:${x}%;--icon-y:${y}%" aria-hidden="true"></span>`;
}
// Long prayers use their topic label in games, never a clipped transcription.
// The complete text and pronunciation remain on the lesson/verse reader.
function learningLabel(card) {
  // Quran cards already have a concise surah/ayah reference. Their meaning
  // belongs in the reader, not on a small game tile.
  if (card.ayah) return card.latin;
  return card.arab.length > 35 || card.latin.length > 30
    ? card.ket.split(/[:.]/)[0]
    : card.latin;
}
function withGameIcons(markup) {
  // Replace only text between HTML tags, never titles, alt text, or ARIA labels.
  return markup
    .split(/(<[^>]+>)/g)
    .map((part, index) =>
      index % 2
        ? part
        : part.replace(GAME_ICON_PATTERN, (glyph) =>
            gameIcon(GAME_ICON_GLYPHS[glyph]),
          ),
    )
    .join("");
}
function setScreen(markup) {
  const header = markup.match(
    /<header class="adventure-header">[\s\S]*?<\/header>/,
  );
  const content = header ? markup.replace(header[0], "") : markup;
  root.innerHTML =
    (header ? header[0] : adventureHeader()) +
    '<main class="screen-stage" id="screenStage">' +
    withGameIcons(content) +
    "</main>" +
    (markup.includes('id="audioNote"')
      ? ""
      : '<div class="audio-note hidden" id="audioNote"></div>') +
    '<div class="answer-feedback" id="answerFeedback" role="status" aria-live="polite" hidden></div>' +
    '<footer class="footer-note">Dibuat oleh <strong>destalabs</strong></footer>';
}
function gameGesturesLocked() {
  return [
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
  ].includes(state.view);
}
// Keep one-finger scrolling, but avoid accidental game zoom on touch screens,
// trackpads, and Safari's gesture events. Menus retain normal browser zoom.
function preventGameZoom(event) {
  if (!gameGesturesLocked()) return;
  const zoomKey =
    event.type === "keydown" &&
    (event.ctrlKey || event.metaKey) &&
    ["+", "=", "-", "0"].includes(event.key);
  if (
    event.type.startsWith("gesture") ||
    (event.type === "wheel" && event.ctrlKey) ||
    zoomKey
  )
    event.preventDefault();
}
["gesturestart", "gesturechange", "wheel", "keydown"].forEach((event) => {
  document.addEventListener(event, preventGameZoom, { passive: false });
});
// The empty band nearest the middle of the screen, clear of text and controls.
function freeFeedbackTop(height) {
  const viewHeight = window.innerHeight || 0;
  const blocked = [...document.querySelectorAll(".adventure-header, .bottom-nav, #screenStage *")]
    .filter(
      (el) =>
        el.matches(".adventure-header, .bottom-nav, button, a, input") ||
        [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()),
    )
    .map((el) => el.getBoundingClientRect())
    .filter((rect) => rect.width && rect.height)
    .sort((a, b) => a.top - b.top);
  const middle = viewHeight / 2 - height / 2;
  let best = null;
  let free = 0;
  const consider = (top, bottom) => {
    if (bottom - top < height + 16) return;
    const y = Math.min(Math.max(middle, top + 8), bottom - height - 8);
    if (best === null || Math.abs(y - middle) < Math.abs(best - middle)) best = y;
  };
  blocked.forEach((rect) => {
    consider(free, rect.top);
    free = Math.max(free, rect.bottom);
  });
  consider(free, viewHeight);
  return best;
}
function showAnswerFeedback(correct, targets = [], message) {
  const scene = document.getElementById("answerFeedback");
  if (!scene) return;
  scene.hidden = true;
  scene.dataset.result = correct ? "correct" : "wrong";
  scene.innerHTML = `<img src="${IMG_MASCOT}" alt="" draggable="false">${gameIcon(correct ? "star" : "heart")}<strong>${message || (correct ? "Hebat! Jawabanmu benar!" : "Belum tepat, coba lagi yuk!")}</strong>`;
  // Restart the same small CSS scene even for consecutive answers in one view.
  void scene.offsetWidth;
  scene.hidden = false;
  const top = freeFeedbackTop(scene.offsetHeight);
  scene.classList.toggle("is-placed", top !== null);
  scene.style.setProperty("--feedback-top", `${Math.round(top || 0)}px`);
  targets.forEach((target) => {
    if (target)
      target.classList.add(correct ? "answer-correct" : "answer-wrong");
  });
  scheduleGameStep(() => {
    scene.hidden = true;
  }, 1000);
}
function successScene() {
  return `<div class="success-scene" aria-hidden="true">
    <span class="success-star star-left">${gameIcon("star")}</span>
    <img class="success-raqi" src="${IMG_MASCOT}" alt="" draggable="false">
    <span class="success-star star-right">${gameIcon("star")}</span>
    <span class="success-star star-top">${gameIcon("trophy")}</span>
    <span class="success-ripple"></span>
  </div>`;
}
// Logo "IqroQu" bergaya huruf warna-warni (terinspirasi gaya branding anak-anak)
function logoHtml(compact) {
  const letters = ["I", "q", "r", "o", "Q", "u"];
  const colors = [
    "#7C83FD",
    "#FFC93C",
    "#2FA84F",
    "#FF6F59",
    "#E85D9C",
    "#1B7A72",
  ];
  const spans = letters
    .map(
      (l, i) => `<span style="color:${colors[i % colors.length]}">${l}</span>`,
    )
    .join("");
  return `<span class="iqroqu-logo${compact ? " compact" : ""}">${spans}</span>`;
}
function mascotSVG(pose, big) {
  // Sekarang memakai ilustrasi Raqi asli (aset desain IqroQu) alih-alih SVG buatan.
  // Parameter "pose" dipertahankan agar seluruh pemanggil lama tetap kompatibel,
  // dipakai sebagai teks aksesibilitas saja karena hanya ada satu pose gambar.
  return `<div class="mascot-illust${big ? " big" : ""}"><img src="${IMG_MASCOT}" alt="Raqi, maskot IqroQu" draggable="false" /></div>`;
}
function mascot(msg, pose) {
  return `
    <div class="mascot-wrap">
      ${mascotSVG(pose)}
      <div class="speech-bubble">${msg}</div>
    </div>`;
}
function topbar(title, showBack) {
  return `
    ${adventureHeader()}
    <div class="topbar">
      <div class="brand">
        ${showBack ? `<button class="back-btn" id="btnBack">${worldIcon("left")} Kembali</button>` : ""}
      </div>
      ${showBack ? `<div class="brand-title" style="font-size:17px">${title}</div>` : ""}
    </div>`;
}
function adventureHeader() {
  const xp = getXP();
  const streak = getStreak();
  return `<header class="adventure-header"><button class="game-logo" data-route="dashboard" aria-label="IqroQu, kembali ke dunia bermain"><span class="logo-book">${worldIcon("book")}</span><span>iqro<span>qu</span><small>DUNIA KECIL, ILMU BESAR</small></span></button>
    <div class="player-stats"><span class="player-level">Level ${Math.floor(xp / 100) + 1}</span><div class="player-stat flame" aria-label="${streak} hari belajar berturut-turut">${worldIcon("sun")} <strong>${streak}</strong><small>hari</small></div><div class="player-stat" aria-label="${xp} XP">${worldIcon("star")} <strong>${xp}</strong><small>XP</small></div><button class="parent-control" data-route="parent" aria-label="Ruang orang tua">${worldIcon("settings")}</button></div>
  </header>`;
}
function screenHeading(label, title) {
  return `<header class="play-heading screen-heading"><span class="garden-sign">${label}</span><h1>${title}</h1></header>`;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Ambil pilihan pengecoh (distractor) yang "gayanya" mirip dengan jawaban benar —
// supaya huruf tunggal tidak tercampur dengan kartu latihan gabungan huruf (yang
// berisi " - "), sehingga pilihan ganda terlihat rapi dan setara.
function gameCardIndices(cards) {
  const seen = new Set();
  return cards.flatMap((card, index) => {
    // A sound/text game cannot ask which of two identically worded ayahs it is.
    // Deduplicate only game pools; both ayahs remain in the complete reader.
    const key = card.arab.normalize("NFC");
    if (card.ayah && seen.has(key)) return [];
    if (card.ayah) seen.add(key);
    return [index];
  });
}
function pickDistractors(kartuArr, correctIdx, count) {
  const target = kartuArr[correctIdx];
  const isDrill = target.latin.includes(" - ");
  const available = gameCardIndices(kartuArr).filter(
    (i) =>
      i !== correctIdx && (!target.ayah || kartuArr[i].arab !== target.arab),
  );
  let pool = available.filter(
    (i) => kartuArr[i].latin.includes(" - ") === isDrill,
  );
  if (pool.length < count) pool = available;
  return shuffle(pool).slice(0, count);
}
function arabSizeClass(text) {
  const len = (text || "").length;
  if (len > 40) return "small extra-long";
  if (len > 16) return "medium long";
  return "";
}

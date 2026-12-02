// Ruang orang tua, koleksi, dan pencapaian. Semua daftar memakai halaman.
function renderProgres() {
  const keys = Object.keys(APP_DATA);
  const done = keys.reduce(
    (sum, key) =>
      sum +
      APP_DATA[key].modules.filter((m) => getProgress(key, m.id).selesai)
        .length,
    0,
  );
  const scores = Object.entries(challengeScores()).filter(([key]) =>
    key.startsWith("age:"),
  );
  setScreen(`${topbar("Bintang petualanganku", true)}
    <div class="section-intro"><span class="eyebrow">SEDIKIT SETIAP HARI</span><h1>Lihat, kamu bertumbuh!</h1><p>Setiap langkah kecilmu berarti.</p></div>
    <div class="achievement-summary"><div>${worldIcon("star")}<strong>${getXP()}</strong><span>XP terkumpul</span></div><div>${worldIcon("flag")}<strong>${done}</strong><span>topik selesai</span></div><div>${worldIcon("sun")}<strong>${getStreak()}</strong><span>hari berturut-turut</span></div></div>
    <div class="topic-grid progress-worlds">${pageItems("progress", keys)
      .map((key) => {
        const cat = APP_DATA[key];
        const total = cat.modules.reduce((n, m) => n + m.kartu.length, 0);
        const seen = cat.modules.reduce(
          (n, m) => n + getProgress(key, m.id).seen.length,
          0,
        );
        return `<button class="topic-card compact" data-open-topic="${key}" style="--topic-color:${TOPIC_META[key].color}">${worldIcon(TOPIC_META[key].icon)}<div><h2>${TOPIC_META[key].title}</h2><p>${seen} / ${total} kartu</p><progress value="${seen}" max="${total}"></progress></div>${worldIcon("arrow")}</button>`;
      })
      .join("")}</div>${pager("progress", keys.length)}
    <p class="quiet-note">${scores.length ? "Hasil ujian mini tersimpan di Pulau Tantangan." : "Buka pelajaran dan tekan “Aku bisa” untuk menyimpan langkahmu."} <button class="mini-action" data-route="favorit">${worldIcon("star")} Kotak kesukaan</button></p>`);
}
function renderFavorit() {
  const items = loadFavorites()
    .map((key) => {
      const [category, id] = key.split(":");
      const module = APP_DATA[category]?.modules.find((m) => m.id === id);
      return module && { category, module };
    })
    .filter(Boolean);
  setScreen(`${topbar("Kotak kesukaanku", true)}<div class="section-intro"><span class="eyebrow">DISIMPAN DENGAN HATI</span><h1>Kesukaanmu ada di sini</h1><p>Sentuh bintang di sebuah topik untuk menyimpannya.</p></div>
    ${
      items.length
        ? `<div class="topic-grid">${pageItems("favorites", items)
            .map(
              ({ category, module }) =>
                `<article class="topic-card compact" style="--topic-color:${TOPIC_META[category].color}">${worldIcon("star")}<button class="card-open" data-open-module="${module.id}" data-category="${category}"><small>${TOPIC_META[category].title}</small><h2>${module.judul}</h2><p>${module.kartu.length} kartu</p></button><button class="round-control" data-remove-favorite="${module.id}" data-category="${category}" aria-label="Hapus ${module.judul} dari favorit">${worldIcon("close")}</button></article>`,
            )
            .join("")}</div>${pager("favorites", items.length)}`
        : `<div class="empty-scene"><img src="${IMG_MASCOT}" alt="Raqi membawa buku"><h2>Kotakmu masih kosong</h2><button class="btn btn-primary" data-route="topics">Cari cerita kesukaan ${worldIcon("arrow")}</button></div>`
    }`);
}
function renderPengaturan() {
  const voice = currentArabicVoice();
  const size = window.innerWidth < 700 || window.innerHeight < 600 ? 2 : 4;
  const sections = [
    `<div class="setting-row"><div><h2>Teman belajar usia</h2><p>Tantangan menyesuaikan pilihan ini. Semua topik tetap bisa dijelajahi.</p></div><select id="ageSelect" aria-label="Usia teman belajar">${AGE_GROUPS.map((a) => `<option value="${a.id}" ${ageGroup().id === a.id ? "selected" : ""}>${a.label}</option>`).join("")}</select></div>`,
    `<div class="setting-row"><div><h2>Suara permainan</h2><p>Atur musik dan bunyi tombol secara terpisah.</p></div><div class="sound-toggles"><button class="setting-toggle ${musicOn ? "on" : ""}" id="setMusicToggle" aria-pressed="${musicOn}">Musik ${musicOn ? "on" : "off"}</button><button class="setting-toggle ${effectsOn ? "on" : ""}" id="setEffectsToggle" aria-pressed="${effectsOn}">Tombol ${effectsOn ? "on" : "off"}</button></div></div>`,
    `<div class="setting-row"><div><h2>Suara Arab cadangan</h2><p>${voice ? voice.name : "Ikuti ketersediaan perangkat"}. Bacaan Qur’an selalu memakai rekaman Al-Husary.</p></div><button class="setting-btn" id="setVoiceCycle">Ganti</button></div>`,
    `<div class="setting-row"><div><h2>Mulai dari awal</h2><p>Hapus progres, XP, favorit, dan hasil tantangan di perangkat ini.</p></div><button class="setting-btn danger" id="setReset">Reset</button></div>`,
  ];
  setScreen(`${topbar("Ruang orang tua", true)}<div class="section-intro"><span class="eyebrow">MAIN DENGAN NYAMAN</span><h1>Setiap anak, caranya sendiri</h1><p>Usia adalah panduan, bukan batas kemampuan.</p></div>
    <div class="parent-panel">${pageItems("settings", sections, size).join("")}</div>${pager("settings", sections.length, size)}
    <p class="quiet-note">Tanpa akun · Data di perangkatmu · Dibuat oleh destalabs</p>`);
  document.getElementById("ageSelect")?.addEventListener("change", (e) => {
    saveAge(e.target.value);
    render();
  });
  document.getElementById("setMusicToggle")?.addEventListener("click", () => {
    musicOn = !musicOn;
    localStorage.setItem(MUSIC_KEY, musicOn ? "on" : "off");
    updateMusicBtn();
    render();
  });
  document.getElementById("setEffectsToggle")?.addEventListener("click", () => {
    toggleEffects();
    render();
  });
  document.getElementById("setVoiceCycle")?.addEventListener("click", () => {
    cycleArabicVoice();
    render();
  });
  document.getElementById("setReset")?.addEventListener("click", () => withParentGate(() => {
    if (
      !confirm(
        "Yakin mau reset semua progres belajar, XP, favorit, dan hasil tantangan? Tindakan ini tidak bisa dibatalkan.",
      )
    )
      return;
    [
      PROGRESS_KEY,
      XP_KEY,
      STREAK_KEY,
      FAVORIT_KEY,
      DAILY_XP_KEY,
      CHALLENGE_KEY,
    ].forEach((key) => localStorage.removeItem(key));
    render();
  }));
}

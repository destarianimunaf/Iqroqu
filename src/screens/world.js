// Dunia bermain, jalan belajar, topik terbuka, dan rumah permainan.
function worldGreeting() {
  const child = activeChild();
  return child
    ? `<h1><span class="greeting-lead">Selamat datang,</span><br><span class="child-name" style="--chars: ${child.name.length + 1}">${escapeHtml(child.name)}!</span></h1><p>Hari ini mau ke mana?<br>Yuk, temukan caramu bersama Raqi!</p>`
    : "<h1>Hari ini,<br>mau ke mana?</h1><p>Ada banyak cara untuk jadi hebat.<br>Yuk, temukan caramu bersama Raqi!</p>";
}

function renderDashboard() {
  const next = recommendedAdventure();
  pendingActivity = null;
  setScreen(`${adventureHeader()}
    <div class="world-hello"><section class="world-welcome"><span class="eyebrow">DUNIA KECIL, PETUALANGAN BESAR</span>${worldGreeting()}<div class="world-welcome-actions"><button class="age-chip" data-route="exams">${worldIcon("leaf")} Teman usia ${ageGroup().label}</button>${loadFamily().profiles.length ? `<button class="age-chip" data-route="profiles">${worldIcon("repeat")} Ganti pemain</button>` : ""}<button class="intro-replay" id="welcomeReplay" aria-label="Putar ulang motion pembuka">${worldIcon("play")} Intro</button></div></section>
    <aside class="raqi-companion"><img src="${IMG_MASCOT}" alt="Raqi melambaikan tangan"><div><span>HAI, SAHABAT!</span><p>Satu langkah kecil.<br>Petualangan yang besar.</p></div></aside></div>
    <div class="world-playgrounds"><div class="world-map" aria-label="Peta dunia belajar IqroQu">
      <div class="map-ambient ambient-one" aria-hidden="true"></div><div class="map-ambient ambient-two" aria-hidden="true"></div>
      ${WORLD_DESTINATIONS.map((d) => `<button class="map-destination destination-${d.id}" data-destination="${d.id}" style="--map-x:${d.x}%;--map-y:${d.y}%;--destination-color:${d.color}" aria-label="${d.title}: ${d.subtitle}"><span class="destination-marker">${worldIcon(d.icon)}</span><span class="destination-label"><small>${d.tag}</small><strong>${d.title}</strong><span>${worldIcon("arrow")}</span></span></button>`).join("")}
    </div>
    <button class="world-race-link" data-activity="race"><span class="world-race-friends" aria-hidden="true">${RACE_FRIENDS.map((_, index) => runnerSprite(index)).join("")}</span><span><small>AYO MAIN BARENG!</small><strong>Lari Bintang ${worldIcon("arrow")}</strong></span></button></div>
    <button class="continue-ticket" id="continueAdventure"><span class="ticket-icon">${worldIcon("trail")}</span><span><small>DENGAR → TIRUKAN → MAIN</small><strong>${next.module.judul}</strong><span>${TOPIC_META[next.category].title} · ${getProgress(next.category, next.module.id).seen.length}/${next.module.kartu.length} kartu</span></span><span class="ticket-play">${worldIcon("play")}</span></button>`);
  document
    .getElementById("continueAdventure")
    .addEventListener("click", () => openModule(next.category, next.module.id));
  document.getElementById("welcomeReplay").addEventListener("click", showWelcome);
  root.querySelectorAll("[data-destination]").forEach((button) =>
    button.addEventListener("click", () => {
      const destination = WORLD_DESTINATIONS.find(
        (d) => d.id === button.dataset.destination,
      );
      goTo(destination.view, destination.category);
    }),
  );
}
function renderTopics() {
  const keys = Object.keys(TOPIC_META);
  setScreen(`${topbar(pendingActivity ? "Pilih tempat bermain" : "Pohon cerita", true)}
    <div class="section-intro"><span class="eyebrow">${pendingActivity ? "PILIH TOPIK PERMAINANMU" : "IKUTI RASA INGIN TAHUMU"}</span><h1>${pendingActivity ? "Main di dunia yang mana?" : "Setiap dahan, cerita baru"}</h1><p>${pendingActivity ? "Pilih topik, lalu pilih isi permainannya." : "Boleh mulai dari mana saja. Tak semua petualangan punya urutan."}</p></div>
    <div class="topic-grid">${pageItems("topics", keys)
      .map((key) => {
        const meta = TOPIC_META[key];
        return `<button class="topic-card illustrated" data-open-topic="${key}" style="--topic-color:${meta.color}"><span class="landmark-picture scene-${meta.scene}" aria-hidden="true"></span><span class="topic-copy"><small>${meta.mode === "path" ? "JALUR BERTAHAP" : meta.mode === "mixed" ? "TOPIK + LATIHAN" : "JELAJAH BEBAS"}</small><h2>${meta.title}</h2><p>${APP_DATA[key].modules.length} ${key === "quran" ? "surah lengkap" : "topik kecil"}</p></span><span class="topic-go">${worldIcon("arrow")}</span></button>`;
      })
      .join("")}</div>${pager("topics", keys.length)}`);
}
function renderCategoryHome() {
  const category = state.category;
  if (category === "quran" && !pendingActivity) {
    renderQuranHome();
    return;
  }
  const meta = TOPIC_META[category];
  const cat = APP_DATA[category];
  const isPath = meta.mode === "path" && !pendingActivity;
  const pageKey = "modules:" + category;
  const size = isPath ? Math.min(3, pageSize()) : pageSize();
  const visible = pageItems(pageKey, cat.modules, size);
  const completed = cat.modules.filter(
    (m) => getProgress(category, m.id).selesai,
  ).length;
  setScreen(`${topbar(meta.title, true)}
    <div class="section-intro"><span class="eyebrow">${pendingActivity ? "PILIH ISI PERMAINAN" : isPath ? "LANGKAH KECIL, KEMAJUAN NYATA" : meta.mode === "mixed" ? "PELAJARI TOPIKNYA, COBA PERMAINANNYA" : "TAK PERLU MENUNGGU GILIRAN"}</span><h1>${pendingActivity ? "Mau main tentang apa?" : isPath ? "Jejak hebatmu dimulai di sini" : "Buka satu cerita hari ini"}</h1><p>${isPath ? `${completed} dari ${cat.modules.length} tahap selesai. Selesaikan kartu untuk membuka langkah berikutnya.` : cat.heroDesc}</p></div>
    ${
      isPath
        ? `<section class="stage-island scene-${meta.scene}" data-stops="${visible.length}" aria-label="Jalur belajar ${meta.title}"><div class="trail-line" aria-hidden="true"></div>${visible
            .map((mod, localIndex) => {
              const index = cat.modules.indexOf(mod);
              const prog = getProgress(category, mod.id);
              const locked = isModuleLocked(category, cat.modules, index);
              return `<article class="stage-stop stop-${localIndex} ${locked ? "is-locked" : prog.selesai ? "is-done" : "is-open"}"><span class="stage-caption">${locked ? "SEGERA TERBUKA" : prog.selesai ? "SUDAH HEBAT!" : "AYO, MELANGKAH"}</span><button class="stage-node" data-open-module="${mod.id}" data-category="${category}" ${locked ? "disabled" : ""} aria-label="${mod.judul}${locked ? ", terkunci" : ""}">${worldIcon(locked ? "lock" : prog.selesai ? "check" : "play")}</button><h2>${mod.judul}</h2><p>${mod.deskripsi}</p><small>${prog.seen.length}/${mod.kartu.length} kartu</small>${!locked ? `<div class="stage-actions"><button class="mini-action" data-game-module="${mod.id}" data-category="${category}" aria-label="Main ${mod.judul}">${worldIcon("game")} Main</button><button class="mini-action ${isFavorite(category, mod.id) ? "saved" : ""}" data-favorite="${mod.id}" data-category="${category}" aria-label="Favoritkan ${mod.judul}">${worldIcon("star")}</button></div>` : ""}</article>`;
            })
            .join("")}</section>`
        : `<div class="topic-grid">${visible.map((mod) => `<article class="topic-card module-card" style="--topic-color:${meta.color}"><span class="module-art">${worldIcon(meta.icon)}</span><button class="card-open" data-open-module="${mod.id}" data-category="${category}"><small>${pendingActivity ? "AYO MAIN" : "BOLEH MULAI DI SINI"}</small><h2>${mod.judul}</h2><p>${mod.deskripsi}</p><span>${getProgress(category, mod.id).seen.length}/${mod.kartu.length} kartu ${worldIcon("arrow")}</span></button><div class="module-actions"><button class="round-control ${isFavorite(category, mod.id) ? "saved" : ""}" data-favorite="${mod.id}" data-category="${category}" aria-label="Favoritkan ${mod.judul}">${worldIcon("star")}</button>${!pendingActivity ? `<button class="round-control" data-game-module="${mod.id}" data-category="${category}" aria-label="Main ${mod.judul}">${worldIcon("game")}</button>` : ""}</div></article>`).join("")}</div>`
    }
    ${pager(pageKey, cat.modules.length, size)}
    <p class="quiet-note">${isPath ? "Butuh variasi? Rumah Main dan Pohon Cerita selalu terbuka." : "Progresmu tersimpan. Boleh kembali kapan saja."}</p>`);
}
function renderMainPage() {
  pendingActivity = null;
  setScreen(`${topbar("Rumah main", true)}<div class="section-intro"><span class="eyebrow">TAK ADA SATU CARA UNTUK BELAJAR</span><h1>Hari ini, main apa?</h1><p>Dengar, cari, ingat, susun. Pilih yang paling kamu suka.</p></div>
    <div class="activity-grid">${pageItems("activities", ACTIVITY_TYPES)
      .map(
        (a, index) =>
          `<button class="activity-card activity-${a.id}" data-activity="${a.id}" style="--activity-color:${a.color}"><span class="activity-art">${a.id === "race" ? runnerSprite(0) : worldIcon(a.icon)}<span class="art-dot dot-a"></span><span class="art-dot dot-b"></span></span><span class="activity-copy"><small>PERMAINAN ${String(ACTIVITY_TYPES.indexOf(a) + 1).padStart(2, "0")}</small><h2>${a.title}</h2><p>${a.description}</p></span><span class="activity-arrow">${worldIcon("arrow")}</span></button>`,
      )
      .join("")}</div>${pager("activities", ACTIVITY_TYPES.length)}`);
}

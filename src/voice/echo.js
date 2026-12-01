// Tirukan Raqi: dengar contoh, rekam suaramu, lalu Raqi memberi tanda.
// Dipakai sebagai panel di kartu belajar dan ayat, serta permainan Gema Raqi.
const VOICE_FEEDBACK = {
  benar: { stars: 3, title: "MasyaAllah, benar!", tip: "Bunyimu sudah mirip contoh. Pertahankan, ya!" },
  hampir: { stars: 2, title: "Sedikit lagi benar!", tip: "Dengar contohnya sekali lagi, lalu tirukan pelan-pelan." },
  ulang: { stars: 1, title: "Yuk, coba lagi", tip: "Bunyinya belum mirip. Dengarkan Raqi, lalu baca bersama." },
  diam: { stars: 0, title: "Raqi belum dengar", tip: "Dekatkan HP ke mulut, lalu baca sedikit lebih keras." },
};
let activeEcho = null;

function voiceLengthTip(result) {
  if (result.level === "diam" || !result.length) return "";
  if (result.length < 0.7) return "Bacaanmu lebih pendek dari contoh. Panjangkan seperti Raqi.";
  if (result.length > 1.6) return "Bacaanmu lebih panjang dari contoh. Coba sedikit lebih cepat.";
  return "";
}
function voiceStars(count) {
  return `<span class="echo-stars" aria-label="${count} dari 3 bintang">${[0, 1, 2]
    .map((i) => `<span class="${i < count ? "on" : ""}">${worldIcon("star")}</span>`)
    .join("")}</span>`;
}
// Ayah words the recognizer heard are green; missed words are marked to retry.
function recitationWordsHtml(words) {
  const missed = words.filter((word) => !word.ok).length;
  return `<p class="echo-words" lang="ar" dir="rtl">${words
    .map((word) => `<span class="${word.ok ? "is-heard" : "is-missed"}">${word.text}</span>`)
    .join(" ")}</p><p>${missed ? `${missed} kata yang berwarna jingga belum terdengar jelas.` : "Semua kata terdengar jelas."}</p>`;
}

function stopEcho() {
  activeEcho?.dispose();
  activeEcho = null;
}

// Renders the listen → record → result steps into container's .echo-stage.
function mountEcho(container, target) {
  stopEcho();
  const stage = container.querySelector(".echo-stage");
  const clip = voiceTargetClip(target.text, target.reference);
  let run = 0;
  let stream = null;
  let take = null;
  let attemptUrl = null;
  let mine = null;
  let exampleOn = false;
  stage.tabIndex = -1;

  const draw = (step, data) => {
    // Redrawing removes the focused button, so keep keyboard focus in the stage.
    const hadFocus = stage.contains?.(document.activeElement);
    stage.dataset.step = step;
    if (step === "consent")
      stage.innerHTML = `<p class="echo-consent">Raqi akan mendengar suaramu lewat mikrofon. Suaramu dinilai di HP ini saja, tidak dikirim dan tidak disimpan. Minta izin ayah atau bunda dulu, ya.</p><div class="echo-actions"><button class="btn btn-primary" data-echo="allow">${worldIcon("check")} Boleh, ayo!</button><button class="btn btn-secondary" data-echo="close">Nanti saja</button></div>`;
    else if (step === "start")
      stage.innerHTML = `<button class="echo-mic" data-echo="go" aria-label="Mulai: dengar lalu tirukan">${worldIcon("mic")}</button><strong class="echo-line">Sentuh, dengar Raqi, lalu tirukan</strong><div class="echo-actions"><button class="mini-action" data-echo="listen">${worldIcon("sound")} Dengar contoh</button></div>`;
    else if (step === "listen")
      stage.innerHTML = `<span class="echo-mic is-listening" aria-hidden="true">${worldIcon("sound")}</span><strong class="echo-line">Dengarkan Raqi dulu…</strong>`;
    else if (step === "record")
      stage.innerHTML = `<span class="echo-mic is-recording" aria-hidden="true">${worldIcon("mic")}</span><strong class="echo-line">Giliranmu! Baca sekarang</strong><span class="echo-timer" style="--echo-seconds:${data}s"></span><div class="echo-actions"><button class="btn btn-primary" data-echo="stop">${worldIcon("check")} Selesai</button></div>`;
    else if (step === "think")
      stage.innerHTML = `<span class="echo-mic is-thinking" aria-hidden="true">${worldIcon("search")}</span><strong class="echo-line">Raqi sedang mendengarkan…</strong>${data ? '<small class="echo-note">Pertama kali, Raqi mengunduh pendengar ayat (~40 MB). Berikutnya langsung.</small>' : ""}`;
    else if (step === "result") {
      const feedback = VOICE_FEEDBACK[data.level];
      const lengthTip = voiceLengthTip(data);
      stage.innerHTML = `<div class="echo-result result-${data.level}"><img src="${IMG_MASCOT}" alt="" draggable="false">${voiceStars(feedback.stars)}<strong>${feedback.title}</strong>${data.words ? recitationWordsHtml(data.words) : `<p>${feedback.tip}${lengthTip ? "<br>" + lengthTip : ""}</p>`}</div><div class="echo-actions">${data.level !== "diam" ? `<button class="mini-action" data-echo="mine">${worldIcon("play")} Suaraku</button>` : ""}<button class="mini-action" data-echo="listen">${worldIcon("sound")} Contoh</button><button class="mini-action" data-echo="go">${worldIcon("repeat")} Coba lagi</button>${target.onNext ? `<button class="btn btn-primary" data-echo="next">${target.nextLabel || "Lanjut"} ${worldIcon("arrow")}</button>` : ""}</div><small class="echo-note">Perkiraan latihan, bukan penilaian tajwid. Makhraj tetap dicek guru.</small>`;
    } else if (step === "error")
      stage.innerHTML = `<span class="echo-mic is-error" aria-hidden="true">${worldIcon("mic")}</span><p class="echo-line">${data}</p><div class="echo-actions"><button class="mini-action" data-echo="go">${worldIcon("repeat")} Coba lagi</button></div>`;
    if (hadFocus) (stage.querySelector("button") || stage).focus({ preventScroll: true });
  };
  const release = () => {
    take?.stop();
    take = null;
    closeMicrophone(stream);
    stream = null;
  };
  const stopMine = () => mine?.pause();
  const playTarget = () => {
    stopMine();
    exampleOn = true;
    return new Promise((resolve) =>
      speak(target.text, () => {
        exampleOn = false;
        resolve();
      }, undefined, target.reference),
    );
  };

  async function go() {
    if (!voiceSupported())
      return draw("error", "Perangkat ini belum bisa merekam. Coba Safari atau Chrome terbaru.");
    if (!clip) return draw("error", "Contoh rekaman untuk bacaan ini belum ada.");
    getVoiceContext(); // Unlock audio while the tap is still a user gesture.
    const current = ++run;
    release();
    try {
      const referenceReady = loadVoiceReference(clip);
      // Ayahs are checked word by word with the Quran recognizer; it starts
      // downloading while the example plays.
      const reciter = target.reference ? loadReciter() : null;
      reciter?.catch(() => {});
      // The example plays before the microphone opens, so phones keep full
      // speaker volume and the example is never recorded as the child's voice.
      draw("listen");
      await playTarget();
      const reference = await referenceReady;
      if (current !== run) return;
      stream = await openMicrophone();
      if (current !== run) return release();
      const seconds = Math.min(90, Math.max(3, reference.seconds * 2 + 1.5));
      take = recordFromStream(stream, seconds, (level) =>
        container.style.setProperty("--voice-level", level.toFixed(2)),
      );
      draw("record", seconds);
      const recorded = await take.done;
      release();
      if (current !== run) return URL.revokeObjectURL(recorded.url);
      draw("think", reciter && !reciterLoaded);
      await new Promise((resolve) => setTimeout(resolve, 40)); // Paint first.
      const attempt = voiceFeatures(recorded.samples, recorded.rate);
      let result = compareVoice(reference, attempt);
      if (reciter && result.level !== "diam") {
        const heard = await transcribeRecitation(recorded.samples, recorded.rate).catch((cause) => {
          URL.revokeObjectURL(recorded.url);
          throw Object.assign(new Error("Quran recognizer unavailable"), { name: "ReciterError", cause });
        });
        if (current !== run) return URL.revokeObjectURL(recorded.url);
        result = matchRecitation(target.text, heard);
      }
      if (attemptUrl) URL.revokeObjectURL(attemptUrl);
      attemptUrl = recorded.url;
      saveVoiceResult(target.key, result.level);
      draw("result", result);
      if (result.level === "benar") playButtonSound?.();
      target.onResult?.(result);
    } catch (error) {
      release();
      if (current !== run) return;
      const name = error?.name;
      draw(
        "error",
        name === "NotAllowedError" || name === "SecurityError"
          ? "Mikrofon belum diizinkan. Izinkan mikrofon untuk IqroQu di pengaturan browser, lalu coba lagi."
          : name === "NotFoundError"
            ? "Mikrofon tidak ditemukan di perangkat ini."
            : name === "ReciterError"
              ? "Pendengar ayat Raqi belum terunduh. Sambungkan internet sekali, lalu coba lagi."
            : "Rekamannya belum berhasil. Coba sekali lagi, ya.",
      );
    }
  }
  const onClick = (event) => {
    const action = event.target.closest("[data-echo]")?.dataset.echo;
    if (!action) return;
    if (action === "allow") {
      giveVoiceConsent();
      draw("start");
    } else if (action === "go") go();
    else if (action === "stop") take?.stop();
    else if (action === "listen") {
      run++;
      release();
      playTarget();
    } else if (action === "mine" && attemptUrl) {
      stopSpeech();
      mine = mine || new Audio();
      mine.src = attemptUrl;
      mine.play().catch(() => {});
    } else if (action === "next") target.onNext();
    else if (action === "close") target.onClose?.();
  };
  container.addEventListener("click", onClick);
  activeEcho = {
    dispose() {
      run++;
      release();
      stopMine();
      if (exampleOn) stopSpeech();
      if (attemptUrl) URL.revokeObjectURL(attemptUrl);
      container.removeEventListener("click", onClick);
    },
  };
  draw(hasVoiceConsent() ? "start" : "consent");
}

function closeEchoPanel() {
  stopEcho();
  const sheet = document.getElementById("echoSheet");
  if (!sheet) return;
  sheet.remove();
  document.getElementById("btnEcho")?.focus({ preventScroll: true });
}
function openEchoPanel(target) {
  stopSpeech();
  closeEchoPanel();
  const sheet = document.createElement("div");
  sheet.className = "echo-sheet";
  sheet.id = "echoSheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", "Tirukan Raqi");
  sheet.innerHTML = `<div class="echo-card scrap-paper"><button class="round-control echo-close" data-echo="close" aria-label="Tutup">${worldIcon("close")}</button><span class="eyebrow">TIRUKAN RAQI</span><div class="echo-target ${target.text.length > 40 ? "is-long" : ""}" lang="ar" dir="rtl">${target.text}</div>${target.latin ? `<p class="echo-latin">${target.latin}</p>` : ""}<div class="echo-stage" aria-live="polite"></div></div>`;
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) closeEchoPanel();
  });
  sheet.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeEchoPanel();
    if (event.key !== "Tab") return;
    const controls = [...sheet.querySelectorAll("button:not([disabled])")];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });
  root.appendChild(sheet);
  mountEcho(sheet, { ...target, onClose: closeEchoPanel, onNext: target.onNext || closeEchoPanel });
  sheet.querySelector("[data-echo]:not(.echo-close)")?.focus({ preventScroll: true });
}

// ---------------- GAME: Gema Raqi ----------------
function startEchoGame() {
  const returnTo =
    state.view === "echo" ? state.echo.returnTo : state.view === "gamehub" ? "gamehub" : "main";
  pendingActivity = null;
  const cards = shuffle(PRACTICE_SYLLABLES.filter((card) => voiceTargetClip(card.arab))).slice(0, 5);
  state.echo = { returnTo, cards, index: 0, stickers: [] };
  goTo("echo");
}
function echoStickerStrip(game) {
  return game.cards
    .map((card, i) => {
      const level = game.stickers[i];
      return `<span class="sticker-slot ${level ? "sticker-" + level : ""} ${i === game.index ? "is-current" : ""}" ${level ? 'lang="ar"' : ""}>${level ? card.arab : i + 1}</span>`;
    })
    .join("");
}
function renderEchoGame() {
  const game = state.echo;
  const done = game.index >= game.cards.length;
  const card = game.cards[game.index];
  const good = game.stickers.filter((level) => level === "benar" || level === "hampir").length;
  setScreen(`${topbar("Gema Raqi", true)}
    <section class="echo-game">
      <div class="scrapbook-strip" aria-label="Stiker terkumpul">${echoStickerStrip(game)}</div>
      ${
        done
          ? `<div class="echo-card scrap-paper echo-finish">${successScene()}<strong>Halaman stikermu penuh!</strong><p>${good} dari ${game.cards.length} bunyi sudah mirip Raqi.</p><div class="echo-actions"><button class="btn btn-primary" id="echoAgain">${worldIcon("repeat")} Main lagi</button><button class="btn btn-secondary" id="echoBack">Selesai</button></div></div>`
          : `<div class="echo-card scrap-paper echo-inline"><span class="eyebrow">BUNYI ${game.index + 1} DARI ${game.cards.length}</span><div class="echo-target" lang="ar" dir="rtl">${card.arab}</div><p class="echo-latin">${card.latin}</p><div class="echo-stage" aria-live="polite"></div></div>`
      }
    </section>`);
  if (done) {
    document.getElementById("echoAgain").addEventListener("click", startEchoGame);
    document.getElementById("echoBack").addEventListener("click", () => goTo(game.returnTo));
    return;
  }
  mountEcho(root.querySelector(".echo-inline"), {
    text: card.arab,
    key: "latihan:" + card.arab,
    onClose: () => goTo(game.returnTo),
    nextLabel: game.index + 1 < game.cards.length ? "Bunyi berikutnya" : "Lihat stiker",
    onResult(result) {
      const best = game.stickers[game.index];
      if (!best || VOICE_RANK[result.level] > VOICE_RANK[best]) game.stickers[game.index] = result.level;
      root.querySelector(".scrapbook-strip").innerHTML = echoStickerStrip(game);
    },
    onNext() {
      game.index += 1;
      render();
    },
  });
}

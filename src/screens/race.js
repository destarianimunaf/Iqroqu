// A small, local running game. One 10 Hz clock updates only positions/text;
// CSS handles the two-frame sprites. No canvas, video, physics library or network.
let raceClock = null;
function runnerSprite(index, extraClass = "") {
  return `<span class="runner-sprite ${extraClass}" style="--kid-x:${RACE_FRIENDS[index].x}%;background-image:url('${IMG_RUNNERS}')" aria-hidden="true"></span>`;
}
function createRace(character = 0, returnTo = "main") {
  return {
    character,
    returnTo,
    phase: "ready",
    elapsed: 0,
    jumpUntil: 0,
    slowUntil: 0,
    stars: 0,
    place: null,
    earnedXP: 0,
    cueUntil: 0,
    cue: "",
    racers: [
      character,
      ...RACE_FRIENDS.map((_, i) => i).filter((i) => i !== character),
    ].map((friend) => ({ friend, distance: 0, finishAt: null })),
    gates: RACE_GATES.map((at, index) => ({
      at,
      card: APP_DATA.iqro.modules[0].kartu[index],
      collected: null,
    })),
  };
}
function openRace() {
  pendingActivity = null;
  state.race = createRace(0, state.view === "race" ? "main" : state.view);
  state.view = "race";
  render();
}
function beginRace() {
  const previous = state.race;
  state.race = createRace(previous.character, previous.returnTo);
  state.race.phase = "running";
  render();
  // Reuse the existing player, unlocked in this starting tap (including iOS).
  primeSpeech();
}
function stopRaceLoop() {
  if (raceClock !== null) clearInterval(raceClock);
  raceClock = null;
}
function jumpRace() {
  const race = state.race;
  if (
    state.view !== "race" ||
    race?.phase !== "running" ||
    race.jumpUntil > race.elapsed
  )
    return false;
  race.jumpUntil = race.elapsed + RACE_JUMP_MS;
  return true;
}
// Explicit clock input makes collision, ranking and reward rules testable without
// depending on real timers. Background tabs never fast-forward the race.
function advanceRace(milliseconds) {
  const race = state.race;
  if (state.view !== "race" || race?.phase !== "running") return [];
  const dt = Math.min(200, Math.max(0, milliseconds));
  race.elapsed += dt;
  const events = [];
  race.racers.forEach((runner, index) => {
    if (runner.finishAt !== null) return;
    const speed =
      index === 0
        ? RACE_SPEED * (race.slowUntil > race.elapsed ? 0.25 : 1)
        : RACE_SPEED * (index === 1 ? 0.96 : 0.98);
    runner.distance = Math.min(100, runner.distance + dt * speed);
    if (runner.distance >= 100) runner.finishAt = race.elapsed;
  });
  const player = race.racers[0];
  race.gates.forEach((gate) => {
    if (gate.collected !== null || player.distance < gate.at) return;
    gate.collected = race.jumpUntil > race.elapsed;
    if (gate.collected) race.stars += 1;
    else race.slowUntil = race.elapsed + 1400;
    race.cue = gate.collected
      ? `Dapat ${gate.card.latin}! Hebat, lanjut lari!`
      : "Tidak apa-apa! Coba lompat di pagar berikutnya.";
    race.cueUntil = race.elapsed + 2500;
    events.push(gate);
  });
  if (player.finishAt !== null) {
    race.phase = "finished";
    race.place =
      1 +
      race.racers
        .slice(1)
        .filter(
          (runner) =>
            runner.finishAt !== null && runner.finishAt < player.finishAt,
        ).length;
    // Skill rewards never mark cards seen or unlock a learning stage.
    race.earnedXP = rewardChallenge("race:park", race.stars, RACE_GATES.length);
  }
  return events;
}
function pauseRace() {
  if (state.view !== "race" || state.race?.phase !== "running") return;
  state.race.phase = "paused";
  render();
}
function resumeRace() {
  if (state.race?.phase !== "paused") return;
  state.race.phase = "running";
  render();
  primeSpeech();
}
function paintRace() {
  const race = state.race;
  race.racers.forEach((runner, index) => {
    const actor = document.getElementById("raceRunner" + index);
    actor.style.setProperty("--distance", `${8 + runner.distance * 0.82}%`);
    const jumping =
      index === 0
        ? race.jumpUntil > race.elapsed
        : race.gates.some(
            (gate) =>
              runner.distance > gate.at - 3 && runner.distance < gate.at + 1,
          );
    actor.classList.toggle("is-jumping", jumping);
  });
  document.getElementById("raceStars").textContent =
    `${race.stars} / ${RACE_GATES.length}`;
  document.getElementById("raceDistance").value = race.racers[0].distance;
  const next = race.gates.find((gate) => gate.collected === null);
  const close = next && next.at - race.racers[0].distance < 3;
  const cue =
    race.cueUntil > race.elapsed
      ? race.cue
      : close
        ? "Pagar dekat! Lompat sekarang!"
        : "Tap Lompat saat mendekati pagar.";
  const cueNode = document.getElementById("raceCue");
  if (cueNode.textContent !== cue) cueNode.textContent = cue;
  document
    .getElementById("raceJump")
    .classList.toggle("jump-now", Boolean(close));
  root.querySelectorAll("[data-gate]").forEach((gateNode) => {
    const gate = race.gates[Number(gateNode.dataset.gate)];
    gateNode.classList.toggle("is-collected", gate.collected === true);
    gateNode.classList.toggle("is-passed", gate.collected === false);
  });
}
function startRaceLoop() {
  stopRaceLoop();
  let previous = Date.now();
  raceClock = setInterval(() => {
    if (state.view !== "race" || state.race?.phase !== "running") {
      stopRaceLoop();
      return;
    }
    if (document.hidden) {
      pauseRace();
      return;
    }
    const now = Date.now();
    const events = advanceRace(now - previous);
    previous = now;
    events
      .filter((gate) => gate.collected)
      .forEach((gate) => speak(gate.card.arab));
    if (state.race.phase === "finished") render();
    else paintRace();
  }, 100);
}
function raceCoach(message) {
  return `<aside class="race-coach"><img src="${IMG_MASCOT}" alt="Raqi"><p>${message}</p></aside>`;
}
function renderRace() {
  const race = state.race;
  if (race.phase === "ready") {
    setScreen(`${topbar("Lari Bintang", true)}
      <section class="race-ready"><div class="race-heading"><span class="eyebrow">SAHABAT BARU, PETUALANGAN BARU</span><h1>Siapa teman larimu?</h1><p>Lompat pagar, kumpulkan 4 huruf, dan berlomba ke garis akhir!</p></div>
      <div class="runner-choices" aria-label="Pilih teman lari">${RACE_FRIENDS.map((friend, index) => `<button class="runner-choice ${race.character === index ? "selected" : ""}" data-runner="${index}" style="--friend-color:${friend.color}" aria-pressed="${race.character === index}">${runnerSprite(index)}<strong>${friend.name}</strong><small>${race.character === index ? "Teman larimu!" : "Pilih aku"}</small></button>`).join("")}</div>
      <div class="race-ready-footer">${raceCoach("Aku Raqi, tetap temanmu!<br>Ayo kenalan dengan teman-teman baru.")}<div><button class="btn btn-primary" id="raceStart">Ayo, lari! ${worldIcon("flag")}</button><small>Berlomba dengan dua teman virtual · tanpa iklan</small></div></div></section>`);
    root.querySelectorAll("[data-runner]").forEach((button) =>
      button.addEventListener("click", () => {
        race.character = Number(button.dataset.runner);
        render();
      }),
    );
    document.getElementById("raceStart").addEventListener("click", beginRace);
    return;
  }
  if (race.phase === "finished") {
    const name = RACE_FRIENDS[race.character].name;
    setScreen(`${topbar("Sampai di garis akhir!", true)}<section class="race-result">
      <div class="race-result-art">${runnerSprite(race.character)}${worldIcon("flag")}</div>
      <span class="eyebrow">KAMU DAN ${name.toUpperCase()} HEBAT!</span><h1>Sampai! Posisi ${race.place}</h1><p>${race.stars} dari 4 huruf terkumpul${race.earnedXP ? ` · +${race.earnedXP} XP` : ". Ayo coba lagi!"}</p>
      <div class="race-letter-collection" aria-label="Dengarkan lagi hurufnya">${race.gates.map((gate, index) => `<button class="race-letter ${gate.collected ? "collected" : ""}" data-race-audio="${index}" aria-label="Dengarkan ${gate.card.latin}"><strong dir="rtl">${gate.card.arab}</strong><small>${gate.card.latin} ${worldIcon("sound")}</small></button>`).join("")}</div>
      <p class="quiet-note">Tap huruf untuk dengar lagi. Main ini tidak membuka tahap belajar.</p>
      <div class="race-result-actions"><button class="btn btn-primary" id="raceAgain">Lari lagi ${worldIcon("flag")}</button><button class="btn" id="raceChoose">Ganti teman</button></div>
      ${raceCoach("Lompat, belajar, dan coba lagi.<br>Aku bangga kamu terus mencoba!")}</section>`);
    document.getElementById("raceAgain").addEventListener("click", beginRace);
    document.getElementById("raceChoose").addEventListener("click", () => {
      state.race = createRace(race.character, race.returnTo);
      render();
    });
    root
      .querySelectorAll("[data-race-audio]")
      .forEach((button) =>
        button.addEventListener("click", () =>
          speak(race.gates[Number(button.dataset.raceAudio)].card.arab),
        ),
      );
    return;
  }
  setScreen(`${topbar("Lari Bintang", true)}
    <section class="race-play ${race.phase === "paused" ? "is-paused" : ""}" aria-label="Lomba lari tiga teman">
      <div class="race-scoreboard"><span>${worldIcon("star")} Huruf <b id="raceStars">${race.stars} / 4</b></span><progress id="raceDistance" max="100" value="${race.racers[0].distance}" aria-label="Jarak menuju garis akhir"></progress><button class="mini-action" id="racePause">${worldIcon("pause")} Jeda</button></div>
      <div class="race-scene" id="raceTrack"><div class="race-scenery" aria-hidden="true"></div><span class="race-finish" aria-hidden="true"><b>FINIS</b></span><div class="race-lanes">${race.racers.map((runner, index) => `<div class="race-lane ${index === 0 ? "your-lane" : ""}"><span class="race-lane-label">${RACE_FRIENDS[runner.friend].name}${index === 0 ? " · kamu" : ""}</span>${index === 0 ? race.gates.map((gate, i) => `<span class="race-gate ${gate.collected === true ? "is-collected" : gate.collected === false ? "is-passed" : ""}" style="left:${8 + gate.at * 0.82}%" data-gate="${i}" aria-hidden="true"><span dir="rtl">${gate.card.arab}</span><i></i></span>`).join("") : ""}<div class="race-runner" id="raceRunner${index}" style="--distance:${8 + runner.distance * 0.82}%"><span class="runner-body">${runnerSprite(runner.friend)}</span><span class="runner-shadow"></span></div></div>`).join("")}</div></div>
      <div class="race-controls"><div class="race-help"><img src="${IMG_MASCOT}" alt="Raqi"><div><strong id="raceCue" role="status" aria-live="polite">Tap Lompat saat mendekati pagar.</strong><small>Tap lintasan / tombol · Spasi di keyboard</small></div></div><button class="btn btn-primary" id="raceJump">${worldIcon("up")} Lompat</button></div>
      ${race.phase === "paused" ? `<div class="race-pause-overlay"><span>${worldIcon("leaf")}</span><h2>Istirahat sebentar</h2><p>Lintasannya menunggu kamu.</p><button class="btn btn-primary" id="raceResume">Lanjut lari ${worldIcon("play")}</button></div>` : ""}
    </section>`);
  document.getElementById("racePause").addEventListener("click", pauseRace);
  document.getElementById("raceJump").addEventListener("click", jumpRace);
  document
    .getElementById("raceTrack")
    .addEventListener("pointerdown", (event) => {
      if (event.button === 0) {
        event.preventDefault();
        jumpRace();
      }
    });
  if (race.phase === "paused")
    document.getElementById("raceResume").addEventListener("click", resumeRace);
  else {
    paintRace();
    startRaceLoop();
  }
}
document.addEventListener("keydown", (event) => {
  if (state.view !== "race" || event.ctrlKey || event.metaKey || event.altKey)
    return;
  if (
    event.code === "Space" &&
    !event.repeat &&
    state.race.phase === "running"
  ) {
    // Keep native keyboard activation on buttons such as Back and Pause.
    if (event.target?.closest?.("button,a,input,select")) return;
    event.preventDefault();
    jumpRace();
  } else if (event.key === "Escape") pauseRace();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseRace();
});

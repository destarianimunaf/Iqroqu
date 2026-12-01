// Tiga permainan huruf tanpa timer, loop animasi, atau penilaian pelafalan.
const PLAYLAB_TYPES = ["harakat", "different", "recall"];
function makeLabRound(type) {
  const target = pick(PRACTICE_SYLLABLES);
  if (type === "harakat")
    return {
      target,
      options: PRACTICE_VOWELS.map((v) => v.id),
      correct: target.vowel,
    };
  if (type === "different") {
    const other = pick(
      PRACTICE_SYLLABLES.filter(
        (c) => c.letter === target.letter && c.vowel !== target.vowel,
      ),
    );
    const correct = Math.floor(Math.random() * 4);
    return {
      target,
      options: Array.from({ length: 4 }, (_, i) =>
        i === correct ? target : other,
      ),
      correct,
    };
  }
  // Different written letters, not merely different vowels of the same letter.
  const sequence = shuffle(
    PRACTICE_SYLLABLES.filter((c) => c.vowel === target.vowel),
  ).slice(0, 3);
  const extras = shuffle(
    PRACTICE_SYLLABLES.filter(
      (c) => c.vowel === target.vowel && !sequence.includes(c),
    ),
  ).slice(0, 3);
  return { sequence, options: shuffle([...sequence, ...extras]) };
}
function startPlayLab(type) {
  if (!PLAYLAB_TYPES.includes(type)) return;
  const returnTo = state.view === "gamehub" ? "gamehub" : "main";
  pendingActivity = null;
  state.lab = {
    type,
    rounds: Array.from({ length: 5 }, () => makeLabRound(type)),
    index: 0,
    score: 0,
    answered: false,
    reveal: true,
    picked: [],
    mistake: false,
    returnTo,
    rewarded: false,
  };
  goTo("playlab");
}
function answerLab(index) {
  const lab = state.lab;
  if (
    state.view !== "playlab" ||
    !lab ||
    lab.answered ||
    lab.index >= lab.rounds.length
  )
    return;
  const round = lab.rounds[lab.index];
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= round.options.length ||
    (lab.type === "recall" && lab.reveal)
  )
    return;
  if (lab.type === "recall") {
    const card = round.options[index];
    if (lab.picked.includes(card)) return;
    const correct = card === round.sequence[lab.picked.length];
    if (!correct) {
      lab.mistake = true;
      showAnswerFeedback(
        false,
        [],
        "Belum yang itu. Coba ingat jejaknya lagi.",
      );
      return;
    }
    lab.picked.push(card);
    speak(card.arab);
    if (lab.picked.length === round.sequence.length) {
      lab.answered = true;
      if (!lab.mistake) lab.score++;
    }
    render({ preserveSpeech: true });
    showAnswerFeedback(true, [], "Jejaknya tepat!");
    return;
  }
  lab.answered = true;
  lab.chosen = index;
  const correct =
    lab.type === "harakat"
      ? round.options[index] === round.correct
      : index === round.correct;
  if (correct) lab.score++;
  speak(round.target.arab);
  render({ preserveSpeech: true });
  showAnswerFeedback(
    correct,
    [],
    correct
      ? "Iya, kamu menemukannya!"
      : "Tidak apa-apa. Perhatikan jawaban yang ditandai.",
  );
}
function nextLabRound() {
  const lab = state.lab;
  if (state.view !== "playlab" || !lab || !lab.answered) return;
  lab.index++;
  lab.answered = false;
  lab.reveal = true;
  lab.picked = [];
  lab.mistake = false;
  lab.chosen = null;
  render();
}
function renderPlayLab() {
  const lab = state.lab;
  const meta = ACTIVITY_TYPES.find((a) => a.id === lab.type);
  if (lab.index >= lab.rounds.length) {
    if (!lab.rewarded) {
      lab.xp = rewardChallenge(
        "playlab:" + lab.type,
        lab.score,
        lab.rounds.length,
      );
      lab.rewarded = true;
    }
    setScreen(
      `${topbar(meta.title, true)}<div class="celebrate lab-result"><div class="celebrate-card">${successScene()}<h3>Jejak baru, makin hebat!</h3><p>${lab.score} dari ${lab.rounds.length} putaran tepat tanpa bantuan.</p><small>${lab.xp ? `+${lab.xp} XP untuk peningkatanmu` : "Boleh ulangi lagi. XP hanya untuk skor terbaik baru."}</small><button class="btn btn-primary" id="labAgain">Main lagi ${worldIcon("repeat")}</button><button class="btn btn-secondary" id="labDone">Pilih permainan ${worldIcon("arrow")}</button></div></div>`,
    );
    document.getElementById("labAgain").addEventListener("click", () => {
      const returnTo = lab.returnTo;
      startPlayLab(lab.type);
      state.lab.returnTo = returnTo;
    });
    document
      .getElementById("labDone")
      .addEventListener("click", () => goTo(lab.returnTo));
    return;
  }
  const round = lab.rounds[lab.index];
  const recall = lab.type === "recall";
  const prompt =
    lab.type === "harakat"
      ? "Masuk rumah bunyi yang mana?"
      : lab.type === "different"
        ? "Temukan satu yang berbeda"
        : lab.reveal
          ? "Ingat urutannya dari kanan"
          : "Susun jejak dari ingatanmu";
  let board = "";
  if (recall) {
    board = `<div class="lab-memory" dir="rtl" aria-label="Urutan huruf dari kanan ke kiri">${round.sequence.map((card, i) => `<span class="lab-letter" lang="ar">${lab.reveal || i < lab.picked.length ? card.arab : "؟"}</span>`).join("")}</div>`;
    if (lab.reveal)
      board +=
        '<button class="btn btn-primary" id="labHide">Aku ingat, tutup hurufnya</button>';
  } else if (lab.type === "harakat")
    board = `<div class="lab-target" lang="ar" dir="rtl">${round.target.arab}</div><button class="mini-action" id="btnSpeak">${worldIcon("sound")} Dengarkan</button>`;
  if (!recall || !lab.reveal)
    board += `<div class="lab-options lab-options-${lab.type}">${round.options
      .map((option, i) => {
        const correct =
          lab.type === "harakat"
            ? option === round.correct
            : lab.type === "different"
              ? i === round.correct
              : false;
        const used = recall && lab.picked.includes(option);
        const label =
          lab.type === "harakat"
            ? `<b>${option}</b><span>${PRACTICE_VOWELS[i].name}</span>`
            : option.arab;
        return `<button class="lab-choice ${lab.answered && correct ? "correct" : ""} ${lab.answered && lab.chosen === i && !correct ? "wrong" : ""} ${used ? "used" : ""}" data-lab-pick="${i}" ${lab.answered || used ? "disabled" : ""} ${lab.type !== "harakat" ? 'lang="ar" dir="rtl"' : ""}>${label}</button>`;
      })
      .join("")}</div>`;
  setScreen(
    `${topbar(meta.title, true)}<div class="challenge-meter"><span>Huruf & ingatan</span><progress value="${lab.index + (lab.answered ? 1 : 0)}" max="${lab.rounds.length}"></progress><span>${lab.index + 1}/${lab.rounds.length}</span></div><section class="lab-board"><h1>${prompt}</h1>${board}</section><div class="lab-bottom"><p role="status">${lab.answered ? (recall ? "Tiga huruf sudah kembali ke tempatnya." : round.target.ket) : "Tanpa timer. Boleh berpikir pelan-pelan."}</p><button class="btn btn-primary" id="labNext" ${lab.answered ? "" : "disabled"}>${lab.index + 1 === lab.rounds.length ? "Lihat hasilku" : "Putaran berikutnya"} ${worldIcon("arrow")}</button></div>`,
  );
  root
    .querySelectorAll("[data-lab-pick]")
    .forEach((button) =>
      button.addEventListener("click", () =>
        answerLab(Number(button.dataset.labPick)),
      ),
    );
  document.getElementById("labNext").addEventListener("click", nextLabRound);
  document.getElementById("labHide")?.addEventListener("click", () => {
    lab.reveal = false;
    render();
  });
  document
    .getElementById("btnSpeak")
    ?.addEventListener("click", () => playLessonAudio(round.target.arab));
}

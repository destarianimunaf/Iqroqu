// Ujian mini lintas topik dan dua variasi permainan tambahan.
// Hasil latihan bukan sertifikasi kemampuan. XP hanya untuk peningkatan skor.
function renderExams() {
  const scores = challengeScores();
  const selected = ageGroup();
  setScreen(`${topbar("Pulau tantangan", true)}<div class="section-intro"><span class="eyebrow">SUDAH SEJAUH APA LANGKAHMU?</span><h1>Petualangan kecil, kejutan baru</h1><p>Ujian mini campuran. Tanpa waktu, tanpa kehilangan nyawa.</p></div>
    <div class="age-tabs" aria-label="Pilih kelompok usia">${AGE_GROUPS.map((a) => `<button class="age-tab ${selected.id === a.id ? "selected" : ""}" data-age="${a.id}" aria-pressed="${selected.id === a.id}">${worldIcon(a.icon)} ${a.label}</button>`).join("")}</div>
    <section class="exam-island" style="--island-color:${selected.color}"><div class="exam-illustration" aria-hidden="true"><span class="exam-hill"></span>${worldIcon(selected.icon)}<img src="${IMG_MASCOT}" alt=""></div><div class="exam-description"><span class="eyebrow">TANTANGAN USIA ${selected.label.toUpperCase()}</span><h2>${selected.title}</h2><p>${selected.description}</p><div class="exam-meta"><span>${selected.count} soal campuran</span><span>${scores["age:" + selected.id] ? `Terbaik: ${scores["age:" + selected.id].score}/${selected.count}` : "Boleh coba berkali-kali"}</span></div><button class="btn btn-primary" id="startAgeExam">Mulai tantanganku ${worldIcon("arrow")}</button></div></section>
    <p class="quiet-note">Usia hanya panduan. Orang tua boleh memilih kelompok lain. Ini latihan, bukan ujian kelulusan.</p>`);
  document
    .getElementById("startAgeExam")
    .addEventListener("click", () => startAgeExam(selected.id));
}
function choiceQuestion(category, moduleId, index, mode = "meaning") {
  const mod = APP_DATA[category].modules.find((m) => m.id === moduleId);
  const card = mod.kartu[index % mod.kartu.length];
  const otherCards = shuffle(
    mod.kartu.filter(
      (c) => c.latin !== card.latin && (!card.ayah || c.arab !== card.arab),
    ),
  );
  if (mode === "sound") {
    const answers = [
      ...new Set([card.arab, ...otherCards.map((c) => c.arab)]),
    ].slice(0, 3);
    return {
      category,
      mode,
      prompt: "Bunyi mana yang kamu dengar?",
      display: "",
      speech: card.arab,
      speechReference: ayahReference(category, mod, card),
      options: shuffle(answers),
      correct: card.arab,
      explanation: card.latin,
    };
  }
  if (mode === "missing") return missingWordQuestion(category, card, mod);
  return {
    category,
    mode,
    prompt:
      category === "quran"
        ? "Ayat ini ada di surah dan nomor berapa?"
        : "Temukan pasangan bacaan ini",
    display: card.arab,
    options: shuffle([
      card.latin,
      ...otherCards.slice(0, 2).map((c) => c.latin),
    ]),
    correct: card.latin,
    explanation: card.ket,
  };
}
// Identical ayahs (Al-Kafirun 3 and 5) share text, so audio needs the verse.
function ayahReference(category, mod, card) {
  return category === "quran" ? `${mod.number}:${card.ayah}` : null;
}
function missingWordQuestion(category, card, mod) {
  const words = card.arab.trim().split(/\s+/);
  // Quranic annotation marks do not count as words to be guessed.
  const eligible = words
    .map((word, i) => (/[\u0621-\u064a]/.test(word) ? i : -1))
    .filter((i) => i >= 0);
  const index = eligible[Math.floor(eligible.length / 2)] ?? 0;
  const correct = words[index];
  const alternatives = shuffle([
    ...new Set(
      mod.kartu
        .flatMap((c) => c.arab.split(/\s+/))
        .filter((w) => w !== correct && /[\u0621-\u064a]/.test(w)),
    ),
  ]).slice(0, 2);
  const display = words
    .map((word, i) => (i === index ? "______" : word))
    .join(" ");
  return {
    category,
    mode: "missing",
    prompt: "Kata apa yang melengkapi bacaan ini?",
    display,
    speech: card.arab,
    speechReference: ayahReference(category, mod, card),
    options: shuffle([correct, ...alternatives]),
    correct,
    explanation: card.arab,
    arabicOptions: true,
  };
}
function startAgeExam(id) {
  const age = AGE_GROUPS.find((a) => a.id === id);
  saveAge(id);
  const questions = Array.from({ length: age.count }, (_, index) => {
    const [category, moduleId] = age.sources[index % age.sources.length];
    const mod = APP_DATA[category].modules.find((m) => m.id === moduleId);
    const cardIndex = Math.floor(index / age.sources.length) % mod.kartu.length;
    const mode =
      category === "quran" ? "missing" : index % 3 === 0 ? "sound" : "meaning";
    return choiceQuestion(category, moduleId, cardIndex, mode);
  });
  state.challenge = {
    key: "age:" + id,
    title: "Tantangan " + age.label,
    questions,
    index: 0,
    score: 0,
    chosen: null,
    rewarded: false,
    returnTo: "exams",
  };
  goTo("challenge");
}
function startExtraActivity(type, category, moduleId) {
  const mod = APP_DATA[category].modules.find((m) => m.id === moduleId);
  const questions = shuffle(mod.kartu.map((_, i) => i))
    .slice(0, 5)
    .map((index) =>
      choiceQuestion(
        category,
        moduleId,
        index,
        type === "balloon" ? "sound" : "missing",
      ),
    );
  state.challenge = {
    key: `${type}:${category}:${moduleId}`,
    title: ACTIVITY_TYPES.find((a) => a.id === type).title,
    questions,
    index: 0,
    score: 0,
    chosen: null,
    rewarded: false,
    returnTo: "gamehub",
    type,
  };
  goTo("challenge");
}
function answerChallenge(index) {
  const c = state.challenge;
  if (!c || c.index >= c.questions.length) return;
  const question = c.questions[c.index];
  if (
    c.chosen !== null ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= question.options.length
  )
    return;
  c.chosen = index;
  const correct = question.options[index] === question.correct;
  if (correct) c.score++;
  render({ preserveSpeech: true });
  showAnswerFeedback(
    correct,
    [],
    correct ? "Iya, itu dia!" : "Tidak apa-apa. Lihat pasangan yang benar, ya.",
  );
}
function renderChallenge() {
  const c = state.challenge;
  if (c.index >= c.questions.length) {
    if (!c.rewarded) {
      c.xp = rewardChallenge(c.key, c.score, c.questions.length);
      c.rewarded = true;
    }
    setScreen(
      `${topbar(c.title, true)}<section class="challenge-result"><img src="${IMG_MASCOT}" alt="Raqi merayakan langkahmu"><div><span class="eyebrow">SATU LAGI PETUALANGANMU</span><h1>Kamu sudah mencoba!</h1><div class="result-score">${c.score}<span> / ${c.questions.length}</span></div><p>${c.score === c.questions.length ? "Semua pasangan kamu temukan. Masyaallah!" : "Yang belum tepat bisa kita pelajari lagi, pelan-pelan."}</p><small>${c.xp ? `+${c.xp} XP untuk peningkatanmu` : "XP diberikan saat skor terbaikmu bertambah."}</small><button class="btn btn-primary" id="challengeDone">Kembali menjelajah ${worldIcon("arrow")}</button></div></section>`,
    );
    document
      .getElementById("challengeDone")
      .addEventListener("click", () => goTo(c.returnTo));
    return;
  }
  const q = c.questions[c.index];
  const answered = c.chosen !== null;
  setScreen(`${topbar(c.title, true)}<div class="challenge-meter"><span>${TOPIC_META[q.category].title}</span><progress value="${c.index + (answered ? 1 : 0)}" max="${c.questions.length}"></progress><span>${c.index + 1}/${c.questions.length}</span></div>
    <section class="challenge-play ${c.type === "balloon" ? "balloon-play" : ""}"><span class="eyebrow">${q.mode === "sound" ? "PASANG TELINGAMU" : q.mode === "missing" ? "LENGKAPI CERITANYA" : "JADI DETEKTIF KECIL"}</span><h1>${q.prompt}</h1>${q.display ? `<div class="challenge-arab ${arabSizeClass(q.display)}" lang="ar" dir="rtl">${q.display}</div>` : `<div class="listen-illustration" aria-hidden="true">${worldIcon("sound")}</div>`}
      ${q.speech ? `<button class="listen-again mini-action" id="btnSpeak">${worldIcon("sound")} ${q.mode === "sound" ? "Dengarkan lagi" : "Dengarkan petunjuk"}</button>` : ""}
      <div class="challenge-options ${q.mode === "sound" || q.arabicOptions ? "arabic-options" : ""}">${q.options.map((option, i) => `<button class="challenge-option ${answered && option === q.correct ? "correct" : ""} ${answered && c.chosen === i && option !== q.correct ? "wrong" : ""}" data-answer="${i}" ${answered ? "disabled" : ""} ${q.mode === "sound" || q.arabicOptions ? 'lang="ar" dir="rtl"' : ""}>${option}</button>`).join("")}</div></section>
    <div class="challenge-bottom"><p class="challenge-explanation" ${answered && q.mode === "missing" ? 'lang="ar" dir="rtl"' : ""}>${answered ? q.explanation : "Tak perlu buru-buru. Dengarkan dan perhatikan."}</p><button class="btn btn-primary" id="challengeNext" ${answered ? "" : "disabled"}>${c.index + 1 === c.questions.length ? "Lihat hasilku" : "Lanjutkan"} ${worldIcon("arrow")}</button></div>`);
  root
    .querySelectorAll("[data-answer]")
    .forEach((button) =>
      button.addEventListener("click", () =>
        answerChallenge(Number(button.dataset.answer)),
      ),
    );
  document.getElementById("challengeNext").addEventListener("click", () => {
    if (c.chosen === null) return;
    c.index++;
    c.chosen = null;
    render();
  });
  if (q.speech) {
    document.getElementById("btnSpeak").addEventListener("click", () => {
      primeSpeech();
      playLessonAudio(q.speech, undefined, q.speechReference);
    });
    if (!answered) playLessonAudio(q.speech, undefined, q.speechReference);
  }
}

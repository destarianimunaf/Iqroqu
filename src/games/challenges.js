import { showAnswerFeedback } from "../app/feedback.js";
import { render } from "../app/store.js";
import { ACTIVITY_TYPES, AGE_GROUPS } from "../data/adventures.js";
import { APP_DATA } from "../data/lessons.js";
import { shuffle } from "../lib/cards.js";
import { goTo, saveAge } from "../lib/learning.js";
import { state } from "../lib/state.js";

export function choiceQuestion(category, moduleId, index, mode = "meaning") {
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
export function ayahReference(category, mod, card) {
  return category === "quran" ? `${mod.number}:${card.ayah}` : null;
}

export function missingWordQuestion(category, card, mod) {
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

export function startAgeExam(id) {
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

export function startExtraActivity(type, category, moduleId) {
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

export function answerChallenge(index) {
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
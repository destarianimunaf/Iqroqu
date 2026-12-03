import { showAnswerFeedback } from "../app/feedback.js";
import { render } from "../app/store.js";
import { PRACTICE_SYLLABLES, PRACTICE_VOWELS } from "../data/practice.js";
import { speak } from "../lib/audio.js";
import { pick, shuffle } from "../lib/cards.js";
import { goTo, setPendingActivity } from "../lib/learning.js";
import { state } from "../lib/state.js";

// Tiga permainan huruf tanpa timer, loop animasi, atau penilaian pelafalan.
export const PLAYLAB_TYPES = ["harakat", "different", "recall"];

export function makeLabRound(type) {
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

export function startPlayLab(type) {
  if (!PLAYLAB_TYPES.includes(type)) return;
  const returnTo = state.view === "gamehub" ? "gamehub" : "main";
  setPendingActivity(null);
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

export function answerLab(index) {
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

export function nextLabRound() {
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
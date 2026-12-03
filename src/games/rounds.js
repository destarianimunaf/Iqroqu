import { showAnswerFeedback } from "../app/feedback.js";
import { render } from "../app/store.js";
import { APP_DATA } from "../data/lessons.js";
import { speak } from "../lib/audio.js";
import { gameCardIndices, pick, pickDistractors, shuffle } from "../lib/cards.js";
import { goTo, openModule } from "../lib/learning.js";
import { getProgress, isModuleLocked, scheduleGameStep, state } from "../lib/state.js";

// ---------------- GAME: Susun Urutan (tap sesuai urutan asli) ----------------
export function startOrder(jilidId) {
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === jilidId);
  const longCards = mod.kartu.some(
    (card) => card.arab.length > 35 || card.latin.length > 30,
  );
  const available = gameCardIndices(mod.kartu);
  const n = Math.min(longCards ? 3 : 5, available.length);
  const startAt =
    available.length > n
      ? Math.floor(Math.random() * (available.length - n + 1))
      : 0;
  const correctOrder = available.slice(startAt, startAt + n);
  state.view = "order";
  state.jilidId = jilidId;
  state.order = {
    correctOrder,
    display: shuffle(correctOrder),
    picks: [],
    total: n,
    done: false,
    reveal: false,
    xpGiven: false,
  };
  render();
}

// ---------------- GAME: Lembar Latihan (bergaya lembar kerja/worksheet) ----------------
export function startSheet(jilidId) {
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === jilidId);
  const available = gameCardIndices(mod.kartu);
  const total = Math.min(8, available.length);
  const pool = shuffle(available).slice(0, total);
  const questions = pool.map((idx) => {
    const distractors = pickDistractors(mod.kartu, idx, 3);
    const options = shuffle([idx, ...distractors]);
    return { cardIdx: idx, options, chosen: null };
  });
  state.view = "sheet";
  state.jilidId = jilidId;
  state.sheet = { questions, submitted: false, xpGiven: false, page: 0 };
  render();
}

// ---------------- GAME: Benar atau Salah (tebak cepat) ----------------
export function startTF(jilidId) {
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === jilidId);
  const available = gameCardIndices(mod.kartu);
  const total = Math.min(6, available.length);
  const pool = shuffle(available).slice(0, total);
  const rounds = pool.map((idx) => {
    const isTrue = Math.random() < 0.5 || available.length < 2;
    let shownLatin = mod.kartu[idx].latin;
    if (!isTrue) {
      const others = available.filter((i) => i !== idx);
      const swapIdx = pick(others);
      shownLatin = mod.kartu[swapIdx].latin;
    }
    return { idx, shownLatin, isTrue };
  });
  state.view = "tf";
  state.jilidId = jilidId;
  state.tf = {
    rounds,
    index: 0,
    score: 0,
    total,
    answered: false,
    hearts: 3,
    xpGiven: false,
  };
  render();
}

// ---------------- QUIZ: dengar/baca & pilih ----------------
export function startQuiz(jilidId) {
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === jilidId);
  const available = gameCardIndices(mod.kartu);
  const totalSoal = Math.min(5, available.length);
  const pool = shuffle(available).slice(0, totalSoal);
  state.view = "quiz";
  state.jilidId = jilidId;
  state.quiz = {
    pool,
    index: 0,
    score: 0,
    total: totalSoal,
    answered: false,
    hearts: 3,
    xpGiven: false,
  };
  render();
}

// ---------------- GAME: Cocok Kartu (memory match) ----------------
export function startMatch(jilidId) {
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === jilidId);
  // Long prayers and verses need readable faces, not twelve tiny cards.
  const longFaces = mod.kartu.some(
    (card) => card.arab.length > 35 || card.latin.length > 60,
  );
  const available = gameCardIndices(mod.kartu);
  const n = Math.min(longFaces ? 3 : 6, available.length);
  const chosen = shuffle(available).slice(0, n);
  let cards = [];
  chosen.forEach((idx) => {
    cards.push({ uid: idx + "-a", idx, type: "arab" });
    cards.push({ uid: idx + "-l", idx, type: "latin" });
  });
  cards = shuffle(cards);
  state.view = "match";
  state.jilidId = jilidId;
  state.match = {
    cards,
    flipped: [],
    matched: [],
    moves: 0,
    busy: false,
    total: n,
    xpGiven: false,
  };
  render();
}

export function onMatchCardClick(pos) {
  const m = state.match;
  const cat = APP_DATA[state.category];
  const mod = cat.modules.find((j) => j.id === state.jilidId);
  if (m.busy) return;
  const card = m.cards[pos];
  if (m.matched.includes(card.uid)) return;
  if (m.flipped.some((f) => f.uid === card.uid)) return;
  if (m.flipped.length >= 2) return;

  m.flipped.push(card);
  render({ preserveSpeech: true });

  if (m.flipped.length === 2) {
    m.busy = true;
    m.moves += 1;
    const [a, b] = m.flipped;
    const isMatch = a.idx === b.idx && a.type !== b.type;
    if (!isMatch) {
      // Never ask children to read and scroll a full prayer against a timer.
      // Keep mismatches visible until they explicitly choose to try again.
      m.reviewMismatch = true;
      render({ preserveSpeech: true });
    }
    showAnswerFeedback(
      isMatch,
      m.flipped.map((flipped) =>
        `.match-card[data-pos="${m.cards.indexOf(flipped)}"]`,
      ),
    );
    if (isMatch) {
      // Start inside the matching tap, not after the response timer: fresh
      // players on gesture-restricted devices must be activated synchronously.
      speak(mod.kartu[a.idx].arab);
      scheduleGameStep(() => {
        m.matched.push(a.uid, b.uid);
        m.flipped = [];
        m.busy = false;
        render({ preserveSpeech: true });
      }, 1100);
    }
  }
}

// ---------------- Celebration ----------------
export const CELEB_TITLE = {
  quiz: "Kuis Selesai!",
  match: "Semua Kartu Cocok!",
  order: "Urutan Selesai!",
  tf: "Tebakan Selesai!",
};

export const CELEB_START = {
  quiz: startQuiz,
  match: startMatch,
  order: startOrder,
  tf: startTF,
};

// Continue to unread learning, without unlocking or marking skipped cards.
export function continueLearning() {
  const modules = APP_DATA[state.category].modules;
  const next = modules.find(
    (mod, index) =>
      !isModuleLocked(state.category, modules, index) &&
      !getProgress(state.category, mod.id).selesai,
  );
  if (next) {
    openModule(state.category, next.id);
  } else {
    goTo(state.category === "quran" ? "quran" : "category-home");
  }
  window.scrollTo({ top: 0 });
}
import { PRACTICE_SYLLABLES } from "../data/practice.js";
import { shuffle } from "../lib/cards.js";
import { goTo, setPendingActivity } from "../lib/learning.js";
import { state } from "../lib/state.js";
import { voiceTargetClip } from "./recorder.js";

export { stopEcho } from "./echo-session.js";

// Tirukan Raqi: dengar contoh, rekam suaramu, lalu Raqi memberi tanda.
// Dipakai sebagai panel di kartu belajar dan ayat, serta permainan Gema Raqi.
export const VOICE_FEEDBACK = {
  benar: { stars: 3, title: "MasyaAllah, benar!", tip: "Bunyimu sudah mirip contoh. Pertahankan, ya!" },
  hampir: {
    stars: 2,
    title: "Sedikit lagi benar!",
    tip: "Dengar contohnya sekali lagi, lalu tirukan pelan-pelan.",
  },
  ulang: {
    stars: 1,
    title: "Yuk, coba lagi",
    tip: "Bunyinya belum mirip. Dengarkan Raqi, lalu baca bersama.",
  },
  diam: { stars: 0, title: "Raqi belum dengar", tip: "Dekatkan HP ke mulut, lalu baca sedikit lebih keras." },
};

export function voiceLengthTip(result) {
  if (result.level === "diam" || !result.length) return "";
  if (result.length < 0.7) return "Bacaanmu lebih pendek dari contoh. Panjangkan seperti Raqi.";
  if (result.length > 1.6) return "Bacaanmu lebih panjang dari contoh. Coba sedikit lebih cepat.";
  return "";
}

// ---------------- GAME: Gema Raqi ----------------
export function startEchoGame() {
  const returnTo =
    state.view === "echo" ? state.echo.returnTo : state.view === "gamehub" ? "gamehub" : "main";
  setPendingActivity(null);
  const cards = shuffle(PRACTICE_SYLLABLES.filter((card) => voiceTargetClip(card.arab))).slice(0, 5);
  state.echo = { returnTo, cards, index: 0, stickers: [] };
  goTo("echo");
}
